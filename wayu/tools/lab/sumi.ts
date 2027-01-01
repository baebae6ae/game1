// A traveller painted in ink: a robe of real cloth, left as bare paper at the shoulders and soaked with ink from the hem
// up. Nothing ends in an edge: the hem comes apart into the ink it is made of, and when they walk it is drawn out behind.
// The figure is rendered on its own sheet and then laid on the finished picture, so its tones are its own.
import * as THREE from 'three';
const TAU = Math.PI * 2, lerp = (a: number, b: number, k: number) => a + (b - a) * k, cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a: number, b: number, v: number) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const curve = (pts: number[][]) => (t: number) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], k = cl((t - p1[0]) / (p2[0] - p1[0])), d = p2[0] - p1[0], m1 = (p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1) * d, m2 = (p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1) * d, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * p1[1] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2[1] + (k3 - k2) * m2; };
const NOISE = `
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
  float fb(vec2 p){ return ns(p)*.5+ns(p*2.03+7.1)*.27+ns(p*4.1+3.7)*.15+ns(p*8.3+1.3)*.08; }
  vec3 inkC(float d){ d=clamp(d,0.,1.); vec3 a=vec3(.972,.958,.925), b=vec3(.775,.795,.795), c=vec3(.44,.465,.485), e=vec3(.085,.085,.10); return d<.28 ? mix(a,b,d/.28) : d<.62 ? mix(b,c,(d-.28)/.34) : mix(c,e,(d-.62)/.38); }`;
const VERT = `attribute vec3 at; varying vec3 vA, vN, vL; varying float vZ; void main(){ vA=at; vL=position; vN=normalize(normalMatrix*normal); vec4 c=modelViewMatrix*vec4(position,1.); vZ=-c.z; gl_Position=projectionMatrix*c; }`;
const U = { tDep: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.1, 2000) }, uT: { value: 0 }, uSoak: { value: .6 }, uGo: { value: 0 } };
const HEAD = `precision highp float; varying vec3 vA, vN, vL; varying float vZ; uniform sampler2D tDep; uniform vec2 uRes, uNF; uniform float uT, uSoak, uGo; layout(location=1) out vec4 oB; ${NOISE}
  void hide(){ float d=texture2D(tDep,gl_FragCoord.xy/uRes).r; d=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); if(d<vZ-.35) discard; }
  float lit(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); return dot(n,normalize(vec3(-.5,.72,.48)))*.5+.5; }`;
const paint = (part: number, body: string, uniforms: any = {}, o: any = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, ...uniforms }, vertexShader: VERT, fragmentShader: `layout(location=0) out vec4 oA; ${HEAD.replace('precision highp float;', '')} ${uniforms.tH ? 'uniform sampler2D tH;' : ''} void main(){ hide(); vec3 col=vec3(1.); float al=1., ln=1.; ${body} if(al<.02) discard; oA=vec4(col*al,al); oB=vec4(vZ, ${(part / 10).toFixed(2)}, ln, 1.)*al; }`, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o });

