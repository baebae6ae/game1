// Everyone on the highland: a traveller painted in ink. A robe of real cloth, left as bare paper at the shoulders and
// soaked with ink from the hem up, a 갓 pulled low over the eyes, a little beard. The body keeps its shape and colour; the
// brush line is a layer of its own, laid a little off them and drawn again and again, so the figure is alive the way a
// drawing is, without ever wobbling.
// Each figure is drawn on a small sheet of its own and laid on the finished picture (see `drawFigures`, called by the
// ink pass), so its tones are its own; what stands in front of it in the scene still hides it, by the scene's depth.
import * as THREE from 'three';
import { TAU, lerp, clamp as cl, smooth as sm, damp } from './util';
import { COSTUMES, dress } from './costume';
import faceNone from './img/face-none.webp';
import faceShort from './img/face-short.webp';
import faceLong from './img/face-long.webp';

/** the same normals three.js would work out, on the bare numbers: this runs for every sheet of cloth in every frame */
function normals(g: THREE.BufferGeometry) {
  const p = g.attributes.position.array as Float32Array, ix = g.index!.array; let at = g.attributes.normal as THREE.BufferAttribute | undefined; if (!at) g.setAttribute('normal', at = new THREE.BufferAttribute(new Float32Array(p.length), 3)); const n = at.array as Float32Array; n.fill(0);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  at.needsUpdate = true;
}
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const curve = (pts: number[][]) => (t: number) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], k = cl((t - p1[0]) / (p2[0] - p1[0]), 0, 1), d = p2[0] - p1[0], m1 = (p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1) * d, m2 = (p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1) * d, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * p1[1] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2[1] + (k3 - k2) * m2; };
const NOISE = `
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
  float fb(vec2 p){ return ns(p)*.5+ns(p*2.03+7.1)*.27+ns(p*4.1+3.7)*.15+ns(p*8.3+1.3)*.08; }
  vec3 inkC(float d){ d=clamp(d,0.,1.); vec3 a=vec3(.972,.958,.925), b=vec3(.775,.795,.795), c=vec3(.44,.465,.485), e=vec3(.085,.085,.10); return d<.28 ? mix(a,b,d/.28) : d<.62 ? mix(b,c,(d-.28)/.34) : mix(c,e,(d-.62)/.38); }`;
const VERT = `attribute vec3 at; varying vec3 vA, vN, vL; varying float vZ; void main(){ vA=at; vL=position; vN=normalize(normalMatrix*normal); vec4 c=modelViewMatrix*vec4(position,1.); vZ=-c.z; gl_Position=projectionMatrix*c; }`;
const U = { tDep: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(.1, 2000) }, uT: { value: 0 }, uSoak: { value: .6 }, uGo: { value: 0 }, uPool: { value: 1 }, uNight: { value: 0 }, uSeed: { value: 0 }, uSeed2: { value: 0 }, uMix: { value: 0 }, uHy: { value: .84 } };
const HEAD = `varying vec3 vA, vN, vL; varying float vZ; uniform sampler2D tDep; uniform vec2 uRes, uNF, uOff; uniform float uT, uSoak, uGo; layout(location=1) out vec4 oB; ${NOISE}
  void hide(){ float d=texture2D(tDep,(gl_FragCoord.xy+uOff)/uRes).r; d=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); if(d<vZ-.35) discard; }
  float lit(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); return dot(n,normalize(vec3(-.5,.72,.48)))*.5+.5; }`;
const LAID = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
/** a material of ink: `body` sets col (and al, how much of it there is, and ln, how much outline it gets); part tells
 *  neighbours apart, so a line is drawn where one passes in front of another (.8 and up: the head, whose line holds still) */
const ink = (part: number, body: string, uniforms: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, ...uniforms }, vertexShader: VERT, fragmentShader: `layout(location=0) out vec4 oA; ${HEAD} ${uniforms.tH ? 'uniform sampler2D tH;' : ''} ${uniforms.uTint ? 'uniform vec3 uTint;' : ''} void main(){ hide(); vec3 col=vec3(1.); float al=1., ln=1.; ${body} if(al<.02) discard; oA=vec4(col*al,al); oB=vec4(vZ, ${(part / 10).toFixed(2)}, ln, 1.)*al; }`, transparent: true, depthWrite: true, ...LAID, ...o });
/** a colour as it is seen (the sheet is laid on the finished picture, after any conversion) */
const seen = (c: number) => new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
/** a thing painted in one colour: a wash with its shade side laid in once */
export const wash = (c: number, part = 5.5) => ink(part, `vec3 q=vL*9.; float n=fb(q.xy+q.z*.7+3.), L=lit(); col=uTint*(1.05-.34*smoothstep(.56,.26,L+(n-.5)*.3)); col*=.90+.2*n; col=mix(col,vec3(1.),.10*smoothstep(.62,.9,L)); ln=.8;`, { uTint: { value: seen(c) } });

const faces = new Map<string, THREE.Texture>();
/** a face picture; bare skin until it has arrived (a dark blank would look like a hole under the hat) */
function faceArt(url: string) {
  let t = faces.get(url); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d')!; g.fillStyle = '#f6e8d6'; g.fillRect(0, 0, 2, 2); t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; faces.set(url, t);
  const im = new Image(), to = t; im.onload = () => { to.dispose(); (to as THREE.Texture).image = im; to.needsUpdate = true; }; im.src = url; return t;
}
/** where the hair ends on the face pictures (x, y as on a 2048 x 1024 sheet; the face looks out at x = 512) */
const hairline = (x: number) => { let d = Math.abs(x - 512); if (d > 1024) d = 2048 - d; return d < 300 ? 388 - 10 * Math.cos(d / 300 * Math.PI) : d < 440 ? 398 + 92 * sm(300, 430, d) : d < 560 ? 490 - 40 * sm(440, 520, d) : 450 + 150 * sm(560, 760, d); };

/** robe, sash: colours (sash -1: the plain red one); ty: a 쉼 유형's clothes, or -1; shade: only here as a painting */
export type InkLook = { robe?: number; sash?: number; ty?: number; shade?: boolean };
/** where a hand is (right, up, forward of the feet, standing), or null to let the arm hang */
export type Hand = [number, number, number] | null;
export type InkPose = { pos: THREE.Vector3; yaw: number; vel: number; phase: number; sit: number; nap: number; bow: number; free: boolean; busy: boolean; headX: number; headY: number; left: Hand; right: Hand; afloat: boolean };
const RED = 0xcc4533;

