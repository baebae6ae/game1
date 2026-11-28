import * as THREE from 'three';
import { canvasTex } from './stage';
import { eOut, lerp, rnd, TAU, RGB } from '../core/util';
import { CW, CH } from '../art/painter';

export const view = { yaw: 0 };

// ---------------------------------------------------------------- pixel particles
type Particle = { life: number; max: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; r: number; g: number; b: number; drag: number; grav: number; shrink: number };
export class Particles {
  P: Particle[] = []; m: THREE.ShaderMaterial; private g = new THREE.BufferGeometry(); private idx = 0;
  private pos: Float32Array; private col: Float32Array; private size: Float32Array; private alpha: Float32Array;
  constructor(scene: THREE.Scene, private N: number, blending: THREE.Blending) {
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 3); this.size = new Float32Array(N); this.alpha = new Float32Array(N);
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
    this.g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1)); this.g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending, uniforms: { scale: { value: 600 }, soft: { value: blending === THREE.NormalBlending ? 1 : 0 } },
      vertexShader: 'attribute vec3 pcolor;attribute float psize;attribute float palpha;uniform float scale;varying vec3 vC;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=psize*scale/-mv.z;gl_Position=projectionMatrix*mv;vC=pcolor;vA=palpha;}',
      fragmentShader: 'varying vec3 vC;varying float vA;uniform float soft;void main(){vec2 c=gl_PointCoord-.5;float d=max(abs(c.x),abs(c.y));float a=soft>.5?smoothstep(.5,.15,length(c)):step(d,.5);gl_FragColor=vec4(vC,vA*a);}',
    });
    const pts = new THREE.Points(this.g, this.m); pts.frustumCulled = false; scene.add(pts);
    for (let i = 0; i < N; i++) this.P.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: .1, r: 1, g: 1, b: 1, drag: 0, grav: 0, shrink: 1 });
  }
  spawn(o: Partial<Particle>) { const p = this.P[this.idx]; this.idx = (this.idx + 1) % this.N; Object.assign(p, { drag: 2, grav: 0, shrink: 1, vz: 0, z: 0 }, o); p.life = p.max; return p; }
  update(dt: number) {
    const { pos, col, size, alpha } = this;
    for (let i = 0; i < this.N; i++) {
      const p = this.P[i];
      if (p.life > 0) { p.life -= dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      const k = Math.max(0, p.life / p.max);
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
      size[i] = p.life > 0 ? p.s * (p.shrink ? k : 1) : 0; alpha[i] = p.life > 0 ? Math.min(1, k * 1.6) : 0;
    }
    for (const n of ['position', 'pcolor', 'psize', 'palpha']) this.g.attributes[n].needsUpdate = true;
  }
}

// ---------------------------------------------------------------- slash arcs
function arcGeo(r: number, w: number, a0: number, a1: number, seg = 30) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, a = a0 + (a1 - a0) * u, ww = w * (.12 + .88 * Math.sin(Math.min(1, u * 1.05) * Math.PI * .5)), ri = r - ww;
    pos.push(Math.cos(a) * ri, Math.sin(a) * ri, 0, Math.cos(a) * r, Math.sin(a) * r, 0); uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function arcTex(c1: number[], c2: number[]) {
  return canvasTex(128, 16, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = i / w, v = j / h, core = Math.pow(v, 3), a = Math.pow(u, 1.4) * (.25 + .75 * v), k = (j * w + i) * 4;
      img.data[k] = lerp(c1[0], c2[0], core); img.data[k + 1] = lerp(c1[1], c2[1], core); img.data[k + 2] = lerp(c1[2], c2[2], core); img.data[k + 3] = a * 255;
    }
    x.putImageData(img, 0, 0);
  }, false);
}