function headArt() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d')!, X = 512, Y = 545;
  g.fillStyle = '#f7e9d8'; g.fillRect(0, 0, 2048, 1024);
  const bl = (x: number, y: number, rx: number, ry: number, col: string, a: number) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.55, `rgba(${col},${a * .45})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); };
  for (const s of [-1, 1]) bl(X + s * 150, Y + 62, 84, 62, '222,112,92', .5);
  bl(X, Y - 130, 330, 150, '150,140,140', .32); bl(X, Y + 300, 420, 150, '160,140,130', .4); bl(X, Y + 40, 26, 20, '205,130,105', .32);
  const st = (p: number[][], w: number[], a = .92) => { const n = 40; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], y = u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1], r = t < .5 ? lerp(w[0], w[1], t * 2) : lerp(w[1], w[2], t * 2 - 1); g.fillStyle = `rgba(38,32,36,${a})`; g.beginPath(); g.arc(x, y, Math.max(.4, r), 0, TAU); g.fill(); } };
  for (const s of [-1, 1]) {
    st([[X + s * 52, Y - 78], [X + s * 92, Y - 98], [X + s * 142, Y - 76]], [3, 5.5, 1.5], .55);                       // brow
    g.fillStyle = '#241f24'; g.beginPath(); g.ellipse(X + s * 94, Y + 4, 20, 27, 0, 0, TAU); g.fill();
    st([[X + s * 66, Y - 8], [X + s * 92, Y - 30], [X + s * 126, Y - 6]], [2, 6, 2], .95);                                 // the lid, one touch of the brush
    g.fillStyle = 'rgba(255,252,246,.95)'; g.beginPath(); g.arc(X + s * 94 - 6, Y - 5, 5.5, 0, TAU); g.fill();
  }
  st([[X - 24, Y + 92], [X, Y + 106], [X + 24, Y + 92]], [1.5, 4, 1.5], .8);
  // hair, combed up under the hat; its edge is the ends of the strokes
  const line = (x: number) => { let d = Math.abs(x - X); if (d > 1024) d = 2048 - d; return d < 300 ? 372 - 20 * Math.cos(d / 300 * Math.PI) : d < 470 ? lerp(392, 600, sm(300, 405, d)) - 120 * sm(425, 470, d) : lerp(480, 690, sm(530, 660, d)); };
  g.fillStyle = '#211e23'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 2048; x += 4) g.lineTo(x, line(x) + (hash(x * .37) - .5) * 9); g.lineTo(2048, 0); g.fill();
  for (let i = 0; i < 520; i++) { const x = hash(i) * 2048, e = line(x), v = hash(i + 7); g.strokeStyle = v < .6 ? `rgba(128,130,140,${.08 + v * .2})` : `rgba(28,25,30,.8)`; g.lineWidth = 1.5 + hash(i + 3) * 3; g.beginPath(); g.moveTo(x + (hash(i + 5) - .5) * 60, 120); g.quadraticCurveTo(x + 10, e * .6, x, e + (v < .6 ? -14 : 12) * hash(i + 11)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return { t, line };
}
let HA: ReturnType<typeof headArt> | null = null;

export function sumi() {
  const body = new THREE.Scene(), air = new THREE.Scene(), root = new THREE.Group(); body.add(root);
  const TOP = .88, HEM = .0, Rr = curve([[0, .05], [.05, .092], [.13, .142], [.25, .16], [.37, .15], [.43, .152], [.6, .2], [.8, .262], [1, .335]]), DZ = .84, HR = .158, HY = 1.0;
  const S = { lz: 0, vz: 0, lx: 0, vx: 0, tilt: 0, vt: 0, aL: 0, vL: 0, aR: 0, vR: 0, hx: 0, vh: 0, sp: 0, ph: 0, sit: 0, t: 0, roll: 0, turn: 0, yaw: 0, first: true, rz: 0, vr: 0, rx: 0, vrx: 0, soak: .62 };
  const v = new THREE.Vector3();
  const fold = (a: number, t: number) => Math.sin(a * 5 + Math.sin(a * 2 + .6) * 1.3 + t * .9) * .6 + Math.sin(a * 9 + 1.7 + Math.sin(t * 2.2)) * .4;
  const P = (a: number, t: number, off = 0) => {
    t = Math.max(0, t); const h = TOP * (1 - S.sit * .35), low = Math.pow(t, 1.8), y = lerp(h, HEM, t), sit = S.sit * sm(.42, 1, t), sx = Math.sin(a), cz = Math.cos(a), f = fold(a, t);
    let r = Rr(t) * (1 + sm(.36, 1, t) * .1 * f + sit * .5) + off;
    const st = Math.sin(S.ph) * S.sp; r += Math.max(-.045, low * .1 * st * (Math.exp(-Math.pow((a - .45) / .5, 2)) - Math.exp(-Math.pow((a + .45) / .5, 2))));
    const flow = Math.sin(S.t * 5.2 - t * 6 + a * 2.2) * .016 * low * (.25 + S.sp), br = Math.sin(S.t * 1.6) * .005 * (1 - t);
    // what trails behind is drawn out longer, and lifts
    const behind = sm(.2, -1, cz) * low, pull = -S.lz * behind * .9;
    return v.set(sx * r * (1 - sm(.1, 0, t) * .0) + S.lx * low + S.roll * (1 - t) * .018, y + br + (Math.abs(S.lz) * low * .34 * sm(-.4, -1, cz)) + sit * .01, cz * r * DZ + S.lz * low - pull + flow + S.tilt * (1 - t) * .15 + sit * .05);
  };
  type Sk = { g: THREE.BufferGeometry; n: number; NA: number; NT: number; wrap: boolean; f: (u: number, w: number) => THREE.Vector3 }; const skins: Sk[] = [];
  const sheet = (NA: number, NT: number, f: Sk['f'], m: THREE.Material, at: (u: number, w: number) => number[], wrap = false) => {
    const n = (NA + 1) * (NT + 1), g = new THREE.BufferGeometry(), id: number[] = [], A: number[] = []; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NA; i++) { A.push(...at(i / NA, j / NT)); if (i < NA && j < NT) { const p = j * (NA + 1) + i; id.push(p, p + NA + 1, p + 1, p + 1, p + NA + 1, p + NA + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(id); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; root.add(o); skins.push({ g, n, NA, NT, wrap, f }); return o; };
  // ---- the robe
  const robe = paint(1, `
    float a=vA.x, t=vA.y, f=vA.z, L=lit(); vec2 q=vec2(sin(a)*2.1,cos(a)*2.1); float n1=fb(q*1.1+vec2(t*2.6,-t*1.3)+3.), n2=fb(q*3.1+vec2(t*5.,t*3.)+11.), hair=ns(vec2(a*34.,t*2.2))*.6+ns(vec2(a*77.,t*4.))*.4;
    float sh=smoothstep(.66,.22,L+(n1-.5)*.34), te=t+(n1-.5)*.42+(n2-.5)*.13, so=smoothstep(uSoak-.3,uSoak+.26,te), rim=exp(-pow((te-uSoak+.2)/.05,2.));
    float fl=smoothstep(.45,.92,-f)*smoothstep(.36,.6,t)*(.45+.9*fb(vec2(a*2.,t*4.)));
    float d=.045+sh*.27+rim*.07+so*(.50+.42*n2+.2*(hair-.5))+fl*.26+(gl_FrontFacing?0.:.45);
    float dry=smoothstep(.56,.95,t)*(1.-so)*0.; col=inkC(d-dry);
    float e=smoothstep(.62,1.,t); float w=fb(vec2(a*3.2,t*3.-uT*.22)+20.); al=1.-smoothstep(.34,1.02,e*(.86+uGo*.12)+(w-.5)*1.5*e+(hair-.5)*.34*e); al*=1.-smoothstep(.84,.99,t+(hair-.5)*.10+(w-.5)*.16); ln=1.-smoothstep(.5,.72,t);`);
  robe.forceSinglePass = false; const rb = sheet(96, 40, (u, t) => P(u * TAU - Math.PI, t), robe, (u, t) => { const a = u * TAU - Math.PI; return [a, t, fold(a, t)]; }, true); rb.renderOrder = 0;
  const inner = paint(1, `float a=vA.x,t=vA.y; float n=fb(vec2(sin(a)*3.,t*4.)); float e=smoothstep(.55,.98,t); al=(1.-smoothstep(.25,.95,e*.95+(n-.5)*.9*e))*(1.-smoothstep(.8,.97,t)); col=inkC(.60+.3*n); ln=0.;`, {}, { side: THREE.BackSide, depthWrite: false }); const im = new THREE.Mesh(rb.geometry, inner); im.frustumCulled = false; im.renderOrder = -2; root.add(im); robe.side = THREE.FrontSide;
  // ---- collar, cord
  const band = (pa: number[][], w: number, m: THREE.Material, off: number, n = 20, free?: (s: number) => [number, number, number]) => { const k = pa.length - 1, fa = curve(pa.map((p, i) => [i / k, p[0]])), ft = curve(pa.map((p, i) => [i / k, p[1]])); sheet(n, 2, (s, e) => { const a = fa(s), t = ft(s), da = (fa(Math.min(1, s + .03)) - fa(Math.max(0, s - .03))) * .33, dt = ft(Math.min(1, s + .03)) - ft(Math.max(0, s - .03)), L = Math.hypot(da, dt) || 1, h = (e - .5) * w, p = P(a - dt / L * h * 3, t + da / L * h, off + (e === .5 ? .004 : 0)); if (free) { const q = free(s); p.x += q[0]; p.y += q[1]; p.z += q[2]; } return p; }, m, (s, e) => [s, e, 0]); };
  const white = paint(2, `float n=fb(vec2(vA.x*9.,vA.y*3.)); col=inkC(.0+.10*smoothstep(.6,.2,lit())+.06*n);`), dark = paint(3, `float n=fb(vec2(vA.x*14.,vA.y*2.)); col=inkC(.74+.24*n); al=step(.2,1.);`);
  const red = paint(4, `float n=fb(vec2(vA.x*12.,vA.y*2.)), h=ns(vec2(vA.y*9.,vA.x*5.)); col=mix(vec3(.80,.27,.20),vec3(.58,.12,.10),clamp(smoothstep(.62,.25,lit())*.7+n*.5-.1,0.,1.)); al=1.-smoothstep(.5,.52,smoothstep(.8,1.,vA.x)*vA.z*(.4+h)); ln=.35;`);
  band([[3.1, .0], [1.55, .02], [.62, .085], [-.05, .2], [-.42, .33]], .05, dark, .008, 30); band([[3.1, -.01], [1.55, .006], [.62, .066], [.0, .172], [-.24, .25]], .024, white, .014, 30);
  band([[-3.1, .0], [-1.55, .02], [-.62, .085], [-.04, .19]], .05, dark, .005, 26); band([[-3.1, -.01], [-1.55, .006], [-.62, .066], [-.06, .165]], .024, white, .011, 26);
  const BT = .36; band([[-Math.PI, BT], [-1.5, BT + .004], [0, BT + .014], [1.5, BT + .004], [Math.PI, BT]], .026, red, .009, 60);
  for (const [a0, l, w, z] of [[.13, .36, .02, 0], [.27, .29, .018, 1]]) sheet(22, 2, (s, e) => { const p = P(.2, BT + .01, .014), lag = s * s; p.x += (a0 - .2) * .16 * s + (e - .5) * w * (.7 + s * .6) + S.rx * lag + Math.sin(S.t * 2.4 + z * 2 + s * 2) * .008 * lag; p.y -= s * l * (1 - S.sit * .45) - Math.abs(S.rz) * lag * .5; p.z += S.rz * lag * 1.25 + .05 * s + S.sit * .1 * s; return p; }, red, (s, e) => [s, e, 1]);
  // ---- sleeves: two long panels of cloth hung from the arm, a hand's breadth longer than the hand
  const q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), o = new THREE.Vector3();
  const armAt = (sd: number, s: number) => { const A = sd < 0 ? S.aL : S.aR, h = TOP * (1 - S.sit * .35) - TOP; q0.set(sd * .07, .785 + h, S.tilt * .13); q1.set(sd * .225, .69 + h, -.02 + A * .03 + S.tilt * .1); q2.set(sd * (.205 - S.sit * .12), .535 + h + Math.abs(A) * .03, .07 + A * .17 + S.sit * .13 + S.tilt * .06); return o.copy(q0).multiplyScalar((1 - s) * (1 - s)).addScaledVector(q1, 2 * s * (1 - s)).addScaledVector(q2, s * s); };
  for (const sd of [-1, 1]) {
    const pt = (u: number, s: number, k = 1) => { const a = u * TAU, c = armAt(sd, s), deep = .055 + .2 * (1 - S.sit * .6) * Math.pow(sm(.05, 1.02, s), 1.25), th = .058 * sm(-.05, .25, s) * (1 - .35 * s), up = Math.cos(a), lat = Math.sin(a), dn = (1 - up) * .5, V = sd < 0 ? S.vL : S.vR, ripple = Math.sin(s * 9 + dn * 5 + sd) * .006 * s;
      const nx = sd * (lat * th * k * (1 - dn * .3) + ripple), swing = (-V * .016 + S.lz * 1.15) * dn * dn * s; return o.copy(c).add(v.set(nx + sd * dn * .018 * s + S.lx * dn * s * 1.1, .045 * (1 - s * .3) - dn * deep * 2 * (k < 1 ? .96 : 1) * (.5 + .5 * s) * .86 + Math.abs(swing) * .25, -dn * deep * .42 + swing)); };
    const cloth = paint(sd < 0 ? 5 : 6, `
      float u=vA.x, s=vA.y, dn=vA.z, L=lit(); vec2 q=vec2(s*2.4,dn*3.)+${sd < 0 ? '5.' : '19.'}; float n1=fb(q*1.3), n2=fb(q*4.), sh=smoothstep(.68,.24,L+(n1-.5)*.3), te=dn*.62+s*.3+(n1-.5)*.4, so=smoothstep(.56,1.02,te+uGo*.04);
      float fl=smoothstep(.80,.98,sin(dn*7.+s*9.+n1*3.)*.5+.5)*smoothstep(.25,.7,s)*.16; float d=.045+sh*.27+so*(.34+.4*n2)+fl; if(!gl_FrontFacing) d=.22+.22*n2+.12*s; d=mix(d,.02,smoothstep(.945,.955,s)*(gl_FrontFacing?.75:0.)); col=inkC(d);`);
    const mesh = sheet(36, 22, (u, s) => pt(u, s), cloth, (u, s) => [u, s, (1 - Math.cos(u * TAU)) * .5], true); if (sd < 0) { const ix = mesh.geometry.index!; const a = ix.array as any; for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = a[i + 1]; a[i + 1] = k; } }
  }
  // ---- feet, head, hat
  const shoe = paint(7, `col=inkC(.86+.14*ns(vL.xz*40.));`), feet = [-1, 1].map(() => { const g = new THREE.SphereGeometry(.05, 16, 12); g.setAttribute('at', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); const f = new THREE.Mesh(g, shoe); f.scale.set(.8, .6, 1.5); f.renderOrder = -1; root.add(f); return f; });
  const head = new THREE.Group(); root.add(head); HA ??= headArt();
  { const g = new THREE.SphereGeometry(HR, 64, 48), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = [];
    for (let i = 0; i < p.count; i++) { const y = (1 - uv.getY(i)) * 1024, e = HA.line(uv.getX(i) * 2048), k = 1 + .05 * sm(16, -50, y - e), Y = p.getY(i) / HR, jaw = sm(.0, -1, Y); p.setXYZ(i, p.getX(i) * k * (1 - jaw * .1), p.getY(i) * k * 1.03, p.getZ(i) * k * (.96 - jaw * .02)); at.push(uv.getX(i), uv.getY(i), 0); }
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); head.add(new THREE.Mesh(g, paint(8, `vec3 c=texture(tH,vA.xy).rgb; float n=fb(vL.xy*14.+3.), k=step(.45,c.g); col=mix(mix(c,c*1.35,smoothstep(.55,.95,lit())*.5),c*mix(vec3(1.),vec3(.80,.79,.80),smoothstep(.55,.2,lit()+(n-.5)*.2)),k); ln=.9;`, { tH: { value: HA.t } })));
    for (const s of [-1, 1]) { const eg = new THREE.SphereGeometry(HR * .17, 14, 12); eg.setAttribute('at', new THREE.Float32BufferAttribute(new Float32Array(eg.attributes.position.count * 3), 3)); const e = new THREE.Mesh(eg, paint(8, `col=vec3(.95,.865,.78)*mix(1.,.84,smoothstep(.6,.25,lit()));`)); e.scale.set(.5, 1.1, .75); e.position.set(s * HR * .985, -HR * .1, -HR * .02); head.add(e); } }
  const hat = new THREE.Group(); head.add(hat); hat.position.y = HR * .56; hat.rotation.x = -.06;
  { const lath = (pts: number[][], seg: number) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = []; for (let i = 0; i < uv.count; i++) at.push(uv.getX(i), uv.getY(i), 0); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); return g; };
    const cr = curve([[0, .122], [.1, .117], [.5, .105], [.85, .1], [.95, .094], [1, .0]]), cp: number[][] = []; for (let i = 0; i <= 40; i++) { const k = i / 40; cp.push([Math.max(.0004, cr(k)), .19 * Math.min(1, k * 1.05) - (k > .95 ? (k - .95) * .12 : 0)]); }
    hat.add(new THREE.Mesh(lath(cp, 56), paint(9, `float n=fb(vec2(vA.x*16.,vA.y*2.)), h=ns(vec2(vA.x*150.,vA.y*2.)); col=inkC(.97-.27*smoothstep(.62,.9,lit()+(n-.5)*.3)-.08*h);`)));
    const br: number[][] = []; for (let i = 0; i <= 24; i++) { const k = i / 24; br.push([lerp(.345, .112, k), -.03 * Math.pow(1 - k, 2) + .012 * Math.sin(k * Math.PI)]); }
    hat.add(new THREE.Mesh(lath(br, 84), paint(9, `float n=fb(vec2(sin(vA.x*6.283)*3.,cos(vA.x*6.283)*3.)+vA.y), h=ns(vec2(vA.y*46.,vA.x*3.)); col=inkC(.93-.30*(1.-vA.y)*(.45+.55*n)-.1*h+(gl_FrontFacing?0.:-.04)); col=mix(col,inkC(.95),smoothstep(.05,.02,vA.y)); ln=.5;`))); }
  for (const s of [-1, 1]) sheet(18, 1, (k, e) => { const a = lerp(.05, 2.95, k) , R = HR * 1.035; /* from the brim, down the cheek, tied under the chin */ const c = Math.cos(a * .5 + .12), y = HR * (.5 - 1.52 * Math.sin(a * .5)), x = s * Math.max(.004, R * Math.sqrt(Math.max(0, 1 - Math.pow(y / (HR * 1.06), 2))) * (.985 - .1 * k)) , z = HR * (.14 + .34 * k) * (k > .8 ? 1 : 1); o.set(x + (e - .5) * .002, y + (e - .5) * .004 * c, z + (e - .5) * .009); return o.applyQuaternion(head.quaternion).add(head.position); }, dark, (k, e) => [k, e, 0]);

  // ---- ink in the air: what comes off the hem, curling as it thins
  const NP = 64, pg = new THREE.PlaneGeometry(1, 1), pk = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4); pg.setAttribute('k', pk);
  const pm = new THREE.InstancedMesh(pg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'in vec4 k; out vec2 vU; out vec4 vK; out float vZ; void main(){ vU=uv; vK=k; mat4 m=modelViewMatrix*instanceMatrix; vec4 c=m*vec4(0.,0.,0.,1.); vec3 ax=(m*vec4(1.,0.,0.,0.)).xyz, ay=(m*vec4(0.,1.,0.,0.)).xyz; float sx=length(ax), sy=length(ay); vec2 d=normalize(ax.xy+vec2(1e-4)); c.xy+=d*position.x*sx+vec2(-d.y,d.x)*position.y*sy*(d.x<0.?-1.:1.); vZ=-c.z; gl_Position=projectionMatrix*c; }',
    fragmentShader: `out vec4 oA; in vec2 vU; in vec4 vK; in float vZ; uniform sampler2D tDep; uniform vec2 uRes,uNF; uniform float uT; ${NOISE} void main(){ float dd=texture(tDep,gl_FragCoord.xy/uRes).r; dd=uNF.x*uNF.y/(uNF.y-dd*(uNF.y-uNF.x)); if(dd<vZ-.5) discard;
      float k=vK.x, s=vK.y*37.; vec2 p=vU-.5; vec2 w=vec2(fb(vU*2.3+s+k*.5),fb(vU*2.3+s+9.-k*.4))-.5; p+=w*(.28+.5*k); float r=length(p*vec2(1.,1.25))*2.; float th=fb(vec2(vU.x*3.+s,vU.y*7.)+w*3.); float a=smoothstep(1.,.15,r)*smoothstep(.18+k*.5,.62+k*.45,th+.22*(1.-r)); a*=smoothstep(0.,.12,k)*pow(1.-k,1.3)*vK.z; if(a<.004) discard; oA=vec4(mix(vec3(.085,.085,.10),vec3(.40,.44,.47),clamp(k*1.3,0.,1.)),a); }` }), NP);
  pm.frustumCulled = false; air.add(pm); const Q = Array.from({ length: NP }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), t: -9, l: 1, sx: .1, sy: .1, r: 0, y: 0, a: 1 })); let qi = 0, em = 0;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.05, 1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'out vec2 vU; out vec2 vW; out float vZ; void main(){ vU=uv-.5; vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; vec4 c=viewMatrix*w; vZ=-c.z; gl_Position=projectionMatrix*c; }', fragmentShader: `out vec4 oA; in vec2 vU,vW; in float vZ; uniform sampler2D tDep; uniform vec2 uRes,uNF; uniform float uT,uGo; ${NOISE} void main(){ float dd=texture(tDep,gl_FragCoord.xy/uRes).r; dd=uNF.x*uNF.y/(uNF.y-dd*(uNF.y-uNF.x)); float so=smoothstep(.9,.25,abs(dd-vZ)); float n=fb(vW*3.2), m=fb(vW*9.+4.), r=length(vU)*2.+(n-.5)*.75; float a=smoothstep(1.,.1,r)*(.34+.4*m)+smoothstep(.08,.0,abs(r-.74))*.10; a*=(1.-uGo*.35); oA=vec4(.15,.16,.185,a*so*.62*smoothstep(1.,.6,length(vU)*2.)); }` })); pool.rotation.x = -Math.PI / 2; pool.renderOrder = -1; air.add(pool);

  // ---- laying the sheet down
  const rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, type: THREE.HalfFloatType } as any), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const comp = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, a: { value: rt.textures[0] }, b: { value: rt.textures[1] }, uO: { value: new THREE.Vector3() } }, vertexShader: 'out vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `out vec4 o; in vec2 vU; uniform sampler2D a,b; uniform vec2 uRes; uniform vec3 uO; uniform float uT; ${NOISE}
      void main(){ vec2 px=1./uRes, f=(gl_FragCoord.xy-uO.xy)/uO.z; if(abs(f.x)>1.3||f.y<-.5||f.y>1.8) discard; float S=uO.z;
        vec2 w=vec2(fb(f*9.+2.),fb(f*9.+31.))-.5, w2=vec2(ns(f*60.),ns(f*60.+8.))-.5; vec2 u=vU+(w*.016+w2*.0035)*S*px;
        vec4 A=texture(a,u), B=texture(b,u); float pr=.45+1.25*smoothstep(.3,.72,fb(f*5.+13.)), R=max(.7,S*.0048)*pr, e=0., far=0.; 
        for(int i=0;i<12;i++){ float g=float(i)*.5236; vec2 d=vec2(cos(g),sin(g))*R*px; vec4 C=texture(a,u+d), D=texture(b,u+d); float out1=clamp(A.a-C.a,0.,1.); float dp=(C.a>.5&&A.a>.5)?smoothstep(.02,.05,D.x/C.a-B.x/A.a)*step(.01,abs(D.y/C.a-B.y/A.a)):0.; e+=max(out1,dp*.75); }
        float ln=smoothstep(.12,.5,e/12.)*clamp(B.z/max(B.a,.01),0.,1.)*smoothstep(.18,.5,pr*.62); vec3 c=A.rgb/max(A.a,.001);
        vec3 bl=vec3(0.); float ba=0.; for(int i=0;i<8;i++){ float g=float(i)*.785; vec4 C=texture(a,u+vec2(cos(g),sin(g))*S*.012*px); bl+=C.rgb; ba+=C.a; } c=mix(c,bl/max(ba,.001),.3);
        float gr=ns(f*150.)*.6+ns(f*310.)*.4, lu=dot(c,vec3(.333)); c*=1.+(gr-.5)*.16*smoothstep(.95,.5,lu); c=mix(c,vec3(.10,.10,.115),ln*.84); o=vec4(c*A.a,A.a); }` });
  const qs = new THREE.Scene(), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp); qm.frustumCulled = false; qs.add(qm);
  const spring = (x: number, xv: number, to: number, f: number, z: number, h: number) => { xv += ((to - x) * f * f - 2 * z * f * xv) * h; return [x + xv * h, xv]; }, M = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), pw = new THREE.Vector3(), pc = new THREE.Color();
  return {
    root, S, D: { hy: HY, head: HR }, mount(_: THREE.Object3D) {},
    move(at: THREE.Vector3, yaw: number, vel: number, phase: number, sit: number, dt: number, t: number, _c?: number) {
      if (S.first) { S.yaw = yaw; S.first = false; } const turn = Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) / Math.max(dt, .001); S.yaw = yaw; S.t = t; S.ph = phase; S.sit = sit; S.sp += (cl(vel / 2.1, 0, 1.7) * (1 - sit) - S.sp) * (1 - Math.exp(-dt * 6));
      const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n, sw = Math.sin(phase) * .8 * Math.min(1.1, S.sp);
      for (let i = 0; i < n; i++) { [S.lz, S.vz] = spring(S.lz, S.vz, -S.sp * .105, 6.5, .34, h); [S.lx, S.vx] = spring(S.lx, S.vx, cl(-turn * .035, -.14, .14) + Math.sin(phase) * .014 * S.sp, 6.5, .34, h); [S.rz, S.vr] = spring(S.rz, S.vr, -S.sp * .17, 5.2, .26, h); [S.rx, S.vrx] = spring(S.rx, S.vrx, cl(-turn * .05, -.2, .2), 5.2, .26, h); [S.tilt, S.vt] = spring(S.tilt, S.vt, Math.min(S.sp, 1.15) * .42, 6, .5, h); [S.aL, S.vL] = spring(S.aL, S.vL, sw, 9, .45, h); [S.aR, S.vR] = spring(S.aR, S.vR, -sw, 9, .45, h); [S.hx, S.vh] = spring(S.hx, S.vh, S.tilt * .12 - S.vt * .03, 8, .4, h); }
      S.roll = Math.sin(phase) * S.sp; S.turn = lerp(S.turn, cl(turn * .1, -.35, .35), 1 - Math.exp(-dt * 5)); S.soak = lerp(S.soak, .64 - Math.min(1.3, S.sp) * .12, 1 - Math.exp(-dt * 1.5)); U.uSoak.value = S.soak; U.uGo.value = Math.min(1, S.sp); U.uT.value = t;
      const bob = Math.abs(Math.cos(phase)) * .026 * S.sp; root.position.copy(at); root.position.y += bob; root.rotation.set(0, yaw, S.roll * .018);
      for (const s of skins) { const p = s.g.attributes.position as THREE.BufferAttribute, W = s.NA + 1; for (let i = 0; i < s.n; i++) { const w = s.f((i % W) / s.NA, Math.floor(i / W) / s.NT); p.setXYZ(i, w.x, w.y, w.z); } p.needsUpdate = true; s.g.computeVertexNormals(); if (s.wrap) { const N = s.g.attributes.normal as THREE.BufferAttribute; for (let j = 0; j <= s.NT; j++) { const a = j * W, b = a + s.NA; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } }
      head.position.set(S.roll * .02, HY - sit * TOP * .35 + Math.sin(t * 1.6) * .004, S.tilt * .16); head.rotation.set(S.hx + sit * .05, S.turn + Math.sin(t * .45) * .06 * (1 - Math.min(1, S.sp)), -S.roll * .03 + S.lx * .4);
      feet.forEach((f, i) => { const k = i ? 1 : -1, c = Math.sin(phase) * k; f.visible = sit < .5; f.position.set(k * .075, .028 - bob + Math.max(0, Math.cos(phase) * k) * .045 * S.sp, c * .15 * Math.min(1.1, S.sp) + .05); f.rotation.x = -c * .35 * S.sp; });
      // let ink go from the hem: a thread when still, a stream when moving
      em += dt * (S.sp > .15 ? 12 + S.sp * 16 : 1.2); const sn = Math.sin(yaw), cs = Math.cos(yaw); while (em > 1) { em--; const q = Q[qi++ % NP], z = qi * 1.37, a = Math.PI + (hash(z) - .5) * (S.sp > .15 ? 2.1 : 6), p = P(a, .93 + hash(z + 1) * .07); q.p.set(at.x + p.x * cs + p.z * sn, at.y + Math.max(.05, p.y) + hash(z + 2) * .05, at.z - p.x * sn + p.z * cs); const b = S.sp; q.v.set(sn * vel * .28 + (hash(z + 3) - .5) * .22, .04 + hash(z + 4) * .16 * (.4 + b), cs * vel * .28 + (hash(z + 5) - .5) * .22); q.t = t; q.l = (.75 + hash(z + 6) * .75) * (b > .15 ? 1 : 1.5); q.sx = (.2 + hash(z + 7) * .22) * (1 + b * .75); q.sy = .13 + hash(z + 8) * .14; q.y = yaw - Math.PI / 2; q.r = (hash(z + 9) - .5) * .5; q.a = b > .15 ? .46 + .26 * hash(z + 10) : .22; }
      Q.forEach((q, i) => { const k = cl((t - q.t) / q.l); q.v.multiplyScalar(Math.exp(-dt * 1.8)); q.p.addScaledVector(q.v, dt); eu.set(0, q.y, q.r + k * .35); qt.setFromEuler(eu); const g = .75 + k * 1.1; M.compose(q.p, qt, sc.set(q.sx * g, q.sy * g, q.sx * g)); pm.setMatrixAt(i, M); pk.setXYZW(i, k >= 1 ? 1 : k, hash(i * 3.3 + Math.floor(q.t * 7)), q.a, 0); }); pm.instanceMatrix.needsUpdate = pk.needsUpdate = true; pool.position.copy(at); pool.position.y += .035;
    },
    overlay(dep: THREE.Texture, w: number, h: number, cam: THREE.PerspectiveCamera, r: THREE.WebGLRenderer) {
      U.tDep.value = dep; U.uRes.value.set(w, h); U.uNF.value.set(cam.near, cam.far); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      pw.copy(root.position).project(cam); const x = (pw.x * .5 + .5) * w, y = (pw.y * .5 + .5) * h; pw.copy(root.position); pw.y += 1; pw.project(cam); comp.uniforms.uO.value.set(x, y, Math.max(8, (pw.y * .5 + .5) * h - y));
      const ac = r.autoClear, ca = r.getClearAlpha(); r.getClearColor(pc); r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; r.render(body, cam); r.setRenderTarget(null); r.setClearColor(pc, ca); r.autoClear = false; r.render(air, cam); r.render(qs, cam2); r.autoClear = ac;
    },
  };
}