/** fine: drawn with more care; me: worked out for every drawing, whatever else is going on */
export function inkFigure(look: InkLook, fine: boolean, me = false) {
  const suit = look.ty !== undefined && look.ty >= 0 ? COSTUMES[look.ty] : null, beard = suit ? suit.beard : 'short';
  const pale = seen(suit ? suit.robe : look.robe ?? 0xffffff), tint = suit ? pale : pale.lerp(new THREE.Vector3(1, 1, 1), .55), sash = suit ? suit.sash : look.sash ?? RED;
  const anchor = new THREE.Group(), body = new THREE.Scene(), air = new THREE.Scene(), root = new THREE.Group(); body.add(root); root.rotation.order = 'YXZ';
  const TOP = .88, HEM = .0, Rr = curve([[0, .05], [.05, .092], [.13, .142], [.25, .16], [.37, .15], [.43, .152], [.6, .2], [.8, .262], [1, .335]]), DZ = .84, HR = .158, HY = 1.0;
  // what moves, each on a spring of its own so the cloth comes along late: hem (lz, lx), ribbons (rz, rx), lean, arms, head
  const S = { lz: 0, vz: 0, lx: 0, vx: 0, tilt: 0, vt: 0, aL: 0, vL: 0, aR: 0, vR: 0, hx: 0, vh: 0, sp: 0, ph: 0, sit: 0, t: 0, roll: 0, turn: 0, yaw: 0, first: true, rz: 0, vr: 0, rx: 0, vrx: 0, soak: .62, bow: 0, nap: 0, headX: 0, kL: 0, kR: 0, hL: new THREE.Vector3(.2, .55, .1), hR: new THREE.Vector3(.2, .55, .1) };
  const v = new THREE.Vector3(), low = () => S.sit * TOP * .35;
  /** bent at the waist, for a bow */
  const bend = (p: THREE.Vector3) => { if (S.bow < .002) return p; const y0 = .5 - low(), a = S.bow * sm(.40, .68, p.y + low()), c = Math.cos(a), s = Math.sin(a), dy = p.y - y0, z = p.z; p.y = y0 + dy * c - z * s; p.z = z * c + dy * s; return p; };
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
  type Skin = { g: THREE.BufferGeometry; n: number; NA: number; NT: number; wrap: boolean; head: boolean; f: (u: number, w: number) => THREE.Vector3 }; const skins: Skin[] = [];
  /** a sheet of cloth (or a lock of hair), worked out again for every drawing */
  const sheet = (NA: number, NT: number, f: Skin['f'], m: THREE.Material, at: (u: number, w: number) => number[], wrap = false, onHead = false) => {
    const n = (NA + 1) * (NT + 1), g = new THREE.BufferGeometry(), id: number[] = [], A: number[] = []; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NA; i++) { A.push(...at(i / NA, j / NT)); if (i < NA && j < NT) { const p = j * (NA + 1) + i; id.push(p, p + NA + 1, p + 1, p + 1, p + NA + 1, p + NA + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(id); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; root.add(o); skins.push({ g, n, NA, NT, wrap, head: onHead, f }); return o; };
  // ---- the robe
  const robe = ink(1, `
    float a=vA.x, t=vA.y, f=vA.z, L=lit(); vec2 q=vec2(sin(a)*2.1,cos(a)*2.1); float n1=fb(q*1.1+vec2(t*2.6,-t*1.3)+3.), n2=fb(q*3.1+vec2(t*5.,t*3.)+11.), hair=ns(vec2(a*34.,t*2.2))*.6+ns(vec2(a*77.,t*4.))*.4;
    float sh=smoothstep(.50,.40,L+(n1-.5)*.42)*.62+exp(-pow((L+(n1-.5)*.42-.455)/.022,2.))*.16, te=t+(n1-.5)*.42+(n2-.5)*.13, so=smoothstep(uSoak-.3,uSoak+.26,te), rim=exp(-pow((te-uSoak+.2)/.05,2.));
    float fl=smoothstep(.45,.92,-f)*smoothstep(.36,.6,t)*(.45+.9*fb(vec2(a*2.,t*4.)));
    float d=.045+sh*.27+rim*.07+so*(.50+.42*n2+.2*(hair-.5))+fl*.26+(gl_FrontFacing?0.:.45);
    col=inkC(d); col*=mix(vec3(1.),uTint,smoothstep(.15,.75,dot(col,vec3(.333))));
    float e=smoothstep(.62,1.,t); float w=fb(vec2(a*3.2,t*3.-uT*.22)+20.); al=1.-smoothstep(.34,1.02,e*(.86+uGo*.12)+(w-.5)*1.5*e+(hair-.5)*.34*e); al*=1.-smoothstep(.84,.99,t+(hair-.5)*.10+(w-.5)*.16); float cr=ns(vec2(a*3.+7.,t*5.)), fo=smoothstep(.70,.93,-f+(cr-.5)*.28)*smoothstep(.385,.42,t)*(1.-smoothstep(.62,.98,t))*smoothstep(.22,.5,ns(vec2(a*21.,t*3.3))+.18); float br=smoothstep(.24,.06,abs(fract(a*2.55+.3+t*.5)-.5)*(1.+t*2.))*smoothstep(.06,.14,t)*(1.-smoothstep(.2,.33,t))*smoothstep(.50,.62,ns(vec2(a*2.3+4.,2.)))*smoothstep(.35,.6,ns(vec2(a*30.,t*6.))+.1); col=mix(col,vec3(.13,.13,.15),clamp(fo*.78+br*.5,0.,.85)); ln=1.-smoothstep(.5,.72,t);`, { uTint: { value: tint } });
  const rb = sheet(fine ? 72 : 48, fine ? 32 : 22, (u, t) => P(u * TAU - Math.PI, t), robe, (u, t) => { const a = u * TAU - Math.PI; return [a, t, fold(a, t)]; }, true); rb.renderOrder = 0; robe.side = THREE.FrontSide;
  const im = new THREE.Mesh(rb.geometry, ink(1, `float a=vA.x,t=vA.y; float n=fb(vec2(sin(a)*3.,t*4.)); float e=smoothstep(.55,.98,t); al=(1.-smoothstep(.25,.95,e*.95+(n-.5)*.9*e))*(1.-smoothstep(.8,.97,t)); col=inkC(.60+.3*n); ln=0.;`, {}, { side: THREE.BackSide, depthWrite: false })); im.frustumCulled = false; im.renderOrder = -2; root.add(im);
  // ---- collar, cord
  const band = (pa: number[][], w: number, m: THREE.Material, off: number, n = 20, free?: (s: number) => [number, number, number]) => { const k = pa.length - 1, fa = curve(pa.map((p, i) => [i / k, p[0]])), ft = curve(pa.map((p, i) => [i / k, p[1]])); sheet(n, 2, (s, e) => { const a = fa(s), t = ft(s), da = (fa(Math.min(1, s + .03)) - fa(Math.max(0, s - .03))) * .33, dt = ft(Math.min(1, s + .03)) - ft(Math.max(0, s - .03)), L = Math.hypot(da, dt) || 1, h = (e - .5) * w, p = P(a - dt / L * h * 3, t + da / L * h, off + (e === .5 ? .004 : 0)); if (free) { const q = free(s); p.x += q[0]; p.y += q[1]; p.z += q[2]; } return p; }, m, (s, e) => [s, e, 0]); };
  const white = ink(2, `float n=fb(vec2(vA.x*9.,vA.y*3.)); col=inkC(.0+.10*smoothstep(.6,.2,lit())+.06*n);`), dark = ink(3, `float n=fb(vec2(vA.x*14.,vA.y*2.)); col=inkC(.74+.24*n);`);
  const belt = ink(4, `float n=fb(vec2(vA.x*12.,vA.y*2.)), h=ns(vec2(vA.y*9.,vA.x*5.)); col=uTint*mix(vec3(1.),vec3(.72,.55,.58),clamp(smoothstep(.62,.25,lit())*.7+n*.5-.1,0.,1.)); al=1.-smoothstep(.5,.52,smoothstep(.8,1.,vA.x)*vA.z*(.4+h)); ln=.35;`, { uTint: { value: seen(sash) } });
  band([[3.1, .0], [1.55, .02], [.62, .085], [-.05, .2], [-.42, .33]], .05, dark, .008, 30); band([[3.1, -.01], [1.55, .006], [.62, .066], [.0, .172], [-.24, .25]], .024, white, .014, 30);
  band([[-3.1, .0], [-1.55, .02], [-.62, .085], [-.04, .19]], .05, dark, .005, 26); band([[-3.1, -.01], [-1.55, .006], [-.62, .066], [-.06, .165]], .024, white, .011, 26);
  const BT = .36; band([[-Math.PI, BT], [-1.5, BT + .004], [0, BT + .014], [1.5, BT + .004], [Math.PI, BT]], .026, belt, .009, 60);
  for (const [a0, l, w, z] of [[.13, .36, .02, 0], [.27, .29, .018, 1]]) sheet(22, 2, (s, e) => { const p = P(.2, BT + .01, .014), lag = s * s; p.x += (a0 - .2) * .16 * s + (e - .5) * w * (.7 + s * .6) + S.rx * lag + Math.sin(S.t * 2.4 + z * 2 + s * 2) * .008 * lag; p.y -= s * l * (1 - S.sit * .45) - Math.abs(S.rz) * lag * .5; p.z += S.rz * lag * 1.25 + .05 * s + S.sit * .1 * s; return p; }, belt, (s, e) => [s, e, 1]);
  // ---- sleeves: two long panels of cloth hung from the arm, a hand's breadth longer than the hand
  const q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), o = new THREE.Vector3();
  const armAt = (sd: number, s: number) => {
    const A = sd < 0 ? S.aL : S.aR, K = sd < 0 ? S.kL : S.kR, H = sd < 0 ? S.hL : S.hR, h = -low(); q0.set(sd * .07, .785 + h, S.tilt * .13); q1.set(sd * .225, .69 + h, -.02 + A * .03 + S.tilt * .1); q2.set(sd * (.205 - S.sit * .12), .535 + h + Math.abs(A) * .03, .07 + A * .17 + S.sit * .13 + S.tilt * .06);
    if (K > .002) { q2.lerp(v.set(H.x, H.y + h, H.z), K); q1.lerp(v.set(sd * .25, Math.min(.72, .40 + H.y * .42) + h, H.z * .28), K); }
    return o.copy(q0).multiplyScalar((1 - s) * (1 - s)).addScaledVector(q1, 2 * s * (1 - s)).addScaledVector(q2, s * s); };
  for (const sd of [-1, 1]) {
    const pt = (u: number, s: number, k = 1) => { const a = u * TAU, c = armAt(sd, s), deep = .055 + .2 * (1 - S.sit * .6) * Math.pow(sm(.05, 1.02, s), 1.25), th = .058 * sm(-.05, .25, s) * (1 - .35 * s), up = Math.cos(a), lat = Math.sin(a), dn = (1 - up) * .5, V = sd < 0 ? S.vL : S.vR, ripple = Math.sin(s * 9 + dn * 5 + sd) * .006 * s;
      const nx = sd * (lat * th * k * (1 - dn * .3) + ripple), swing = (-V * .011 + S.lz * .95) * dn * dn * s; return o.copy(c).add(v.set(nx + sd * dn * .018 * s + S.lx * dn * s * 1.1, .045 * (1 - s * .3) - dn * deep * 2 * (k < 1 ? .96 : 1) * (.5 + .5 * s) * .86 + Math.abs(swing) * .25, -dn * deep * .42 + swing)); };
    const cloth = ink(sd < 0 ? 5 : 6, `
      float u=vA.x, s=vA.y, dn=vA.z, L=lit(); vec2 q=vec2(s*2.4,dn*3.)+${sd < 0 ? '5.' : '19.'}; float n1=fb(q*1.3), n2=fb(q*4.), sh=smoothstep(.68,.24,L+(n1-.5)*.3), te=dn*.62+s*.3+(n1-.5)*.4, so=smoothstep(.56,1.02,te+uGo*.04);
      float fl=smoothstep(.80,.98,sin(dn*7.+s*9.+n1*3.)*.5+.5)*smoothstep(.25,.7,s)*.16; float d=.045+sh*.27+so*(.34+.4*n2)+fl; if(!gl_FrontFacing) d=.22+.22*n2+.12*s; d=mix(d,.02,smoothstep(.945,.955,s)*(gl_FrontFacing?.75:0.)); col=inkC(d); col*=mix(vec3(1.),uTint,smoothstep(.15,.75,dot(col,vec3(.333))));`, { uTint: { value: tint } });
    const m = sheet(fine ? 28 : 20, fine ? 18 : 13, (u, s) => pt(u, s), cloth, (u, s) => [u, s, (1 - Math.cos(u * TAU)) * .5], true); if (sd < 0) { const a = m.geometry.index!.array; for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = a[i + 1]; a[i + 1] = k; } }
  }
  // ---- feet
  const shoe = ink(7, `col=inkC(.86+.14*ns(vL.xz*40.));`), feet = [-1, 1].map(() => { const f = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10), shoe); f.scale.set(.8, .6, 1.5); f.renderOrder = -1; root.add(f); return f; });
  const kind = suit?.hat ?? 'gat', brimmed = kind === 'gat' || kind === 'satgat' || kind === 'paeraengi', hoar = beard === 'long';
  // ---- the head: a round one, pressed into cheeks, a small nose and a chin; the features are painted on it
  const head = new THREE.Group(); root.add(head); head.scale.setScalar(.95);
  const gs = (x: number, c: number, w: number) => Math.exp(-((x - c) / w) * ((x - c) / w));
  const shape = (X: number, Y: number, Z: number) => {
    const front = sm(-.1, .6, Z), mX = gs(X, 0, .34) * sm(.25, .8, Z), jaw = sm(-.18, -1, Y); let x = X * 1.02 * (1 - .06 * jaw - .05 * sm(.3, 1, Y) + .05 * gs(Y, -.3, .28)), y = Y * 1.03 * .97 - .05 * front * sm(-.5, -1, Y), z = Z * (.97 - (Z < 0 ? .24 * sm(-.2, -.9, Y) : .06 * jaw));
    z += mX * .675 * (.05 * gs(Y, .34, .24) - .055 * gs(Y, .0, .12) + .085 * gs(Y, -.45, .13) + .085 * gs(Y, -.74, .13)) + .0425 * gs(Y, -.2, .085) * gs(X, 0, .12) * sm(.5, .9, Z); const ck = gs(Math.abs(X), .5, .24) * gs(Y, -.3, .2) * front * 1.1; z += ck * .06; x += Math.sign(X) * ck * .035;
    return v.set(x, y, z).multiplyScalar(HR * 1.04); };
  { const g = new THREE.SphereGeometry(1, fine ? 64 : 40, fine ? 48 : 30), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = [];
    for (let i = 0; i < p.count; i++) { const y = (1 - uv.getY(i)) * 1024, e = hairline(uv.getX(i) * 2048); shape(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(1 + .045 * sm(18, -50, y - e)); p.setXYZ(i, v.x, v.y, v.z); at.push(uv.getX(i), uv.getY(i), 0); }
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals();
    head.add(new THREE.Mesh(g, ink(8, `vec3 c=texture(tH,vA.xy).rgb; float n=fb(vL.xy*22.+3.), m=fb(vL.yx*60.+1.), k=step(.45,c.g), rim=1.-abs(normalize(vN).z); vec3 w=mix(vec3(1.),vec3(.88,.80,.76),smoothstep(.34,.72,rim+(n-.5)*.5)); ${brimmed ? 'w*=mix(vec3(1.),vec3(.84,.85,.89),smoothstep(.02,.075,vL.y+(n-.5)*.05));' : ''} w*=.975+.05*m; ${hoar ? 'c=mix(vec3(.74,.73,.71)+c*.75,c,k);' : ''} col=c*mix(vec3(1.),mix(vec3(1.),w,.5),k); float th=ns(vL.xy*9.+5.); col=mix(col,vec3(.17,.14,.15),k*smoothstep(.86-.16*th,.97-.10*th,rim)*.7); ${brimmed ? 'col*=mix(vec3(1.),vec3(.20,.20,.24),k*smoothstep(-.004,.05,vL.y+(n-.5)*.05));' : ''} ln=1.;`, { tH: { value: faceArt(beard === 'none' ? faceNone : beard === 'long' ? faceLong : faceShort) } }))); }
  // the beard, hair by hair: a few dark wisps, or an old man's white
  if (beard !== 'none') { const wh = beard === 'long', N = wh ? (fine ? 46 : 30) : 15, snow = ink(8, `col=mix(vec3(.97,.96,.93),vec3(.66,.66,.68),smoothstep(.35,.8,ns(vA.xy*vec2(5.,2.)+vL.x*90.))*.75); ln=.35;`);
    for (let i = 0; i < N; i++) { const h = hash(i * 3.1), h2 = hash(i * 5.3 + 1), a = (i / (N - 1) - .5) * (wh ? 1.7 : .62) + (h - .5) * .06, l = (wh ? .78 - a * a * .42 : .46 - Math.abs(a) * .5) * (.78 + h * .34), dp = h2 * (wh ? .07 : .1);
      sheet(fine ? 14 : 8, 1, (k, e) => { const q = k * k, wd = (wh ? .016 + h2 * .010 : .0042 + h2 * .0042) * Math.pow(1 - k, .55) * Math.min(1, .35 + k * 5); o.set(Math.sin(a) * HR * (wh ? .84 : .66) * (1 - .62 * q) + (e - .5) * wd + Math.sin(k * 3.4 + h * 6) * .007 * k, HR * (-.80 + (wh ? .34 * a * a : .16 * Math.abs(a)) - l * 1.5 * k), HR * ((wh ? .76 : .73) - dp * .6 - Math.abs(a) * (wh ? .24 : .2) + .2 * Math.sin(k * 1.7))); o.z += (S.rz * .30 - S.vt * .009) * q; o.x += (S.rx * .30 + Math.sin(S.t * 1.7 + i * .2) * .005) * q; return o.applyQuaternion(head.quaternion).multiplyScalar(.97).add(head.position); }, wh ? snow : dark, (k, e) => [k, e, 0], false, true); } }
  const locks = (tip: number) => ink(8, `float h=ns(vec2(vA.x*80.,vA.y*3.)), g=ns(vec2(vA.x*190.+4.,vA.y*2.)); col=${hoar ? 'mix(vec3(.93,.92,.89),vec3(.60,.60,.62),.55*h+.35*g)' : 'inkC(.97-.24*smoothstep(.5,.95,h)-.12*g)'}; al=1.-smoothstep(${(1 - tip).toFixed(2)},1.,vA.y+(h-.5)*${(tip * 1.1).toFixed(2)}); ln=.5;`);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(HR * .3, 14, 12), kind === 'topknot' ? wash(hoar ? 0xe4e1d8 : 0x242024, 8) : dark); knot.position.set(0, HR * 1.16, -.01); head.add(knot);   // 상투; under a hat it is seen only when that is off for a nap
  // ---- the hat, low over the eyes: a 갓 of horsehair, or a traveller's in straw
  const hat = new THREE.Group(); head.add(hat); if (brimmed) hat.scale.set(1.14, 1, 1.14);
  if (brimmed) { const lath = (pts: number[][], seg: number) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), uv = g.attributes.uv as THREE.BufferAttribute, at: number[] = []; for (let i = 0; i < uv.count; i++) at.push(uv.getX(i), uv.getY(i), 0); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); return g; };
    const straw = (c: string) => ink(9, `float n=fb(vec2(sin(vA.x*6.283)*3.,cos(vA.x*6.283)*3.)+vA.y*2.), rib=smoothstep(.25,.0,abs(fract(vA.x*${c})-.5)), rg=smoothstep(.3,.0,abs(fract(vA.y*9.)-.5)); col=mix(vec3(.86,.72,.47),vec3(.63,.48,.28),clamp(smoothstep(.6,.25,lit())*.7+n*.55-.15+rib*.3+rg*.14,0.,1.)); if(!gl_FrontFacing) col*=.62; ln=.7;`);
    if (kind === 'satgat') { const br: number[][] = []; for (let i = 0; i <= 24; i++) { const k = i / 24; br.push([lerp(.345, .002, k), -.045 + .20 * Math.pow(k, .92)]); } hat.add(new THREE.Mesh(lath(br, 72), straw('40.'))); }
    else {
      const st = kind === 'paeraengi', hi = st ? .80 : 1, wd = st ? 1.16 : 1, cr = curve([[0, .122], [.1, .117], [.5, .105], [.85, .1], [.95, .094], [1, .0]]), cp: number[][] = []; for (let i = 0; i <= 40; i++) { const k = i / 40; cp.push([Math.max(.0004, cr(k) * wd), (.19 * Math.min(1, k * 1.05) - (k > .95 ? (k - .95) * .12 : 0)) * hi]); }
      hat.add(new THREE.Mesh(lath(cp, 48), st ? straw('26.') : ink(9, `float n=fb(vec2(vA.x*16.,vA.y*2.)), h=ns(vec2(vA.x*150.,vA.y*2.)); col=inkC(.97-.27*smoothstep(.62,.9,lit()+(n-.5)*.3)-.08*h);`)));
      const br: number[][] = []; for (let i = 0; i <= 24; i++) { const k = i / 24; br.push([lerp(.345, .112 * wd, k), -.03 * Math.pow(1 - k, 2) + .012 * Math.sin(k * Math.PI)]); }
      hat.add(new THREE.Mesh(lath(br, 72), st ? straw('52.') : ink(9, `float n=fb(vec2(sin(vA.x*6.283)*3.,cos(vA.x*6.283)*3.)+vA.y), h=ns(vec2(vA.y*46.,vA.x*3.)); col=inkC(.93-.30*(1.-vA.y)*(.45+.55*n)-.1*h+(gl_FrontFacing?0.:-.04)); col=mix(col,inkC(.95),smoothstep(.05,.02,vA.y)); ln=.5;`)));
    } }
  // its cord: from the brim, down the cheek, tied under the chin
  if (brimmed) for (const s of [-1, 1]) sheet(18, 1, (k, e) => { const a = lerp(.05, 2.95, k), R = HR * 1.10, y = HR * (.5 - 1.52 * Math.sin(a * .5)); o.set(s * Math.max(.004, R * Math.sqrt(Math.max(0, 1 - Math.pow(y / (HR * 1.06), 2))) * (.985 - .1 * k)) + (e - .5) * .002, y + (e - .5) * .004 * Math.cos(a * .5 + .12), HR * (.14 + .34 * k) + (e - .5) * .009); return o.applyQuaternion(head.quaternion).add(head.position); }, dark, (k, e) => [k, e, 0], false, true);

  // ---- what is carried, worn on the back, held, or set down in front of the sitter
  const thing = (g: THREE.BufferGeometry, c: number | THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, typeof c === 'number' ? wash(c) : c); m.position.set(x, y, z); m.renderOrder = 1; p.add(m); return m; };
  const group = (p: THREE.Object3D, x = 0, y = 0, z = 0, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g); return g; };
  const hand = group(root), staff = group(root, .30, .43, .17, .55), back = group(root), face = group(head, 0, -.214, 0, 1.26);
  const cup = thing(new THREE.CylinderGeometry(.05, .038, .06, 14), 0xe9e4d6, hand, 0, .01, .03), brush = group(hand, 0, .05, .02), food = thing(new THREE.SphereGeometry(.055, 12, 10), 0x9a6a3a, hand, 0, .02, .03);
  thing(new THREE.CylinderGeometry(.009, .011, .2, 6), 0x6a4630, brush); thing(new THREE.ConeGeometry(.016, .05, 8), 0x1b1820, brush, 0, -.12, 0).rotation.x = Math.PI; brush.rotation.x = .35;
  const props = group(root, 0, 0, .16, .7), wood = wash(0x5a3a26), pap = wash(0xf4efe3);
  const zither = group(props, 0, .36, .42); zither.rotation.set(0, .22, -.05); thing(new THREE.BoxGeometry(1.5, .07, .22), wood, zither); { const str = wash(0xe8dcc0); for (let i = 0; i < 6; i++) thing(new THREE.BoxGeometry(1.4, .006, .006), str, zither, 0, .04, -.08 + i * .032); }
  const book = group(props, 0, .54, .30); book.rotation.x = -.7; for (const sx of [-1, 1]) thing(new THREE.BoxGeometry(.16, .01, .22), pap, book, sx * .08).rotation.z = sx * .18; thing(new THREE.BoxGeometry(.33, .006, .23), 0x2f4f6a, book, 0, -.01, 0);
  const paper = group(props, 0, .03, .74); thing(new THREE.BoxGeometry(.55, .005, .6), pap, paper); thing(new THREE.CylinderGeometry(.05, .05, .03, 14), 0x1b1820, paper, .38, .01, .2); { const w = wash(0x1b1820); for (let i = 0; i < 4; i++) thing(new THREE.BoxGeometry(.018, .006, .38), w, paper, .16 - i * .1, .004, -.05); }
  const tray = group(props, .62, .05, .52); { const pot = wash(0xd9d2c4); thing(new THREE.CylinderGeometry(.22, .22, .04, 20), 0x6a3a26, tray); thing(new THREE.SphereGeometry(.09, 14, 12), pot, tray, 0, .1, 0).scale.set(1, .9, 1); thing(new THREE.CylinderGeometry(.015, .02, .1, 8), pot, tray, .09, .13, 0).rotation.z = -1; }
  for (const p of [zither, book, paper, tray, cup, brush, food]) p.visible = false;
  // ---- the other types' heads: hats of cloth, gauze and fur that sit on the hair, and hair let down
  if (!brimmed) {
    const R = HR * 1.04 * 1.075, PIh = Math.PI;
    /** a skin over the head: where (a: round it from the front, k: from the crown down) */
    const skin = (f: (a: number, k: number) => [number, number, number], m: THREE.Material, na = 48, nk = 18) => {
      const g = new THREE.BufferGeometry(), ps: number[] = [], at: number[] = [], id: number[] = [];
      for (let j = 0; j <= nk; j++) for (let i = 0; i <= na; i++) { const a = (i / na - .5) * TAU, k = j / nk; ps.push(...f(a, k)); at.push(i / na, k, 0); if (i < na && j < nk) { const q = j * (na + 1) + i; id.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(id); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = 1; hat.add(o); return o; };
    /** how far down the head it comes, in front and behind (radians from the crown) */
    const edge = (front: number, back: number) => (a: number) => lerp(front, back, sm(.75, 2.0, Math.abs(a)));
    const dome = (e: (a: number) => number, grow = 1, up = 1) => (a: number, k: number): [number, number, number] => { const th = e(a) * k; return [Math.sin(th) * Math.sin(a) * R * 1.03 * grow, Math.cos(th) * R * (th < 1.57 ? up : 1), Math.sin(th) * Math.cos(a) * R * grow - .004]; };
    const cloth = (c: number, part = 9) => ink(part, `float n=fb(vL.xy*16.+vL.z*11.), h=ns(vec2(vA.x*120.,vA.y*26.)), L=lit(), fo=smoothstep(.72,.95,sin(vA.x*44.+vA.y*5.+n*3.)*.5+.5)*smoothstep(.25,.9,vA.y); col=uTint*(1.10+.75*smoothstep(.55,.92,L+(n-.5)*.35)-.25*fo-.12*h)+.05*n; if(!gl_FrontFacing) col*=.55; ln=.8;`, { uTint: { value: seen(c) } });
    /** fur along an edge, a little ragged */
    const fur = (e: (a: number) => number, r: number, c: number, out = 1.05) => {
      const f = dome(e, out), pts: THREE.Vector3[] = []; for (let i = 0; i < 40; i++) pts.push(new THREE.Vector3(...f((i / 40 - .5) * TAU, 1)));
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), fine ? 120 : 72, r, 9, true), q = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), d = (hash(Math.round(x * 900) * 1.3 + Math.round(y * 900) * 2.7 + Math.round(z * 900) * .7) - .35) * r * .34; q.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); }
      g.computeVertexNormals(); const o = new THREE.Mesh(g, wash(c, 9.5)); o.renderOrder = 1; hat.add(o); };
    /** a strip hung from the head (x, y, z on it), that swings as they go; w: half its width along the way down */
    const hang = (x: number, y: number, z: number, len: number, w: (s: number) => number, m: THREE.Material, lag = 1) => sheet(4, 12, (e, s) => { o.set(x + (e - .5) * 2 * w(s), y, z).multiplyScalar(.95).applyQuaternion(head.quaternion).add(head.position); o.y -= s * len * (1 - S.sit * .12); o.z += S.rz * s * s * 1.5 * lag - .05 * s * Math.sign(-z || 1); o.x += (S.rx * s * s * .7 + Math.sin(S.t * 1.9 + s * 2.4 + x * 20) * .006 * s) * lag; return o; }, m, (e, s) => [e, s, 0], false, true);
    if (kind === 'bokgeon') {   // 복건: a hood of black cloth, a seam over the crown, its tail down the back
      const m = cloth(0x2b2c36), f = dome(edge(1.10, 1.95)); skin((a, k) => { const q = f(a, k); q[1] += .020 * Math.exp(-Math.pow(q[0] / .035, 2)) * (1 - k * k); return q; }, m);
      hang(0, -.02, -R * .96, .40, s => .088 * (1 - .22 * s) * sm(-.25, .12, s), m); for (const sx of [-1, 1]) hang(sx * R * .86, -.045, -R * .55, .20, () => .011, m);
    } else if (kind === 'yugeon') {   // 유건: a scholar's cap of dark cloth, creased into a tall ridge, two ribbons behind
      const m = cloth(0x28304a), e = edge(1.10, 1.85); skin((a, k) => { const top = R * (1.50 + .10 * Math.pow(Math.abs(Math.sin(a)), 2)), y = lerp(top, Math.cos(e(a)) * R, k), b = Math.sqrt(Math.max(.02, 1 - Math.pow(Math.min(1, y / (R * 1.02)), 2))), low = sm(.72, .25, y / R), W = lerp(.80 + .24 * sm(0, .6, k), b * 1.05, low), D = lerp(Math.max(.05 + .98 * Math.pow(k, .72), y < R ? Math.sqrt(1 - y * y / R / R) * 1.04 : 0), b * 1.02, low); return [Math.sin(a) * W * R, y, Math.cos(a) * D * R - .004]; }, m, 56, 24);
      for (const sx of [-1, 1]) hang(sx * .035, .0, -R * .97, .30, s => .015 + .006 * s, m);
    } else if (kind === 'jeongja') {   // 정자관: horsehair gauze in two storeys, each rim rising to peaks
      const m = ink(9, `float n=fb(vec2(vA.x*16.,vA.y*2.)), w=max(smoothstep(.3,.1,abs(fract(vA.x*64.)-.5)),smoothstep(.3,.1,abs(fract(vA.y*13.)-.5))); col=inkC(.95-.22*smoothstep(.55,.9,lit()+(n-.5)*.3)-.10*w-(gl_FrontFacing?0.:.14)); col=mix(col,inkC(1.),smoothstep(.055,.03,vA.y));`);
      const storey = (r0: number, r1: number, y0: number, h: number) => skin((a, k) => { const pk = Math.pow(Math.abs(Math.cos(2 * a)), .75), y = lerp(y0 + h * (.62 + .38 * pk), y0, k), q = lerp(r1 * (1 + .07 * pk), r0, Math.pow(k, .8)); return [Math.sin(a) * q * 1.06, y, Math.cos(a) * q * .96]; }, m, 72, 8);
      storey(.098, .112, R * .70, .175); storey(.128, .150, R * .56, .130); skin((a, k) => { const q = .1 * k; return [Math.sin(a) * q, R * .98, Math.cos(a) * q]; }, m, 24, 2);
    } else if (kind === 'nambawi') {   // 남바위: a winter cap of dark silk edged with pale fur, a red tassel before and ribbons behind
      const e = edge(1.10, 2.0); skin(dome(e, 1.01, 1.06), cloth(0x553347)); fur(e, .024, 0xefe6d6, 1.03);
      const red = wash(0xc43a35, 9); const t = new THREE.Mesh(new THREE.SphereGeometry(.020, 10, 8), red); t.position.set(0, R * 1.08, .02); hat.add(t); for (let i = 0; i < 5; i++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.003, .006, .085, 5), red); q.position.set((i - 2) * .008, R * 1.0, R * .36 + .018); q.rotation.set(-1.0, 0, (i - 2) * .12); hat.add(q); }
      const rib = ink(9, `float n=fb(vec2(vA.x*4.,vA.y*9.)); col=uTint*(.86+.3*n);`, { uTint: { value: seen(0xc43a35) } }); for (const sx of [-1, 1]) { hang(sx * .03, -.03, -R * 1.02, .34, () => .014, rib); hang(sx * R * .84, -R * .55, R * .30, .13, () => .007, rib, .5); }
    } else if (kind === 'fur') {   // a cap of brown hide with a deep band of fur, down over the ears
      const e = edge(1.16, 1.36); skin(dome(e, 1.03, 1.12), cloth(0x6a5442)); fur(e, .036, 0xd3c6ae, 1.06); const tuft = wash(0xc4b598, 9.5); for (const sx of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), tuft); q.scale.set(.55, 1.25, .95); q.position.set(sx * R * 1.0, -.045, -.012); hat.add(q); }
    } else if (kind === 'topknot') {   // a hermit's white 상투, tied, with a pin through it
      knot.scale.set(1.05, 1.25, 1.05); knot.position.y = HR * 1.30; const t = new THREE.Mesh(new THREE.CylinderGeometry(HR * .22, HR * .27, HR * .16, 14), wash(0x4a4650, 8)); t.position.set(0, HR * 1.06, -.01); head.add(t); const q = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .19, 6), wash(0x6a4630, 8)); q.rotation.z = 1.35; q.position.set(0, HR * 1.22, .0); head.add(q);
    } else if (kind === 'loose') {   // let down: over the shoulders and the back, a lock before each ear
      const m = locks(.34); sheet(fine ? 40 : 26, 12, (u, s) => { const a = lerp(1.30, TAU - 1.30, u), ba = -Math.cos(a), x = Math.sin(a), l = (.40 + .05 * Math.sin(u * 37)) * (.72 + .28 * sm(-.2, .7, ba)); o.set(x * R * (.99 + .16 * s), -.015, -ba * R * .97).multiplyScalar(.95).applyQuaternion(head.quaternion).add(head.position); o.y -= s * l * (1 - S.sit * .15); o.z += S.rz * s * s * 1.3 * (.4 + .6 * sm(-.2, .7, ba)) - .045 * s * sm(-.2, .7, ba); o.x += S.rx * s * s * .6 + Math.sin(S.t * 1.7 + s * 2 + u * 9) * .004 * s; return o; }, m, (u, s) => [u, s, 0], false, true);
      for (const sx of [-1, 1]) hang(sx * R * .93, .03, R * .30, .27, s => .016 * (1 - .6 * s), m, .6);
    }
  }
  const carried = group(hand); if (suit) dress(suit, { thing, glow: c => wash(c, 6.6), head: face, back, staff, hand: carried, hat }); else staff.visible = false;
  const held = !!suit && staff.children.length > 0, pole = suit?.hold === 'staff' || suit?.hold === 'gnarled';   // (a walking stick is put away to sit)

  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.05, 1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'out vec2 vU; out vec2 vW; out float vZ; void main(){ vU=uv-.5; vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; vec4 c=viewMatrix*w; vZ=-c.z; gl_Position=projectionMatrix*c; }', fragmentShader: `out vec4 oA; in vec2 vU,vW; in float vZ; uniform sampler2D tDep; uniform vec2 uRes,uNF; uniform float uT,uGo,uPool,uNight; ${NOISE} void main(){ float dd=texture(tDep,gl_FragCoord.xy/uRes).r; dd=uNF.x*uNF.y/(uNF.y-dd*(uNF.y-uNF.x)); float so=smoothstep(.9,.25,abs(dd-vZ)); float n=fb(vW*3.2), m=fb(vW*9.+4.), r=length(vU)*2.+(n-.5)*.75; float a=smoothstep(1.,.1,r)*(.34+.4*m)+smoothstep(.08,.0,abs(r-.74))*.10; a*=(1.-uGo*.35)*uPool; oA=vec4(vec3(.15,.16,.185)*(1.-.6*uNight),a*so*.62*smoothstep(1.,.6,length(vU)*2.)); }` })); pool.rotation.x = -Math.PI / 2; pool.renderOrder = -1; air.add(pool);
  const spring = (x: number, xv: number, to: number, f: number, z: number, h: number) => { xv += ((to - x) * f * f - 2 * z * f * xv) * h; return [x + xv * h, xv]; };
  const fig = {
    /** stands in the scene for the figure: where it is, and whether it is to be seen */
    root: anchor, body, air, me, shade: !!look.shade, cup, brush, food, zither, book, paper, tray, dirty: true, age: 0, attached: false,
    get reach() { return S.nap > .05 || S.bow > .1 || held ? 1.5 : 1.05; },
    setFood(c: number) { (food.material as THREE.ShaderMaterial).uniforms.uTint.value = seen(c); },
    /** the next moment: springs only; the cloth is worked out when it is drawn */
    move(p: InkPose, dt: number, t: number) {
      const { yaw, vel, phase, sit } = p; if (S.first) { S.yaw = yaw; S.first = false; S.sit = sit; S.nap = p.nap; }
      const turn = Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) / Math.max(dt, .001); S.yaw = yaw; S.t = t; S.ph = phase; S.nap = p.nap; S.sit = sit * (1 - p.nap); S.sp += (cl(vel / 2.1, 0, 1.7) * (1 - sit) - S.sp) * (1 - Math.exp(-dt * 6));
      const n = Math.min(8, Math.max(1, Math.ceil(dt / .01))), h = Math.min(.08, dt) / n, sw = Math.sin(phase) * .46 * Math.min(1.1, S.sp);
      for (let i = 0; i < n; i++) { [S.lz, S.vz] = spring(S.lz, S.vz, -S.sp * .105, 6.5, .34, h); [S.lx, S.vx] = spring(S.lx, S.vx, cl(-turn * .035, -.14, .14) + Math.sin(phase) * .014 * S.sp, 6.5, .34, h); [S.rz, S.vr] = spring(S.rz, S.vr, -Math.min(S.sp, 1.2) * .085, 5.2, .26, h); [S.rx, S.vrx] = spring(S.rx, S.vrx, cl(-turn * .05, -.2, .2), 5.2, .26, h); [S.tilt, S.vt] = spring(S.tilt, S.vt, Math.min(S.sp, 1.3) * .24, 6, .7, h); [S.aL, S.vL] = spring(S.aL, S.vL, sw, 9, .45, h); [S.aR, S.vR] = spring(S.aR, S.vR, -sw, 9, .45, h); [S.hx, S.vh] = spring(S.hx, S.vh, S.tilt * .12 - S.vt * .03, 8, .4, h); }
      const N0 = p.nap; S.roll = Math.sin(phase) * S.sp; S.turn = lerp(S.turn, cl(turn * .1, -.35, .35) + p.headY, 1 - Math.exp(-dt * 5)); S.soak = lerp(S.soak, .64 - Math.min(1.3, S.sp) * .12, 1 - Math.exp(-dt * 1.5)); S.bow = damp(S.bow, p.bow, 9, dt); S.headX = damp(S.headX, p.headX, 5, dt);
      if (held) staff.visible = !p.free && !p.afloat && N0 < .1 && !(pole && S.sit > .3);
      back.visible = N0 < .1 && !(suit?.back === 'zither' && zither.visible); carried.visible = N0 < .1 && !p.busy;
      const grip: Hand = held && staff.visible && !p.right ? [.27, .64 + Math.sin(phase) * .01 * S.sp, .15] : p.right;
      for (const [H, to, k] of [[S.hL, p.left, 'kL'], [S.hR, grip, 'kR']] as const) { S[k] = damp(S[k], to ? 1 : 0, 7, dt); if (to) H.lerp(v.set(...to), S[k] < .05 ? 1 : 1 - Math.exp(-dt * 10)); }
      const bob = Math.abs(Math.cos(phase)) * .026 * S.sp, N = S.nap; anchor.position.copy(p.pos); anchor.rotation.y = yaw;
      root.position.copy(p.pos); root.position.y += bob + N * .13; root.position.x += Math.sin(yaw) * .55 * N; root.position.z += Math.cos(yaw) * .55 * N; root.rotation.set(-1.5 * N, yaw, S.roll * .018);
      head.position.set(S.roll * .02, HY - low() + Math.sin(t * 1.6) * .004, S.tilt * .16); bend(head.position); head.rotation.set(S.hx + S.headX - S.sit * .03 + S.bow * .9, S.turn + Math.sin(t * .45) * .06 * (1 - Math.min(1, S.sp)) * (1 - N), -S.roll * .03 + S.lx * .4);
      if (brimmed) { hat.position.set(0, HR * lerp(kind === 'paeraengi' ? .42 : .34, .18, N), HR * 1.02 * N); hat.rotation.x = .055 + 1.44 * N; } knot.visible = kind === 'topknot' || (brimmed && N > .3);     // napping: the hat laid over the face
      hand.position.copy(armAt(1, 1)); bend(hand.position); hand.position.y -= .01;
      { const y0 = .5, a = S.bow + S.tilt * .2; back.rotation.x = a; back.position.set(0, y0 - y0 * Math.cos(a) - low(), -y0 * Math.sin(a) + S.tilt * .05); }
      feet.forEach((f, i) => { const k = i ? 1 : -1, c = Math.sin(phase) * k; f.visible = S.sit < .5; f.position.set(k * .075, .028 + S.nap * .07 - bob + Math.max(0, Math.cos(phase) * k) * .045 * S.sp, c * .15 * Math.min(1.1, S.sp) + .05); f.rotation.x = -c * .35 * S.sp; });
      if (held) { staff.rotation.x = -Math.sin(phase) * .14 * S.sp - .06; staff.position.y = .43 - low() * (suit!.hold === 'rod' ? .3 : 1); }
      pool.position.copy(p.pos); pool.position.y += .035; pool.visible = !p.afloat; fig.dirty = true;
    },
    /** the cloth, as it hangs now */
    lay() {
      for (const s of skins) { const p = s.g.attributes.position as THREE.BufferAttribute, W = s.NA + 1; for (let i = 0; i < s.n; i++) { const w = s.f((i % W) / s.NA, Math.floor(i / W) / s.NT); if (!s.head) bend(w); p.setXYZ(i, w.x, w.y, w.z); } p.needsUpdate = true; normals(s.g); if (s.wrap) { const N = s.g.attributes.normal as THREE.BufferAttribute; for (let j = 0; j <= s.NT; j++) { const a = j * W, b = a + s.NA; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } }
      fig.dirty = false; },
    /** this figure's own share of the brush */
    dip() { U.uT.value = S.t; U.uSoak.value = S.soak; U.uGo.value = Math.min(1, S.sp); U.uPool.value = look.shade ? .7 : 1; },
    headAt: (out: THREE.Vector3) => out.set(0, HY - low() - HR * .95, 0).add(root.position),
    get lying() { return S.nap > .2 || S.bow > .25; },
    dispose() { const mats = new Set<THREE.Material>(); for (const sc of [body, air]) sc.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); mats.add(m.material as THREE.Material); } }); mats.forEach(m => m.dispose()); live.delete(fig); },
  };
  live.add(fig); return fig;
}
export type InkFigure = ReturnType<typeof inkFigure>;
const live = new Set<InkFigure>();