export class FX {
  sparks: Particles; smoke: Particles; amb: Particles;
  private ambData: { x: number; y: number; z: number; vy: number; vx: number; ph: number; c: RGB }[] = [];
  private ARCTEX: Record<string, THREE.Texture>; private ARCS: Record<string, THREE.BufferGeometry>;
  private arcs: { m: THREE.Mesh; u: Record<string, THREE.IUniform>; life: number; max: number; s0: number; vx: number; sy: number; face: number; grow: number; peak: number }[] = []; private ai = 0;
  private stars: { m: THREE.Mesh; life: number; max: number; s: number }[] = []; private sti = 0;
  private streaks: { m: THREE.Mesh; life: number; max: number; len: number; w: number }[] = []; private si = 0;
  private rings: { m: THREE.Mesh; life: number; max: number; r: number }[] = []; private ri = 0;
  private lights: { L: THREE.PointLight; v: number }[] = []; private li = 0;
  private ghosts: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; m: THREE.Mesh; life: number; max: number; bomb: boolean }[] = []; private gi = 0;
  glowTex: THREE.Texture; glowGeo: THREE.PlaneGeometry;

  constructor(private scene: THREE.Scene, private spriteGeo: THREE.BufferGeometry, glowTex: THREE.Texture, glowGeo: THREE.PlaneGeometry) {
    this.glowTex = glowTex; this.glowGeo = glowGeo;
    this.sparks = new Particles(scene, 1000, THREE.AdditiveBlending);
    this.smoke = new Particles(scene, 320, THREE.NormalBlending);
    this.amb = new Particles(scene, 110, THREE.AdditiveBlending);
    for (let i = 0; i < 110; i++) this.ambData.push({ x: rnd(-45, 45), y: rnd(0, 12), z: rnd(-8, 4), vy: rnd(.2, .8), vx: rnd(-.6, -.1), ph: rnd(0, 9), c: Math.random() < .55 ? [1, .62, .25] : Math.random() < .5 ? [1, .7, .85] : [.75, .6, 1] });
    this.amb.P.forEach(p => { p.life = p.max = 1e9; p.s = .07; p.shrink = 0; p.drag = 0; });

    this.ARCTEX = { jade: arcTex([30, 170, 165], [170, 255, 238]), red: arcTex([200, 40, 60], [255, 170, 160]), gold: arcTex([230, 120, 30], [255, 222, 150]), fox: arcTex([110, 60, 230], [220, 190, 255]) };
    const P = Math.PI;
    this.ARCS = {
      g1: arcGeo(2.1, .9, P * .85, -P * .15), g2: arcGeo(2.0, .8, -P * .35, P * .62), g3: arcGeo(2.4, .35, P * .04, -P * .04, 6),
      g4: arcGeo(2.7, 1.3, P * .7, -P * .4), up: arcGeo(2.2, .9, -P * .45, P * .6), spin: arcGeo(2.0, .8, 0, TAU * .95, 48),
      big: arcGeo(9, 1.6, P * .95, -P * .05, 48), wave: arcGeo(1.6, .7, P * .42, -P * .42, 20),
    };
    // slash arcs sweep open along the swing (uv.x runs tail → head), then fade
    for (let i = 0; i < 28; i++) {
      const u = { map: { value: this.ARCTEX.jade }, opacity: { value: 1 }, head: { value: 1 } };
      const mat = new THREE.ShaderMaterial({
        uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D map;uniform float opacity;uniform float head;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float a=t.a*opacity*(1.-smoothstep(head-.12,head,vUv.x));gl_FragColor=vec4(t.rgb*a,a);}',
      });
      mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
      const m = new THREE.Mesh(this.ARCS.g1, mat); m.visible = false; scene.add(m);
      this.arcs.push({ m, u, life: 0, max: 1, s0: 1, vx: 0, sy: 1, face: 1, grow: .18, peak: 1 });
    }
    // impact star at the point of contact
    const starTex = canvasTex(64, 64, x => {
      x.translate(32, 32);
      const spike = (len: number, w: number, a: number) => { x.save(); x.rotate(a); const g = x.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -w); x.lineTo(len, 0); x.lineTo(0, w); x.fill(); x.restore(); };
      for (let i = 0; i < 4; i++) spike(31, 4, i * Math.PI / 2);
      for (let i = 0; i < 4; i++) spike(16, 3, i * Math.PI / 2 + Math.PI / 4);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 12); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-12, -12, 24, 24);
    }, false);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: starTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; scene.add(m); this.stars.push({ m, life: 0, max: 1, s: 1 });
    }
    const streakTex = canvasTex(64, 8, (x, w) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 2, w, 4); x.fillRect(w * .3, 3, w * .4, 2); }, false);
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; scene.add(m); this.streaks.push({ m, life: 0, max: 1, len: 1, w: .1 });
    }
    const ringGeo = new THREE.RingGeometry(.8, 1, 48); ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x8ffff0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m); this.rings.push({ m, life: 0, max: 1, r: 1 });
    }
    for (let i = 0; i < 3; i++) { const L = new THREE.PointLight(0x9ffff0, 0, 12, 1.5); scene.add(L); this.lights.push({ L, v: 0 }); }
    for (let i = 0; i < 24; i++) {
      const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const ctx = cv.getContext('2d')!;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
      const m = new THREE.Mesh(spriteGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x46f0d6, fog: false }));
      m.visible = false; scene.add(m); this.ghosts.push({ ctx, tex, m, life: 0, max: 1, bomb: false });
    }
  }

  burst(x: number, y: number, n: number, c: RGB, spd: number, size: number, life: number, o: Partial<Particle> = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = spd * rnd(.3, 1);
      this.sparks.spawn({ x, y, z: rnd(-.2, .2), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(-1, 1), s: size * rnd(.6, 1.2), max: life * rnd(.6, 1), r: c[0], g: c[1], b: c[2], drag: 4, ...o });
    }
  }
  puff(x: number, y: number, n: number, c: RGB, size: number, spd: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      this.smoke.spawn({ x: x + rnd(-.3, .3), y: y + rnd(-.3, .3), z: rnd(-.3, .3), vx: Math.cos(a) * spd * rnd(.3, 1), vy: Math.sin(a) * spd * rnd(.3, 1) + .5, s: size * rnd(.7, 1.3), max: rnd(.35, .6), r: c[0], g: c[1], b: c[2], drag: 3, shrink: 0 });
    }
  }
  arc(type: string, x: number, y: number, face: number, o: { sc?: number; rx?: number; ry?: number; rz?: number; life?: number; tex?: string; grow?: number; vx?: number; flip?: boolean; z?: number } = {}) {
    this.arc1(type, x, y, face, o, .9);
    // a fainter, wider echo just behind the blade reads as motion
    if (!o.vx && type !== 'big' && type !== 'g3') this.arc1(type, x, y, face, { ...o, sc: (o.sc || 1) * 1.14, rz: (o.rz || 0) - .14 * face, life: (o.life || .16) * 1.35 }, .38);
  }
  private arc1(type: string, x: number, y: number, face: number, o: { sc?: number; rx?: number; ry?: number; rz?: number; life?: number; tex?: string; grow?: number; vx?: number; flip?: boolean; z?: number }, peak: number) {
    const a = this.arcs[this.ai]; this.ai = (this.ai + 1) % this.arcs.length;
    a.m.geometry = this.ARCS[type]; a.u.map.value = this.ARCTEX[o.tex || 'jade']; a.m.position.set(x, y, o.z ?? .1);
    a.m.rotation.set(o.rx ?? .35, o.ry || 0, o.rz || 0); a.sy = o.flip ? -1 : 1; a.m.scale.set(face * (o.sc || 1), (o.sc || 1) * a.sy, 1);
    a.max = a.life = (o.life || .16) * 1.25; a.s0 = o.sc || 1; a.face = face; a.grow = o.grow ?? .14; a.vx = o.vx || 0; a.peak = peak; a.m.visible = true;
    a.u.opacity.value = peak; a.u.head.value = o.vx ? 1.2 : 0;
  }
  /** Star-shaped flash where a blow lands. */
  impact(x: number, y: number, c: RGB, size = 1.5) {
    const s = this.stars[this.sti]; this.sti = (this.sti + 1) % this.stars.length;
    s.m.position.set(x, y, .5); s.m.rotation.set(0, view.yaw, Math.random() * TAU); s.s = size; s.max = s.life = .13; s.m.visible = true;
    (s.m.material as THREE.MeshBasicMaterial).color.setRGB(c[0] * .8 + .2, c[1] * .8 + .2, c[2] * .8 + .2);
  }
  /** Dark soul-ink thrown out of a struck spirit, in the knockback direction. */
  ink(x: number, y: number, dir: number, n: number) {
    for (let i = 0; i < n; i++) this.smoke.spawn({ x, y, z: rnd(-.2, .3), vx: dir * rnd(2, 9), vy: rnd(-1, 6), s: rnd(.12, .3), max: rnd(.35, .6), r: .2, g: .1, b: .3, drag: 2, grav: 16, shrink: 1 });
  }
  streak(x: number, y: number, ang: number, len: number, w: number, c: RGB, life = .14) {
    const s = this.streaks[this.si]; this.si = (this.si + 1) % this.streaks.length;
    s.m.position.set(x, y, .3); s.m.rotation.set(0, 0, ang); s.len = len; s.w = w; s.max = s.life = life; (s.m.material as THREE.MeshBasicMaterial).color.setRGB(c[0], c[1], c[2]); s.m.visible = true;
  }
  ring(x: number, y: number, r: number, c: RGB, life = .35, vertical = false) {
    const g = this.rings[this.ri]; this.ri = (this.ri + 1) % this.rings.length;
    g.m.position.set(x, y + .05, 0); g.m.rotation.set(vertical ? Math.PI / 2 : 0, 0, 0); g.r = r; g.max = g.life = life; (g.m.material as THREE.MeshBasicMaterial).color.setRGB(c[0], c[1], c[2]); g.m.visible = true;
  }
  flash(x: number, y: number, c: RGB, power = 4) {
    const f = this.lights[this.li]; this.li = (this.li + 1) % 3; f.L.position.set(x, y, 1.5); f.L.color.setRGB(c[0], c[1], c[2]); f.v = power * Math.PI;
  }
  ghost(src: HTMLCanvasElement, x: number, y: number, face: number, rotZ: number, o: { life?: number; bomb?: boolean; color?: number } = {}) {
    const g = this.ghosts[this.gi]; this.gi = (this.gi + 1) % this.ghosts.length;
    g.ctx.clearRect(0, 0, CW, CH); g.ctx.globalCompositeOperation = 'source-over'; g.ctx.drawImage(src, 0, 0);
    g.ctx.globalCompositeOperation = 'source-atop'; g.ctx.fillStyle = o.bomb ? '#ffffff' : 'rgba(255,255,255,.75)'; g.ctx.fillRect(0, 0, CW, CH); g.ctx.globalCompositeOperation = 'source-over';
    g.tex.needsUpdate = true; g.m.position.set(x, y, -.05); g.m.scale.set(face, 1, 1); g.m.rotation.set(0, view.yaw, rotZ);
    g.max = g.life = o.life || .32; g.bomb = !!o.bomb; (g.m.material as THREE.MeshBasicMaterial).color.set(o.color ?? 0x46f0d6); g.m.visible = true;
    return g;
  }
  glow(color: number, size: number) {
    const m = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.setScalar(size); this.scene.add(m); return m;
  }
  dropGlow(m: THREE.Mesh) { this.scene.remove(m); (m.material as THREE.Material).dispose(); }

  update(rdt: number, dt: number, stopped: boolean, ts: number, t: number, now: number, camX: number) {
    this.sparks.update(stopped ? rdt * .15 : dt); this.smoke.update(stopped ? rdt * .15 : dt);
    const adt = stopped ? rdt * .2 : rdt * Math.max(.35, ts);
    for (const a of this.arcs) {
      if (a.life <= 0) { a.m.visible = false; continue; }
      a.life -= adt; const k = 1 - a.life / a.max; a.m.position.x += a.vx * adt;
      if (!a.vx) a.u.head.value = Math.min(1.2, k / .32 * 1.2);
      a.u.opacity.value = a.peak * (k < .4 ? 1 : 1 - (k - .4) / .6); const s = a.s0 * (1 + a.grow * eOut(k)); a.m.scale.x = a.face * s; a.m.scale.y = s * a.sy;
    }
    const sdt = stopped ? rdt * .3 : rdt;
    for (const s of this.stars) {
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.life -= sdt; const k = 1 - s.life / s.max, sc = s.s * (.35 + eOut(k) * .9); s.m.scale.set(sc, sc, 1); s.m.rotation.y = view.yaw; (s.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * .85;
    }
    for (const s of this.streaks) {
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.life -= sdt; const k = 1 - s.life / s.max; s.m.scale.set(s.len * (.4 + eOut(k) * .9), s.w * (1 - k), 1); (s.m.material as THREE.MeshBasicMaterial).opacity = 1 - k * k;
    }
    for (const g of this.rings) {
      if (g.life <= 0) { g.m.visible = false; continue; }
      g.life -= rdt; const k = 1 - g.life / g.max, s = g.r * eOut(k) + .2; g.m.scale.set(s, s, s); (g.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    for (const f of this.lights) { f.v = Math.max(0, f.v - rdt * 28 * Math.PI); f.L.intensity = f.v; }
    const gdt = rdt * Math.max(.4, ts);
    for (const g of this.ghosts) {
      if (g.life <= 0) { g.m.visible = false; continue; }
      g.m.rotation.y = view.yaw; const mat = g.m.material as THREE.MeshBasicMaterial;
      if (g.bomb) { mat.opacity = .55 + Math.sin(t * 40) * .35; continue; }
      g.life -= gdt; mat.opacity = Math.max(0, g.life / g.max) * .85;
    }
    this.amb.P.forEach((p, i) => {
      const a = this.ambData[i]; a.y += a.vy * rdt; a.x += a.vx * rdt;
      if (a.y > 12) { a.y = 0; a.x = camX + rnd(-25, 25); } if (a.x < camX - 30) a.x += 60; if (a.x > camX + 30) a.x -= 60;
      p.x = a.x; p.y = a.y; p.z = a.z; p.r = a.c[0]; p.g = a.c[1]; p.b = a.c[2]; p.s = .06 + Math.sin(now / 300 + a.ph) * .02;
    });
    this.amb.update(0);
  }
  setPointScale(v: number) { this.sparks.m.uniforms.scale.value = this.smoke.m.uniforms.scale.value = this.amb.m.uniforms.scale.value = v; }
}
