import * as THREE from 'three';
import { rnd, TAU } from '../core/util';

const PI = Math.PI; // physical light units: legacy intensities × π

export function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, nearest = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}

/** The night street of Hanyang with the underworld gate at its centre. */
export function buildStage(scene: THREE.Scene) {
  scene.fog = new THREE.Fog(0x140f36, 26, 115);
  scene.background = canvasTex(4, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#05061a'); g.addColorStop(.5, '#16123f'); g.addColorStop(.78, '#3a2358'); g.addColorStop(1, '#5a2c55');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }, false);
  scene.add(new THREE.HemisphereLight(0x6a6ab8, 0x1a1426, .8 * PI));
  const moonL = new THREE.DirectionalLight(0xb0b8ff, .55 * PI); moonL.position.set(-20, 30, 10); scene.add(moonL);

  // ground & curb
  const groundTex = canvasTex(32, 32, x => {
    x.fillStyle = '#2b2f50'; x.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 120; i++) { x.fillStyle = Math.random() < .5 ? '#33395e' : '#252946'; x.fillRect(Math.random() * 32 | 0, Math.random() * 32 | 0, 1, 1); }
    x.fillStyle = '#1a1d33'; x.fillRect(0, 0, 32, 1); x.fillRect(0, 16, 32, 1); x.fillRect(0, 0, 1, 16); x.fillRect(16, 16, 1, 16);
    x.fillStyle = '#3e4572'; x.fillRect(1, 1, 31, 1); x.fillRect(1, 17, 15, 1); x.fillRect(17, 17, 15, 1);
  });
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(70, 8);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 26), new THREE.MeshPhongMaterial({ map: groundTex, shininess: 0, specular: 0 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(220, .35, .6), new THREE.MeshPhongMaterial({ color: 0x3a3f5e, shininess: 0 })); curb.position.set(0, .17, -5.2); scene.add(curb);

  // hanok houses
  const wallTex = canvasTex(16, 16, x => {
    x.fillStyle = '#4a2f22'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#e6c592'; x.fillRect(2, 3, 12, 9);
    x.fillStyle = '#7a4f34'; for (let i = 2; i < 14; i += 3) x.fillRect(i, 3, 1, 9); for (let j = 3; j < 12; j += 3) x.fillRect(2, j, 12, 1);
    x.fillStyle = '#3a241a'; x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillRect(0, 14, 16, 2);
  });
  const wallGlow = canvasTex(16, 16, x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#ffb35c'; x.fillRect(2, 3, 12, 9);
    x.fillStyle = '#000'; for (let i = 2; i < 14; i += 3) x.fillRect(i, 3, 1, 9); for (let j = 3; j < 12; j += 3) x.fillRect(2, j, 12, 1);
  });
  const roofTex = canvasTex(8, 8, x => { x.fillStyle = '#232842'; x.fillRect(0, 0, 8, 8); x.fillStyle = '#343b5e'; x.fillRect(0, 0, 2, 8); x.fillRect(4, 0, 2, 8); x.fillStyle = '#161a2e'; x.fillRect(0, 7, 8, 1); });
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  const roofMat = new THREE.MeshPhongMaterial({ map: roofTex, shininess: 0, specular: 0, side: THREE.DoubleSide });
  const stoneMat = new THREE.MeshPhongMaterial({ color: 0x50566e, shininess: 0 }), pillarMat = new THREE.MeshPhongMaterial({ color: 0x5a2f22, shininess: 0 });
  const ridgeMat = new THREE.MeshPhongMaterial({ color: 0x14182a });
  function roofGeo(L: number, D: number, rh: number) {
    const s = new THREE.Shape();
    s.moveTo(-D, .45); s.quadraticCurveTo(-D * .35, .05, 0, rh); s.quadraticCurveTo(D * .35, .05, D, .45);
    s.lineTo(D, .2); s.quadraticCurveTo(D * .35, -.25, 0, rh - .45); s.quadraticCurveTo(-D * .35, -.25, -D, .2); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 10 }); g.rotateY(Math.PI / 2); g.translate(-L / 2, 0, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .6, uv.getY(i) * .6);
    return g;
  }
  function hanok(x: number, z: number, w: number, d: number, h: number) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .6, d + .6), stoneMat); base.position.y = .3; g.add(base);
    const wt = wallTex.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(Math.round(w / 1.6), Math.max(1, Math.round(h / 1.6)));
    const wg = wallGlow.clone(); wg.needsUpdate = true; wg.wrapS = wg.wrapT = THREE.RepeatWrapping; wg.repeat.copy(wt.repeat);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshPhongMaterial({ map: wt, emissiveMap: wg, emissive: 0xffa54a, emissiveIntensity: Math.random() < .35 ? .05 : .7, shininess: 0 }));
    wall.position.y = .6 + h / 2; g.add(wall);
    for (const q of [-w / 2, w / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.35, h, .35), pillarMat); p.position.set(q, .6 + h / 2, d / 2 + .05); g.add(p); }
    const roof = new THREE.Mesh(roofGeo(w + 1.6, d / 2 + 1.3, 1.9), roofMat); roof.position.y = .6 + h; g.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, .28, .32), ridgeMat); ridge.position.y = .6 + h + 1.85; g.add(ridge);
    g.position.set(x, 0, z); scene.add(g);
  }
  for (let x = -66; x < 70;) { const w = rnd(5, 8), c = x + w / 2; if (Math.abs(c) > 7.5) hanok(c, -10.5 + rnd(-.6, .6), w, 4.2, rnd(2.3, 3.2)); x += w + rnd(1.4, 3.2); }
  for (let x = -80; x < 84;) { const w = rnd(6, 10), c = x + w / 2; if (Math.abs(c) > 9) hanok(c, -24, w, 5, rnd(2.6, 4)); x += w + rnd(.5, 3); }

  // street lanterns with real light
  const lanterns: { L: THREE.PointLight; base: number; ph: number }[] = [];
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffb04a }), capMat = new THREE.MeshBasicMaterial({ color: 0x1a1010 });
  for (let x = -32; x <= 32; x += 16) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.18, 3.6, .18), pillarMat); post.position.set(x, 1.8, -5.9); scene.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .12), pillarMat); arm.position.set(x + .45, 3.5, -5.9); scene.add(arm);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(.5, .7, .5), lanternMat); lan.position.set(x + .9, 3.05, -5.9); scene.add(lan);
    for (const dy of [.4, -.4]) { const cap = new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), capMat); cap.position.set(x + .9, 3.05 + dy, -5.9); scene.add(cap); }
    const L = new THREE.PointLight(0xff9a3c, 1.6 * PI, 13, 1.6); L.position.set(x + .9, 3.0, -5.0); scene.add(L); lanterns.push({ L, base: 1.6 * PI, ph: Math.random() * 9 });
  }

  // 저승문 — the underworld gate
  const gateMat = new THREE.MeshPhongMaterial({ color: 0xa82230, emissive: 0x40060c, shininess: 0 });
  const gate = new THREE.Group(); gate.position.set(0, 0, -17); scene.add(gate);
  for (const gx of [-5, 5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 11, .7), gateMat); p.position.set(gx, 5.5, 0); gate.add(p);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, .6, 1.3), stoneMat); b.position.set(gx, .3, 0); gate.add(b);
  }
  for (const gy of [9.2, 10.6]) { const bm = new THREE.Mesh(new THREE.BoxGeometry(12, .45, .45), gateMat); bm.position.set(0, gy, 0); gate.add(bm); }
  for (let sx = -4.4; sx <= 4.4; sx += .55) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.4, .12), gateMat); sl.position.set(sx, 10.9, 0); gate.add(sl);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.12, .35, 4), gateMat); tip.position.set(sx, 12.25, 0); gate.add(tip);
  }
  const taeguk = canvasTex(32, 32, x => {
    x.fillStyle = '#d8333a'; x.beginPath(); x.arc(16, 16, 15, 0, TAU); x.fill(); x.fillStyle = '#2a4aa8'; x.beginPath(); x.arc(16, 16, 15, 0, Math.PI); x.fill();
    x.fillStyle = '#d8333a'; x.beginPath(); x.arc(8.5, 16, 7.5, 0, Math.PI); x.fill(); x.fillStyle = '#2a4aa8'; x.beginPath(); x.arc(23.5, 16, 7.5, Math.PI, TAU); x.fill();
  }, false);
  const tg = new THREE.Mesh(new THREE.CircleGeometry(.9, 24), new THREE.MeshBasicMaterial({ map: taeguk })); tg.position.set(0, 9.9, .25); gate.add(tg);
  const swirlTex = canvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,240,255,1)'); g.addColorStop(.18, 'rgba(220,120,255,.9)'); g.addColorStop(.55, 'rgba(150,30,120,.55)'); g.addColorStop(1, 'rgba(60,0,60,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,200,255,.55)'; x.lineWidth = 2;
    for (let a = 0; a < 6; a++) { x.beginPath(); for (let t = 0; t < 1; t += .02) { const r = t * 60, an = a * TAU / 6 + t * 5; x.lineTo(64 + Math.cos(an) * r, 64 + Math.sin(an) * r); } x.stroke(); }
  }, false);
  const portalMat = new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: 0xbbbbbb });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), portalMat); portal.position.set(0, 4.6, .1); gate.add(portal);
  const portal2 = new THREE.Mesh(portal.geometry, portalMat.clone()); portal2.scale.setScalar(.7); portal2.position.set(0, 4.6, .15); gate.add(portal2);
  const gateLight = new THREE.PointLight(0xc050ff, 2.4 * PI, 24, 1.4); gateLight.position.set(0, 4.6, -14); scene.add(gateLight);

  // far layers: floating islands, mountains, moon
  const farPlane = (tex: THREE.Texture, w: number, h: number, z: number, y: number, fog = true) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog, depthWrite: false })); m.position.set(0, y, z); scene.add(m);
  };
  const silhouette = (color: string, seed: number, peaks: number, amp: number) => canvasTex(512, 96, (x, w, h) => {
    x.fillStyle = color; x.beginPath(); x.moveTo(0, h);
    for (let i = 0; i <= w; i += 2) { const y = h * .6 - Math.abs(Math.sin(i * peaks / w * Math.PI + seed)) * h * amp - Math.sin(i * .05 + seed) * 4 - Math.sin(i * .21 + seed * 3) * 2; x.lineTo(i, y | 0); }
    x.lineTo(w, h); x.fill();
  });
  const islandTex = canvasTex(512, 128, x => {
    const isl = (cx: number, cy: number, s: number) => {
      x.fillStyle = '#22265a'; x.beginPath(); x.moveTo(cx - 30 * s, cy);
      for (let i = 0; i <= 12; i++) { const t = i / 12; x.lineTo(cx - 30 * s + t * 60 * s, cy + Math.sin(t * Math.PI) * 28 * s + (i % 2 ? 4 : 0) * s); }
      x.lineTo(cx + 30 * s, cy); x.fill(); x.fillRect(cx - 31 * s, cy - 3 * s, 62 * s, 4 * s);
      x.fillStyle = '#1a1d48';
      for (let k = -3; k <= 3; k++) { const px0 = cx + k * 7 * s, ph = (10 + ((k * 7 + 21) % 5)) * s; x.beginPath(); x.moveTo(px0 - 4 * s, cy - 2 * s); x.lineTo(px0, cy - 2 * s - ph); x.lineTo(px0 + 4 * s, cy - 2 * s); x.fill(); }
      x.fillStyle = 'rgba(140,170,255,.35)'; x.fillRect(cx + 12 * s, cy + 4 * s, 1.5 * s, 26 * s);
    };
    isl(80, 60, 1.1); isl(250, 34, .7); isl(420, 70, 1.4);
    x.fillStyle = '#1a1d48'; x.fillRect(236, 18, 28, 4); x.fillRect(240, 10, 20, 3); x.fillRect(247, 4, 6, 6);
  });
  const moonTex = canvasTex(48, 48, x => {
    x.fillStyle = '#fff3e0'; x.beginPath(); x.arc(24, 24, 20, 0, TAU); x.fill();
    x.fillStyle = '#ecd9bd'; [[16, 18, 4], [30, 28, 5], [24, 12, 2], [32, 16, 2], [18, 32, 3]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); });
  });
  const haloTex = canvasTex(64, 64, x => {
    const g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,220,.9)'); g.addColorStop(.36, 'rgba(255,120,150,.35)'); g.addColorStop(.5, 'rgba(255,80,120,.45)'); g.addColorStop(.56, 'rgba(180,120,255,.15)'); g.addColorStop(1, 'rgba(120,80,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }, false);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); halo.position.set(22, 40, -200); scene.add(halo);
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, fog: false })); moon.position.set(22, 40, -199); scene.add(moon);
  farPlane(islandTex, 300, 75, -160, 30, false);
  farPlane(silhouette('#1d1d50', 1.3, 5, .45), 420, 80, -150, -4, false);
  farPlane(silhouette('#18163e', 4.1, 8, .35), 320, 48, -90, 2);

  // 도깨비불 wisps and floating talismans
  const glowTex = canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, false);
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const wisps: { m: THREE.Mesh; x: number; y: number; z: number; ph: number; sp: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glowTex, color: 0x5ab8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.setScalar(rnd(.6, 1)); scene.add(m); wisps.push({ m, x: rnd(-40, 40), y: rnd(1.5, 5.5), z: rnd(-15, -6.5), ph: rnd(0, 9), sp: rnd(.4, 1) });
  }
  const wispLight = new THREE.PointLight(0x4aa8ff, 1.3 * PI, 10, 1.5); scene.add(wispLight);
  const talTex = canvasTex(8, 16, x => {
    x.fillStyle = '#e9cc6a'; x.fillRect(0, 0, 8, 16); x.fillStyle = '#c22a2a';
    x.fillRect(3, 2, 2, 1); x.fillRect(2, 4, 4, 1); x.fillRect(3, 5, 1, 4); x.fillRect(5, 6, 1, 3); x.fillRect(2, 10, 4, 1); x.fillRect(3, 12, 2, 2);
    x.fillStyle = '#b89a40'; x.fillRect(0, 15, 8, 1);
  });
  const talMat = new THREE.MeshBasicMaterial({ map: talTex, side: THREE.DoubleSide });
  const tals: { m: THREE.Mesh; x: number; y: number; z: number; ph: number; sp: number }[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.32, .64), talMat); scene.add(m); tals.push({ m, x: rnd(-40, 40), y: rnd(3, 7.5), z: rnd(-4, 2.5), ph: rnd(0, 9), sp: rnd(.3, .8) }); }

  return {
    glowTex, glowGeo,
    update(now: number, rdt: number, camX: number, camYaw: number) {
      for (const l of lanterns) l.L.intensity = l.base * (1 + Math.sin(now / 120 + l.ph) * .08 + Math.sin(now / 53 + l.ph) * .04);
      portal.rotation.z -= rdt * .6; portal2.rotation.z += rdt * 1.1; gateLight.intensity = (2.2 + Math.sin(now / 300) * .4) * PI;
      let wl = wisps[0], wd = 1e9;
      for (const w of wisps) {
        w.m.position.set(w.x + Math.sin(now / 1700 * w.sp + w.ph) * 1.2, w.y + Math.sin(now / 600 * w.sp + w.ph) * .4, w.z);
        w.m.rotation.y = camYaw; (w.m.material as THREE.MeshBasicMaterial).opacity = .7 + Math.sin(now / 90 + w.ph) * .2;
        const d = Math.abs(w.x - camX); if (d < wd) { wd = d; wl = w; }
      }
      wispLight.position.copy(wl.m.position);
      for (const t of tals) {
        t.m.position.set(t.x + Math.sin(now / 2100 * t.sp + t.ph) * 1.5, t.y + Math.sin(now / 900 * t.sp + t.ph) * .35, t.z);
        t.m.rotation.set(Math.sin(now / 1300 + t.ph) * .5, now / 1800 * t.sp + t.ph, Math.sin(now / 700 + t.ph) * .3);
      }
    },
  };
}