// ---- laying the sheets down
const cam1 = new THREE.PerspectiveCamera(), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), crop = new THREE.Matrix4(), pw = new THREE.Vector3(), clear = new THREE.Color(); cam1.matrixWorldAutoUpdate = false;
let rt: THREE.WebGLRenderTarget | null = null, count = 0;
const comp = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, ...LAID,
  uniforms: { uSeed: U.uSeed, uSeed2: U.uSeed2, uMix: U.uMix, uHy: U.uHy, uNight: U.uNight, a: { value: null }, b: { value: null }, uO: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector4() }, uRT: { value: new THREE.Vector2() }, uScr: { value: new THREE.Vector2() }, uLine: { value: 1 }, uShade: { value: 0 }, uFade: { value: 0 }, uFog: { value: new THREE.Vector4() } },
  vertexShader: 'out vec2 vU; uniform vec4 uBox; uniform vec2 uRT, uScr; void main(){ vec2 q=position.xy*.5+.5; vU=q*uBox.zw/uRT; gl_Position=vec4((uBox.xy+q*uBox.zw)/uScr*2.-1.,0.,1.); }',
  fragmentShader: `out vec4 o; in vec2 vU; uniform sampler2D a,b; uniform vec2 uRT; uniform vec3 uO; uniform vec4 uBox, uFog; uniform float uSeed, uSeed2, uMix, uHy, uLine, uShade, uNight, uFade; ${NOISE} float fm(vec2 p,float k){ return mix(fb(p+uSeed*k),fb(p+uSeed2*k),uMix)*1.12-.06; }
      void main(){ vec2 px=1./uRT, f=(gl_FragCoord.xy-uO.xy)/uO.z; float S=uO.z; vec2 hi=(uBox.zw-1.)*px;
        vec2 w2=vec2(ns(f*60.),ns(f*60.+8.))-.5, u=vU+((vec2(fb(f*9.+2.),fb(f*9.+31.))-.5)*.006+w2*.0028)*S*px; u=clamp(u,px,hi); vec4 A=texture(a,u), B=texture(b,u); float hd=max(smoothstep(uHy-.03,uHy+.02,f.y)*step(abs(f.x),.5),step(.72,B.y/max(B.a,.01)));
        vec2 jt=vec2(fm(f*6.+2.,1.),fm(f*6.+31.,-1.))-.5, js=vec2(fb(f*6.+70.),fb(f*6.+90.))-.5; vec2 ul=vU+((jt*.027*(1.-hd)+js*.012*mix(1.,.35,hd))+w2*.003)*S*px; ul=clamp(ul,px,hi);
        vec4 AL=texture(a,ul), BL=texture(b,ul); float wg=mix(fm(f*3.6+13.,1.7),fb(f*3.6+13.),hd), pr=.34+1.5*smoothstep(.34,.70,wg), R=max(.8,S*.0054)*mix(pr,.35+pr*.5,hd), e=0.;
        for(int i=0;i<12;i++){ float g=float(i)*.5236; vec2 d=vec2(cos(g),sin(g))*R*px; vec4 C=texture(a,ul+d), D=texture(b,ul+d); float out1=clamp(AL.a-C.a,0.,1.), dp=(C.a>.5&&AL.a>.5)?smoothstep(.02,.05,D.x/C.a-BL.x/AL.a)*step(.01,abs(D.y/C.a-BL.y/AL.a)):0.; e+=max(out1,dp*.8); }
        float dryl=ns(f*vec2(95.,60.))*.6+ns(f*210.)*.4, ln=smoothstep(.10,.34,e/12.)*clamp(BL.z/max(BL.a,.01),0.,1.)*smoothstep(.10,.34,pr*.5)*smoothstep(.12,.42,dryl+.30*pr);
        vec3 c=A.rgb/max(A.a,.001), bl=vec3(0.); float ba=0.; for(int i=0;i<8;i++){ float g=float(i)*.785; vec4 C=texture(a,u+vec2(cos(g),sin(g))*S*.012*px); bl+=C.rgb; ba+=C.a; } c=mix(c,bl/max(ba,.001),.3*min(1.,ba*.2)*(1.-hd*.7));
        float pa=fb(f*26.)*.5+ns(f*120.)*.3+ns(f*260.)*.2, lu=dot(c,vec3(.333)), tooth=smoothstep(.50,.78,ns(f*vec2(150.,34.))*.6+ns(f*vec2(70.,16.))*.4); c=mix(c,c+vec3(.085),tooth*smoothstep(.9,.35,lu)*(1.-hd*.6)*step(c.r-c.b,.25)); c*=1.-(.5-pa)*.09; c*=1.-.13*smoothstep(7.9,5.,ba)*step(.5,A.a)*smoothstep(.35,.7,lu);
        { float bo=fm(f*vec2(13.,5.)+50.,2.3); c=mix(c,c*c*1.02,clamp((bo-.50)*2.4,0.,.45)*smoothstep(.97,.6,lu)*(1.-hd)); c=mix(c,sqrt(c),clamp((.44-bo)*1.6,0.,.22)*smoothstep(.95,.5,lu)*(1.-hd)); }
        ln*=.9*uLine; c=mix(c,vec3(.085,.085,.10),ln); float al=A.a+(1.-A.a)*ln;
        float gy=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(vec3(.93,.915,.88),vec3(gy*.86+.04),.86),uShade); al*=1.-.06*uShade;      // someone who is only here as a painting: no colour, paler ink
        float pt=B.y/max(B.a,.01), glow=step(.645,pt)*step(pt,.675)*step(.5,B.a); c*=mix(vec3(1.),mix(vec3(.40,.45,.60),vec3(1.18,1.30,1.05),glow),uNight); c=mix(c,uFog.rgb,uFog.a); c=mix(c,vec3(.94,.915,.855),uFade);
        o=vec4(c*al,al); }` });
