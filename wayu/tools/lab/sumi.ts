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
const U = { tDep: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.1, 2000) }, uT: { value: 0 }, uSoak: { value: .6 }, uGo: { value: 0 }, uG: { value: 0 }, uSf: { value: 0 }, uDir: { value: new THREE.Vector2() } };
const HEAD = `precision highp float; varying vec3 vA, vN, vL; varying float vZ; uniform sampler2D tDep; uniform vec2 uRes, uNF; uniform float uT, uSoak, uGo, uG; layout(location=1) out vec4 oB; ${NOISE}
  void hide(){ float d=texture2D(tDep,gl_FragCoord.xy/uRes).r; d=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); if(d<vZ-.35) discard; }
  float lit(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); return dot(n,normalize(vec3(-.5,.72,.48)))*.5+.5; }`;
const paint = (part: number, body: string, uniforms: any = {}, o: any = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, ...uniforms }, vertexShader: VERT, fragmentShader: `layout(location=0) out vec4 oA; ${HEAD.replace('precision highp float;', '')} ${uniforms.tH ? 'uniform sampler2D tH;' : ''} void main(){ hide(); vec3 col=vec3(1.); float al=1., ln=1.; ${body} if(al<.02) discard; oA=vec4(col*al,al); oB=vec4(vZ, ${(part / 10).toFixed(2)}, ln, 1.)*al; }`, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o });