const sheets = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp); quad.frustumCulled = false; sheets.add(quad);

/** draw everyone onto the finished picture. w, h: the canvas in pixels; dep: the scene's depth; line: how heavy the brush
 *  line is; fade: how far the whole picture has faded into paper */
export function drawFigures(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, dep: THREE.Texture, w: number, h: number, o: { night: number; line: number; fade: number; fog: THREE.Fog | null; samples: number }) {
  count++; const todo: { f: InkFigure; z: number; S: number; x: number; y: number }[] = [];
  for (const f of [...live]) {
    if (!f.root.parent) { if (f.attached) f.dispose(); continue; } f.attached = true; if (!f.root.visible) continue;
    pw.copy(f.root.position).applyMatrix4(cam.matrixWorldInverse); const z = -pw.z; if (z < .3 || z > 260) continue;
    const S = h * .5 * cam.projectionMatrix.elements[5] / z; pw.copy(f.root.position).project(cam); const x = (pw.x * .5 + .5) * w, y = (pw.y * .5 + .5) * h; if (S < 5 || x < -S * 1.5 || x > w + S * 1.5 || y < -S * 2 || y > h + S) continue; todo.push({ f, z, S, x, y });
  }
  if (!todo.length) return;
  todo.sort((p, q) => q.z - p.z); const ac = r.autoClear, ca = r.getClearAlpha(); r.getClearColor(clear);
  U.tDep.value = dep; U.uRes.value.set(w, h); U.uNF.value.set(cam.near, cam.far); U.uNight.value = o.night; comp.uniforms.uScr.value.set(w, h); comp.uniforms.uLine.value = .4 + .6 * Math.min(1, o.line); comp.uniforms.uFade.value = o.fade;
  for (const { f, z, S, x, y } of todo) {
    // far or many: the cloth is worked out less often (the eye does not catch it)
    const every = f.me || (S > 60 && todo.length < 4) ? 1 : S > 60 ? 2 : 4; if (f.dirty && (f.age === 0 || (count + f.body.id) % every === 0)) { f.lay(); f.age = 1; }
    const R = f.reach * S, x0 = Math.max(0, Math.floor(x - R)), y0 = Math.max(0, Math.floor(y - S * (f.lying ? .9 : .45))), x1 = Math.min(w, Math.ceil(x + R)), y1 = Math.min(h, Math.ceil(y + S * (f.reach > 1.2 ? 2 : 1.6))), bw = x1 - x0, bh = y1 - y0; if (bw < 4 || bh < 4) continue;
    if (!rt || rt.width < bw || rt.height < bh || rt.samples !== o.samples) { const up = (n: number, m: number) => Math.min(m, Math.ceil(n / 128) * 128), W = Math.max(rt?.width || 0, up(bw, Math.max(w, bw))), H = Math.max(rt?.height || 0, up(bh, Math.max(h, bh))); rt?.dispose(); rt = new THREE.WebGLRenderTarget(W, H, { count: 2, samples: o.samples, type: THREE.HalfFloatType }); rt.scissorTest = true; comp.uniforms.a.value = rt.textures[0]; comp.uniforms.b.value = rt.textures[1]; }
    f.dip(); U.uOff.value.set(x0, y0); comp.uniforms.uRT.value.set(rt.width, rt.height); comp.uniforms.uBox.value.set(x0, y0, bw, bh); comp.uniforms.uO.value.set(x, y, S); comp.uniforms.uShade.value = f.shade ? 1 : 0;
    f.headAt(pw).project(cam); U.uHy.value = f.lying ? 9 : ((pw.y * .5 + .5) * h - y) / S;
    // the line is drawn again about five times a second, each drawing passing into the next; no two people in step
    { const q = performance.now() / 1000 * 5.2 * (f.shade ? .5 : 1) + f.body.id * .37, n = Math.floor(q), k = q - n; U.uSeed.value = 1 + (n % 89) * 1.37; U.uSeed2.value = 1 + ((n + 1) % 89) * 1.37; U.uMix.value = k * k * k * (k * (k * 6 - 15) + 10); }
    { const F = comp.uniforms.uFog.value as THREE.Vector4, g = o.fog; if (g) { const c = g.color; F.set(Math.pow(c.r, .4545), Math.pow(c.g, .4545), Math.pow(c.b, .4545), .8 * sm(g.near, g.far, z)); } else F.set(1, 1, 1, 0); }
    cam1.near = cam.near; cam1.far = cam.far; cam1.matrixWorld.copy(cam.matrixWorld); cam1.matrixWorldInverse.copy(cam.matrixWorldInverse);
    crop.set(w / bw, 0, 0, (w - x0 - x1) / bw, 0, h / bh, 0, (h - y0 - y1) / bh, 0, 0, 1, 0, 0, 0, 0, 1); cam1.projectionMatrix.multiplyMatrices(crop, cam.projectionMatrix); cam1.projectionMatrixInverse.copy(cam1.projectionMatrix).invert();
    rt.viewport.set(0, 0, bw, bh); rt.scissor.set(0, 0, bw, bh); r.setRenderTarget(rt); r.setClearColor(0, 0); r.autoClear = true; r.render(f.body, cam1);
    r.setRenderTarget(null); r.autoClear = false; U.uOff.value.set(0, 0); r.render(f.air, cam); r.render(sheets, cam2);
  }
  r.setClearColor(clear, ca); r.autoClear = ac;
}