function headArt() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d')!, X = 512, Y = 566;
  g.fillStyle = '#fbefe0'; g.fillRect(0, 0, 2048, 1024);
  // a wash put down wet: uneven, with a darker rim where it dried
  const wash = (x: number, y: number, rx: number, ry: number, col: string, a: number, sd: number) => { const edge = (k: number) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * TAU, q = k * (1 + .13 * Math.sin(t * 2 + sd) + .08 * Math.sin(t * 3 + sd * 2.1) + .05 * Math.sin(t * 7 + sd * 3.7)); g.lineTo(x + Math.cos(t) * rx * q, y + Math.sin(t) * ry * q); } g.fill(); }; g.save(); for (let i = 0; i < 9; i++) { g.filter = `blur(${10 - i * .6}px)`; g.fillStyle = `rgba(${col},${a / 9})`; edge(1 - i * .085); } g.restore(); };
  wash(X - 172, Y + 66, 82, 50, '226,104,84', .74, 1.3); wash(X + 170, Y + 70, 88, 48, '226,104,84', .7, 4.1); wash(X + 2, Y + 50, 30, 20, '222,120,98', .4, 2.2);
  wash(X, Y - 200, 360, 120, '150,150,160', .5, .7); wash(X, Y + 330, 300, 110, '170,140,125', .6, 5.2);
  // one touch of the brush: pressure along the way, hairs at the end
  const st = (p: number[][], w: number[], a = .92, col = '36,30,34', dry = 0) => { const n = 90; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], y = u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1], r = Math.max(.5, t < .5 ? lerp(w[0], w[1], sm(0, 1, t * 2)) : lerp(w[1], w[2], sm(0, 1, t * 2 - 1))); g.fillStyle = `rgba(${col},${a * .5 * (1 - dry * t)})`; for (let b = 0; b < 3; b++) { g.beginPath(); g.arc(x + (hash(b + p[0][0]) - .5) * r * .7, y + (hash(b * 3 + p[0][1]) - .5) * r * .7, r * .8, 0, TAU); g.fill(); } } };
  for (const s of [-1, 1]) { const ex = X + s * (s < 0 ? 108 : 106), ey = Y + (s < 0 ? 0 : -2);
    st([[ex - s * 30, ey - 89], [ex + s * 7, ey - 109], [ex + s * 46, ey - 87]], [4, 10, 3], .34, '60,52,56', .7);                                    // brow: pale and soft
    g.save(); g.filter = 'blur(1.6px)'; const q = g.createLinearGradient(0, ey - 32, 0, ey + 36); q.addColorStop(0, '#1b171b'); q.addColorStop(.55, '#2a2122'); q.addColorStop(1, '#6a4536'); g.fillStyle = q; g.beginPath(); g.ellipse(ex, ey + 3, 23, 33, s * -.06, 0, TAU); g.fill(); g.restore();
    st([[ex - s * 27, ey - 16], [ex, ey - 46], [ex + s * 31, ey - 10]], [2, 7, 2], .9);   // the lid, and its flick
    g.fillStyle = 'rgba(255,253,247,.96)'; g.beginPath(); g.ellipse(ex - 7, ey - 10, 7, 9, .3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,244,230,.5)'; g.beginPath(); g.ellipse(ex + 8, ey + 17, 4, 5, 0, 0, TAU); g.fill(); }
  st([[X + 8, Y + 34], [X + 16, Y + 56], [X - 4, Y + 58]], [1, 3.6, 1], .5, '120,66,54');
  st([[X - 36, Y + 98], [X + 2, Y + 128], [X + 38, Y + 95]], [1.5, 5, 1.5], .85, '92,40,38'); wash(X + 2, Y + 124, 17, 8, '205,84,74', .7, 3);
  // ear: two lines and a little colour
  for (const s of [-1, 1]) { const e = (X + s * 522 + 2048) % 2048; wash(e, Y + 20, 34, 52, '226,130,108', .5, 2 + s); st([[e - s * 26, Y - 34], [e + s * 52, Y - 44], [e + s * 4, Y + 66]], [2, 4.5, 1.5], .62, '90,58,52'); st([[e - s * 6, Y - 14], [e + s * 22, Y + 2], [e - s * 4, Y + 30]], [1, 3, 1], .45, '90,58,52'); }
  // hair, combed up under the hat; its edge is the ends of the strokes
  const line = (x: number) => { let d = Math.abs(x - X); if (d > 1024) d = 2048 - d; return d < 300 ? 352 - 26 * Math.cos(d / 300 * Math.PI) + 14 * Math.sin(x * .021) : d < 450 ? lerp(378, 640, sm(310, 420, d)) - 150 * sm(425, 452, d) : d < 620 ? lerp(490, 520, sm(452, 560, d)) + 190 * sm(560, 620, d) : 700 + 22 * Math.sin(x * .03); };
  g.fillStyle = '#1d1a1f'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 2048; x += 4) g.lineTo(x, line(x) + (hash(Math.floor(x / 9)) - .5) * 30); g.lineTo(2048, 0); g.fill();
  for (let i = 0; i < 900; i++) { const x = hash(i) * 2048, e = line(x), k = hash(i + 7), w = 1 + hash(i + 3) * 4; g.strokeStyle = k < .5 ? `rgba(122,126,138,${.06 + k * .34})` : 'rgba(26,23,28,.75)'; g.lineWidth = w; g.beginPath(); g.moveTo(x + (hash(i + 5) - .5) * 70, 100); g.quadraticCurveTo(x + 16, e * .6, x + (hash(i + 9) - .5) * 14, e + (k < .5 ? -20 : 34) * hash(i + 11)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return { t, line };
}
let HA: ReturnType<typeof headArt> | null = null;

export function sumi() {
  const body = new THREE.Scene(), air = new THREE.Scene(), root = new THREE.Group(); body.add(root);
  const TOP = .88, HEM = .0, Rr = curve([[0, .05], [.05, .092], [.13, .142], [.25, .16], [.37, .15], [.43, .152], [.6, .2], [.8, .262], [1, .335]]), DZ = .84, HR = .158, HY = 1.0;
  const S = { lz: 0, vz: 0, lx: 0, vx: 0, tilt: 0, vt: 0, aL: 0, vL: 0, aR: 0, vR: 0, hx: 0, vh: 0, sp: 0, ph: 0, sit: 0, t: 0, roll: 0, turn: 0, yaw: 0, sf: 0, sg: 1, first: true, rz: 0, vr: 0, rx: 0, vrx: 0, soak: .62 };
  const v = new THREE.Vector3(), pw = new THREE.Vector3();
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
    float e=smoothstep(.62,1.,t); float w=fb(vec2(a*3.2,t*3.-uT*.22)+20.); al=1.-smoothstep(.34,1.02,e*(.86+uGo*.12)+(w-.5)*1.5*e+(hair-.5)*.34*e); al*=1.-smoothstep(.84,.99,t+(hair-.5)*.10+(w-.5)*.16); ln=1.-smoothstep(.5,.72,t); float D=ns(vec2(abs(a)*6.,t*1.3+3.))*.7+ns(vec2(abs(a)*30.,t*2.))*.3; al*=smoothstep(-.06,.10,D-uG*1.12*(.12+1.1*smoothstep(.1,.75,t))); ln*=1.-uG*.8;`);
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
      float fl=smoothstep(.80,.98,sin(dn*7.+s*9.+n1*3.)*.5+.5)*smoothstep(.25,.7,s)*.16; float d=.045+sh*.27+so*(.34+.4*n2)+fl; if(!gl_FrontFacing) d=.22+.22*n2+.12*s; d=mix(d,.02,smoothstep(.945,.955,s)*(gl_FrontFacing?.75:0.)); col=inkC(d); float D=ns(vec2(dn*5.+2.,s*1.6))*.7+ns(vec2(dn*26.,s*2.))*.3; al*=smoothstep(-.06,.10,D-uG*1.15*(.1+.95*smoothstep(.1,.8,s))); ln*=1.-uG*.8;`);
    const mesh = sheet(36, 22, (u, s) => pt(u, s), cloth, (u, s) => [u, s, (1 - Math.cos(u * TAU)) * .5], true); if (sd < 0) { const ix = mesh.geometry.index!; const a = ix.array as any; for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = a[i + 1]; a[i + 1] = k; } }
  }
  // ---- feet, head, hat
  const shoe = paint(7, `col=inkC(.86+.14*ns(vL.xz*40.));`), feet = [-1, 1].map(() => { const g = new THREE.SphereGeometry(.05, 16, 12); g.setAttribute('at', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); const f = new THREE.Mesh(g, shoe); f.scale.set(.8, .6, 1.5); f.renderOrder = -1; root.add(f); return f; });
  const head = new THREE.Group(); root.add(head); HA ??= headArt();
  const gs = (x: number, c: number, w: number) => Math.exp(-((x - c) / w) * ((x - c) / w));
  const face = (X: number, Y: number, Z: number, o: THREE.Vector3) => { const front = sm(-.1, .6, Z), mX = gs(X, 0, .34) * sm(.25, .8, Z), jaw = sm(-.18, -1, Y);
    let x = X * (1 - .21 * jaw - .05 * sm(.3, 1, Y) + .05 * gs(Y, -.3, .28)), y = Y * 1.03 - .05 * front * sm(-.5, -1, Y), z = Z * (.97 - (Z < 0 ? .24 * sm(-.2, -.9, Y) : .06 * jaw));
    z += mX * (.05 * gs(Y, .34, .24) - .055 * gs(Y, .0, .12) + .03 * gs(Y, -.44, .08) - .035 * gs(Y, -.56, .06) + .085 * gs(Y, -.74, .13)) + .085 * gs(Y, -.2, .085) * gs(X, 0, .12) * sm(.5, .9, Z); const ck = gs(Math.abs(X), .5, .24) * gs(Y, -.3, .2) * front; z += ck * .06; x += Math.sign(X) * ck * .035; return o.set(x, y, z).multiplyScalar(HR * 1.04); };
  { const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = [];
    for (let i = 0; i < p.count; i++) { const y = (1 - uv.getY(i)) * 1024, e = HA.line(uv.getX(i) * 2048), k = 1 + .045 * sm(18, -50, y - e); face(p.getX(i), p.getY(i), p.getZ(i), v).multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); at.push(uv.getX(i), uv.getY(i), 0); }
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals();
    head.add(new THREE.Mesh(g, paint(8, `vec3 c=texture(tH,vA.xy).rgb; float n=fb(vL.xy*22.+3.), m=fb(vL.yx*60.+1.), k=step(.45,c.g), rim=1.-abs(normalize(vN).z); vec3 w=mix(vec3(1.),vec3(.88,.80,.76),smoothstep(.34,.72,rim+(n-.5)*.5)); w*=mix(vec3(1.),vec3(.84,.85,.89),smoothstep(.02,.075,vL.y+(n-.5)*.05)); w*=.975+.05*m; col=c*mix(vec3(1.),w,k); ln=1.;`, { tH: { value: HA.t } }))); }
  // loose hair, a few single strokes in front of the ears and at the nape
  for (const s of [-1, 1]) for (const [x, z, l, w, c] of [[.99, .30, .62, .013, .1], [1.0, .17, .78, .01, -.06], [.97, .06, .5, .008, -.16], [.5, -.84, .34, .01, .08], [.2, -.93, .4, .009, -.05]]) sheet(14, 1, (k, e) => { const q = k * k, wd = w * Math.pow(Math.sin(Math.PI * Math.min(1, .18 + k * .82)), .8); o.set(s * (x * HR * (1.07 - .12 * q) + Math.sin(k * 3) * .006), HR * (.34 - l * 1.5 * k), z * HR * 1.03 + c * HR * Math.sin(k * 2.4) + (e - .5) * wd * (Math.abs(z) < .5 ? 1 : 0)); if (Math.abs(z) > .5) o.x += (e - .5) * wd; o.z += S.rz * .34 * q - (S.vh * .004) * q; o.x += S.rx * .25 * q; return o.applyQuaternion(head.quaternion).add(head.position); }, dark, (k, e) => [k, e, 0]);
  const hat = new THREE.Group(); head.add(hat); hat.position.y = HR * .56; hat.rotation.x = -.06;
  { const lath = (pts: number[][], seg: number) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = []; for (let i = 0; i < uv.count; i++) at.push(uv.getX(i), uv.getY(i), 0); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); return g; };
    const cr = curve([[0, .122], [.1, .117], [.5, .105], [.85, .1], [.95, .094], [1, .0]]), cp: number[][] = []; for (let i = 0; i <= 40; i++) { const k = i / 40; cp.push([Math.max(.0004, cr(k)), .19 * Math.min(1, k * 1.05) - (k > .95 ? (k - .95) * .12 : 0)]); }
    hat.add(new THREE.Mesh(lath(cp, 56), paint(9, `float n=fb(vec2(vA.x*16.,vA.y*2.)), h=ns(vec2(vA.x*150.,vA.y*2.)); col=inkC(.97-.27*smoothstep(.62,.9,lit()+(n-.5)*.3)-.08*h);`)));
    const br: number[][] = []; for (let i = 0; i <= 24; i++) { const k = i / 24; br.push([lerp(.345, .112, k), -.03 * Math.pow(1 - k, 2) + .012 * Math.sin(k * Math.PI)]); }
    hat.add(new THREE.Mesh(lath(br, 84), paint(9, `float n=fb(vec2(sin(vA.x*6.283)*3.,cos(vA.x*6.283)*3.)+vA.y), h=ns(vec2(vA.y*46.,vA.x*3.)); col=inkC(.93-.30*(1.-vA.y)*(.45+.55*n)-.1*h+(gl_FrontFacing?0.:-.04)); col=mix(col,inkC(.95),smoothstep(.05,.02,vA.y)); ln=.5;`))); }
  for (const s of [-1, 1]) sheet(18, 1, (k, e) => { const a = lerp(.05, 2.95, k) , R = HR * 1.035; /* from the brim, down the cheek, tied under the chin */ const c = Math.cos(a * .5 + .12), y = HR * (.5 - 1.52 * Math.sin(a * .5)), x = s * Math.max(.004, R * Math.sqrt(Math.max(0, 1 - Math.pow(y / (HR * 1.06), 2))) * (.985 - .1 * k)) , z = HR * (.14 + .34 * k) * (k > .8 ? 1 : 1); o.set(x + (e - .5) * .002, y + (e - .5) * .004 * c, z + (e - .5) * .009); return o.applyQuaternion(head.quaternion).add(head.position); }, dark, (k, e) => [k, e, 0]);

  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.05, 1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'out vec2 vU; out vec2 vW; out float vZ; void main(){ vU=uv-.5; vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; vec4 c=viewMatrix*w; vZ=-c.z; gl_Position=projectionMatrix*c; }', fragmentShader: `out vec4 oA; in vec2 vU,vW; in float vZ; uniform sampler2D tDep; uniform vec2 uRes,uNF; uniform float uT,uGo; ${NOISE} void main(){ float dd=texture(tDep,gl_FragCoord.xy/uRes).r; dd=uNF.x*uNF.y/(uNF.y-dd*(uNF.y-uNF.x)); float so=smoothstep(.9,.25,abs(dd-vZ)); float n=fb(vW*3.2), m=fb(vW*9.+4.), r=length(vU)*2.+(n-.5)*.75; float a=smoothstep(1.,.1,r)*(.34+.4*m)+smoothstep(.08,.0,abs(r-.74))*.10; a*=(1.-uGo*.35); oA=vec4(.15,.16,.185,a*so*.62*smoothstep(1.,.6,length(vU)*2.)); }` })); pool.rotation.x = -Math.PI / 2; pool.renderOrder = -1; air.add(pool);

  // ---- a handful of big brush strokes: what the body turns into when it moves. Light ones carry the shoulders, dark ones
  // are laid again with each stride, and all of them run out long behind before they come back.
  type St = { k: number; a: number; t0: number; tone: number; hw: number; seed: number; len: number };
  const ST: St[] = [], NL = 26; let sd0 = 3; const sh = () => hash(++sd0 * 1.917);
  for (let i = 0; i < 9; i++) ST.push({ k: 0, a: -Math.PI + (i + .5) / 9 * TAU, t0: .02 + sh() * .05, tone: .05 + sh() * .13, hw: .082 + sh() * .014, seed: sh() * 50, len: .55 + sh() * .25 });
  for (let i = 0; i < 4; i++) ST.push({ k: 1, a: -Math.PI + (i + .2 + sh() * .3) / 4 * TAU, t0: .12 + sh() * .12, tone: .34 + sh() * .12, hw: .04 + sh() * .022, seed: sh() * 50, len: .75 + sh() * .3 });
  for (let i = 0; i < 8; i++) ST.push({ k: 2, a: -Math.PI + (i + .5 + (sh() - .5) * .5) / 8 * TAU, t0: .36 + sh() * .16, tone: .68 + sh() * .3, hw: .062 + sh() * .04, seed: sh() * 50, len: .8 + sh() * .45 });
  for (const sd of [-1, 1]) { ST.push({ k: 3, a: sd, t0: 0, tone: .1, hw: .078, seed: sh() * 50, len: .5 }, { k: 4, a: sd, t0: .3, tone: .42, hw: .046, seed: sh() * 50, len: .8 }); }
  for (let i = 0; i < 2; i++) ST.push({ k: 5, a: i ? 1.5 : -1.35, t0: .375, tone: 2, hw: .017 - i * .004, seed: 7.3 + i * 11, len: .95 - i * .2 });
  const SN = ST.length, SV = SN * (NL + 1) * 2, sg = new THREE.BufferGeometry(), sp = new THREE.BufferAttribute(new Float32Array(SV * 3), 3), stn = new THREE.BufferAttribute(new Float32Array(SV * 3), 3), sk = new THREE.BufferAttribute(new Float32Array(SV * 4), 4), ssw = new Float32Array(SV * 4), sid = new Uint16Array(SN * NL * 6), mid = ST.map(() => new THREE.Vector3());
  ST.forEach((q, i) => { for (let j = 0; j <= NL; j++) for (let e = 0; e < 2; e++) ssw.set([j / NL, e * 2 - 1, q.hw, q.seed], (i * (NL + 1) * 2 + j * 2 + e) * 4); });
  sg.setAttribute('position', sp); sg.setAttribute('tn', stn); sg.setAttribute('k', sk); sg.setAttribute('q', new THREE.BufferAttribute(ssw, 4)); sg.setIndex(new THREE.BufferAttribute(sid, 1));
  const strokes = new THREE.Mesh(sg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `in vec3 tn; in vec4 k, q; out vec4 vK, vQ; out float vZ; void main(){ vK=k; vQ=q; vec4 c=modelViewMatrix*vec4(position,1.); vec2 d=(modelViewMatrix*vec4(tn,0.)).xy; d=normalize(d+vec2(0.,-1e-3)); float s=q.x; float pr=smoothstep(-.02,.10,s)*(1.-.5*s*s)*(.9+.16*sin(s*9.+q.w)); c.xy+=vec2(-d.y,d.x)*q.y*q.z*pr; vZ=-c.z; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; in vec4 vK, vQ; in float vZ; uniform sampler2D tDep; uniform vec2 uRes, uNF; uniform float uT, uG, uSf; ${NOISE}
      void main(){ float dd=texture(tDep,gl_FragCoord.xy/uRes).r; dd=uNF.x*uNF.y/(uNF.y-dd*(uNF.y-uNF.x)); if(dd<vZ-.35) discard; float s=vQ.x, w=vQ.y, sd=vQ.w;
        float b=ns(vec2(w*7.+sd,s*1.3+sd))*.5+ns(vec2(w*19.+sd*2.,s*2.1))*.32+ns(vec2(w*44.+sd*3.,s*4.))*.18, wash=fb(vec2(w*1.1+sd,s*3.2));
        float rag=(ns(vec2(w*16.+sd,sd))-.5)*.22; float al=smoothstep(vK.y-.05,vK.y+.05,s+rag)*(1.-smoothstep(vK.z-.07,vK.z+.04,s+rag+(.52-b)*.5));
        al*=1.-smoothstep(.72,1.,abs(w)+(ns(vec2(s*13.,sd+sign(w)*4.))-.5)*mix(.20,.42,uSf)); float red=step(1.5,vK.x); float dry=max(smoothstep(.22,1.02,s)*.86,smoothstep(.30,-.02,s-vK.y)*1.05*step(.25,vK.x)*(1.-red)); dry*=(1.-red*.55)*mix(.74,1.,uSf); al*=smoothstep(dry-.16,dry+.10,b+.10);
        al*=vK.w; if(al<.02) discard; float d=min(vK.x,1.)*(.70+.55*wash)+(b-.5)*.34*vK.x+.10*smoothstep(.55,.9,abs(w))*vK.x+.10*smoothstep(.16,.0,s-vK.y)*vK.x; d*=1.-.22*s; vec3 cc=mix(inkC(d),mix(vec3(.82,.25,.18),vec3(.55,.11,.10),clamp(wash*1.3-.25+.3*abs(w),0.,1.)),red); oA=vec4(cc*al,al); oB=vec4(vZ,.15,0.,1.)*al; }` }));
  strokes.frustumCulled = false; strokes.renderOrder = 5; root.add(strokes); const c0 = new THREE.Vector3(), c1 = new THREE.Vector3();
  const center = (q: St, s: number, out: THREE.Vector3) => {
    const run = Math.min(1.5, S.sp), tail = sm(.42, 1, s), wv = Math.sin(S.t * 6.5 - s * 5 + q.seed) * tail; let L = q.len * (.16 + .58 * run) * Math.pow(tail, 1.35);
    if (q.k === 5) { const t = sm(0, .3, s); out.copy(P(lerp(.2, q.a * 1.35, t), .375, .03)); const d = sm(.25, 1, s); out.y -= d * .12 * (1.4 - run * .5); L = q.len * (.3 + .6 * run) * Math.pow(d, 1.1); out.y += Math.sin(S.t * 7 - s * 7 + q.seed) * .05 * d; }
    else if (q.k < 3) { const t = lerp(q.t0, 1, Math.min(1, s * 1.22)); out.copy(P(q.a, t, q.k === 0 ? -.022 : q.k === 2 ? .004 : .0)); out.z -= S.tilt * .05 * (1 - t); L *= .62 + .38 * sm(.6, -1, Math.cos(q.a)); out.x *= 1 - tail * .34; }
    else { const u = lerp(q.t0, 1, Math.min(1, s * 1.9)), A = q.a < 0 ? S.vL : S.vR; out.copy(armAt(q.a, u)); const dn = sm(.25, .9, s); out.x += q.a * (.012 + (q.k === 4 ? .016 : 0)); out.y += .01 - dn * (.2 + (q.k === 4 ? .05 : 0)); out.z += -dn * .05 - A * .014 * dn; L *= .75; }
    const sf = q.k === 5 ? Math.max(.45, S.sf) : .16 + .84 * S.sf, sw = (1 - S.sf) * run; out.z -= L * sf; out.y += L * .17 * S.sf + wv * .035 * run * S.sf; out.x += wv * (.03 + .035 * sw) + S.lx * tail * 1.6 + S.sg * sw * L * (q.k === 5 ? .62 : .52) * (.75 + .5 * hash(q.seed + 2)); if (q.k < 3) out.x += Math.sin(q.a) * tail * .07 * sw; out.y = Math.max(.02 + hash(q.seed) * .05, out.y); return out; };
  const order = ST.map((_, i) => i);
  const layStrokes = () => { const G = U.uG.value; strokes.visible = G > .015; if (!strokes.visible) return;
    ST.forEach((q, i) => { const h = hash(q.seed), on = sm(h * .45, h * .45 + .5, G), cy = q.k === 2 || q.k === 1 || q.k === 4 ? (S.ph / TAU * .8 + h * 3.1) % 1 : .5, s0 = sm(.78, 1, cy) * .8, s1 = on * (.12 + .93 * sm(-.05, .3, cy));
      for (let j = 0; j <= NL; j++) { const s = j / NL; center(q, s, c0); center(q, Math.min(1, s + .03), c1); if (s > .97) { center(q, .94, v); c1.copy(c0).multiplyScalar(2).sub(v); } const o = (i * (NL + 1) + j) * 2; if (j === 9) mid[i].copy(c0); for (let e = 0; e < 2; e++) { sp.setXYZ(o + e, c0.x, c0.y, c0.z); stn.setXYZ(o + e, c1.x - c0.x, c1.y - c0.y, c1.z - c0.z); sk.setXYZW(o + e, q.tone, s0, s1, Math.min(1, on * 1.6) * (q.k ? .94 : .97)); } } });
    sp.needsUpdate = stn.needsUpdate = sk.needsUpdate = true; };
  const sortStrokes = (cam: THREE.Camera) => { if (!strokes.visible) return; const z = mid.map(m => pw.copy(m).applyMatrix4(root.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z); order.sort((a, b) => z[a] - z[b]); let n = 0; for (const i of order) for (let j = 0; j < NL; j++) { const o = (i * (NL + 1) + j) * 2; sid[n++] = o; sid[n++] = o + 1; sid[n++] = o + 2; sid[n++] = o + 2; sid[n++] = o + 1; sid[n++] = o + 3; } sg.index!.needsUpdate = true; };

  // ---- laying the sheet down
  const rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, type: THREE.HalfFloatType } as any), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const comp = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, a: { value: rt.textures[0] }, b: { value: rt.textures[1] }, uO: { value: new THREE.Vector3() } }, vertexShader: 'out vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `out vec4 o; in vec2 vU; uniform sampler2D a,b; uniform vec2 uRes; uniform vec3 uO; uniform vec2 uDir; uniform float uT, uG, uSf; ${NOISE}
      void main(){ vec2 px=1./uRes, f=(gl_FragCoord.xy-uO.xy)/uO.z; if(abs(f.x)>2.2||f.y<-.7||f.y>1.9) discard; float S=uO.z;
        vec2 w=vec2(fb(f*9.+2.),fb(f*9.+31.))-.5, w2=vec2(ns(f*60.),ns(f*60.+8.))-.5; vec2 u=vU+(w*.016+w2*.0035)*S*px;
        vec4 A=texture(a,u), B=texture(b,u); float pr=.45+1.25*smoothstep(.3,.72,fb(f*5.+13.)), R=max(.7,S*.0048)*pr, e=0., far=0.; 
        for(int i=0;i<12;i++){ float g=float(i)*.5236; vec2 d=vec2(cos(g),sin(g))*R*px; vec4 C=texture(a,u+d), D=texture(b,u+d); float out1=clamp(A.a-C.a,0.,1.); float dp=(C.a>.5&&A.a>.5)?smoothstep(.02,.05,D.x/C.a-B.x/A.a)*step(.01,abs(D.y/C.a-B.y/A.a)):0.; e+=max(out1,dp*.75); }
        float ln=smoothstep(.12,.5,e/12.)*clamp(B.z/max(B.a,.01),0.,1.)*smoothstep(.18,.5,pr*.62); ln*=1.-uG*.55; if(uG*uSf>.01){ vec2 dn=uDir/max(length(uDir),1e-3); float q=dot(f,vec2(-dn.y,dn.x)), al2=dot(f,dn), st=ns(vec2(q*24.,al2*1.2+3.))*.6+ns(vec2(q*70.,al2*2.))*.4, L=uG*.20*uSf*pow(st,1.5), jt=h2(gl_FragCoord.xy*.37); for(int i=1;i<17;i++){ float k=(float(i)-jt)/16.; vec4 C=texture(a,u+uDir*px*L*k); float dk=C.a>.01?1.-smoothstep(.55,.8,dot(C.rgb/C.a,vec3(.333))):0.; A+=(1.-A.a)*C*(1.-k*.5)*smoothstep(.28,.5,st)*dk*.45; } } vec3 c=A.rgb/max(A.a,.001);
        vec3 bl=vec3(0.); float ba=0.; for(int i=0;i<8;i++){ float g=float(i)*.785; vec4 C=texture(a,u+vec2(cos(g),sin(g))*S*.012*px); bl+=C.rgb; ba+=C.a; } c=mix(c,bl/max(ba,.001),.3*min(1.,ba*.2));
        float gr=ns(f*150.)*.6+ns(f*310.)*.4, lu=dot(c,vec3(.333)); c*=1.+(gr-.5)*.16*smoothstep(.95,.5,lu); c=mix(c,vec3(.10,.10,.115),ln*.84); o=vec4(c*A.a,A.a); }` });
  const qs = new THREE.Scene(), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp); qm.frustumCulled = false; qs.add(qm);
  const spring = (x: number, xv: number, to: number, f: number, z: number, h: number) => { xv += ((to - x) * f * f - 2 * z * f * xv) * h; return [x + xv * h, xv]; }, pc = new THREE.Color();
  return {
    root, S, D: { hy: HY, head: HR }, mount(_: THREE.Object3D) {},
    move(at: THREE.Vector3, yaw: number, vel: number, phase: number, sit: number, dt: number, t: number, _c?: number) {
      if (S.first) { S.yaw = yaw; S.first = false; } const turn = Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) / Math.max(dt, .001); S.yaw = yaw; S.t = t; S.ph = phase; S.sit = sit; S.sp += (cl(vel / 2.1, 0, 1.7) * (1 - sit) - S.sp) * (1 - Math.exp(-dt * 6));
      const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n, sw = Math.sin(phase) * .8 * Math.min(1.1, S.sp);
      for (let i = 0; i < n; i++) { [S.lz, S.vz] = spring(S.lz, S.vz, -S.sp * .105, 6.5, .34, h); [S.lx, S.vx] = spring(S.lx, S.vx, cl(-turn * .035, -.14, .14) + Math.sin(phase) * .014 * S.sp, 6.5, .34, h); [S.rz, S.vr] = spring(S.rz, S.vr, -S.sp * .22, 5.2, .26, h); [S.rx, S.vrx] = spring(S.rx, S.vrx, cl(-turn * .05, -.2, .2), 5.2, .26, h); [S.tilt, S.vt] = spring(S.tilt, S.vt, Math.min(S.sp, 1.15) * .42, 6, .5, h); [S.aL, S.vL] = spring(S.aL, S.vL, sw, 9, .45, h); [S.aR, S.vR] = spring(S.aR, S.vR, -sw, 9, .45, h); [S.hx, S.vh] = spring(S.hx, S.vh, S.tilt * .12 - S.vt * .03, 8, .4, h); }
      S.roll = Math.sin(phase) * S.sp; S.turn = lerp(S.turn, cl(turn * .1, -.35, .35), 1 - Math.exp(-dt * 5)); S.soak = lerp(S.soak, .64 - Math.min(1.3, S.sp) * .12, 1 - Math.exp(-dt * 1.5)); U.uSoak.value = S.soak; U.uGo.value = Math.min(1, S.sp); U.uT.value = t; { const g = (1 - Math.exp(-vel / 1.0)) * (1 - sit); U.uG.value += (g - U.uG.value) * (1 - Math.exp(-dt * (g > U.uG.value ? 5.5 : 3.6))); if (U.uG.value < .01 && g < .01) U.uG.value = 0; }
      const bob = Math.abs(Math.cos(phase)) * .026 * S.sp; root.position.copy(at); root.position.y += bob; root.rotation.set(0, yaw, S.roll * .018);
      for (const s of skins) { const p = s.g.attributes.position as THREE.BufferAttribute, W = s.NA + 1; for (let i = 0; i < s.n; i++) { const w = s.f((i % W) / s.NA, Math.floor(i / W) / s.NT); p.setXYZ(i, w.x, w.y, w.z); } p.needsUpdate = true; s.g.computeVertexNormals(); if (s.wrap) { const N = s.g.attributes.normal as THREE.BufferAttribute; for (let j = 0; j <= s.NT; j++) { const a = j * W, b = a + s.NA; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } }
      head.position.set(S.roll * .02, HY - sit * TOP * .35 + Math.sin(t * 1.6) * .004, S.tilt * .16); head.rotation.set(S.hx + sit * .05, S.turn + Math.sin(t * .45) * .06 * (1 - Math.min(1, S.sp)), -S.roll * .03 + S.lx * .4);
      layStrokes(); feet.forEach((f, i) => { const k = i ? 1 : -1, c = Math.sin(phase) * k; f.visible = sit < .5; f.position.set(k * .075, .028 - bob + Math.max(0, Math.cos(phase) * k) * .045 * S.sp, c * .15 * Math.min(1.1, S.sp) + .05); f.rotation.x = -c * .35 * S.sp; });
      pool.position.copy(at); pool.position.y += .035;
    },
    overlay(dep: THREE.Texture, w: number, h: number, cam: THREE.PerspectiveCamera, r: THREE.WebGLRenderer) {
      U.tDep.value = dep; U.uRes.value.set(w, h); U.uNF.value.set(cam.near, cam.far); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      pw.copy(root.position).project(cam); const x = (pw.x * .5 + .5) * w, y = (pw.y * .5 + .5) * h; pw.copy(root.position); pw.y += 1; pw.project(cam); comp.uniforms.uO.value.set(x, y, Math.max(8, (pw.y * .5 + .5) * h - y));
      sortStrokes(cam); pw.copy(root.position); pw.y += .6; const y6 = pw.y; pw.project(cam); const ax = pw.x, ay = pw.y; pw.set(root.position.x + Math.sin(S.yaw) * .1, y6, root.position.z + Math.cos(S.yaw) * .1).project(cam); U.uDir.value.set((pw.x - ax) * 5 * w, (pw.y - ay) * 5 * h); { const q = Math.sin(S.yaw - Math.atan2(cam.position.x - root.position.x, cam.position.z - root.position.z)); S.sf = sm(.12, .8, Math.abs(q)); U.uSf.value = S.sf; if (Math.abs(q) > .1) S.sg = lerp(S.sg, q > 0 ? 1 : -1, .08); } const ac = r.autoClear, ca = r.getClearAlpha(); r.getClearColor(pc); r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; r.render(body, cam); r.setRenderTarget(null); r.setClearColor(pc, ca); r.autoClear = false; r.render(air, cam); r.render(qs, cam2); r.autoClear = ac;
    },
  };
}
