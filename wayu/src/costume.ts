// What each 산수 유형 wears: a hat (or hair), a beard, something in the hand, something on the back, a few touches,
// and the colours of the robe and sash. The 한량 lets his hair down and chews a reed; the 어부 wears a straw cape
// and carries a rod; the 서생 walks under an oiled-paper umbrella; and so on.
import * as THREE from 'three';

type Hat = 'gat' | 'satgat' | 'jeongja' | 'yugeon' | 'bokgeon' | 'nambawi' | 'paeraengi' | 'topknot' | 'loose' | 'braid' | 'fur';
type Hold = 'staff' | 'gnarled' | 'rod' | 'umbrella' | 'lantern' | 'plum' | 'fan' | 'brush';
type Back = 'none' | 'bundle' | 'zither';
type Extra = 'reed' | 'cape' | 'scarf' | 'gourd' | 'collar' | 'leaf';
export type Costume = { robe: number; sash: number; hat: Hat; beard: 'none' | 'short' | 'long'; hold: Hold; back: Back; extra: Extra[] };

/** by type id (see types.ts) */
export const COSTUMES: Costume[] = [
  { robe: 0xd4d6cf, sash: 0x5a6a7a, hat: 'satgat', beard: 'short', hold: 'staff', back: 'bundle', extra: [] },                 // 새벽 폭포형 나그네
  { robe: 0xf2efe6, sash: 0x8a8a8a, hat: 'topknot', beard: 'long', hold: 'staff', back: 'zither', extra: [] },                // 달밤 거문고형 은자
  { robe: 0xe9c9cf, sash: 0x4f8a7a, hat: 'loose', beard: 'none', hold: 'fan', back: 'none', extra: ['reed'] },                // 꽃그늘 낮잠형 한량
  { robe: 0xdfe6ea, sash: 0x3f4a7a, hat: 'jeongja', beard: 'short', hold: 'brush', back: 'none', extra: ['scarf'] },           // 벼랑 끝 운해형 시인
  { robe: 0x50648a, sash: 0xe8e2d0, hat: 'gat', beard: 'short', hold: 'staff', back: 'none', extra: [] },                     // 대숲 바람형 선비
  { robe: 0xd9b48a, sash: 0x8a3a2a, hat: 'bokgeon', beard: 'none', hold: 'staff', back: 'none', extra: ['gourd'] },           // 노을 차 한 잔형 벗
  { robe: 0xf0e6e6, sash: 0xb3262b, hat: 'nambawi', beard: 'none', hold: 'plum', back: 'none', extra: [] },                  // 첫눈 매화형 기다림
  { robe: 0xe6e1d2, sash: 0x2f3f5a, hat: 'yugeon', beard: 'none', hold: 'umbrella', back: 'none', extra: [] },               // 빗소리 책읽기형 서생
  { robe: 0xc7955a, sash: 0x6a3a22, hat: 'paeraengi', beard: 'none', hold: 'staff', back: 'bundle', extra: ['leaf'] },       // 단풍길 산책형 유람객
  { robe: 0xb8b2a0, sash: 0x5a5040, hat: 'satgat', beard: 'short', hold: 'rod', back: 'none', extra: ['cape'] },              // 나룻배 물안개형 어부
  { robe: 0xe8eedf, sash: 0x5a7ab0, hat: 'braid', beard: 'none', hold: 'lantern', back: 'none', extra: [] },                 // 반딧불 여름밤형 몽상가
  { robe: 0x45484e, sash: 0x8a7a5a, hat: 'fur', beard: 'long', hold: 'gnarled', back: 'none', extra: ['collar'] },             // 눈 덮인 솔숲형 고수
];

const lam = (c: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function m(g: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }
const tube = (pts: number[][], r: number, seg = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, 5);

export type Parts = { head: THREE.Group; body: THREE.Group; staff: THREE.Group; hand: THREE.Group; robeMat: THREE.MeshLambertMaterial; sashMat: THREE.MeshLambertMaterial; gat: THREE.Object3D[]; beard: THREE.Mesh };

/** dress a freshly built figure for a type (head local: face toward +z, top of the head at y ≈ .31) */
export function dress(p: Parts, ty: number, cute = false) {
  const c = COSTUMES[ty]; if (!c) return;
  p.robeMat.color.setHex(c.robe); p.sashMat.color.setHex(c.sash);
  const H = p.head, black = lam(0x17161b), straw = lam(0xc9a86a), wood = lam(0x5a3e2a), hair = lam(0x1d1a1e);
  // ---- head
  if (c.hat !== 'gat') for (const o of p.gat) o.visible = false;
  if (c.hat === 'satgat') { m(new THREE.ConeGeometry(.44, .24, 22, 1, true), lam(0xc9a86a, { side: THREE.DoubleSide }), H, 0, .38, 0); m(new THREE.SphereGeometry(.03, 6, 5), straw, H, 0, .5, 0); }
  if (c.hat === 'jeongja') { for (let i = 0; i < 3; i++) { const t = m(new THREE.CylinderGeometry(.1 - i * .015, .14 - i * .015, .1, 4), black, H, 0, .3 + i * .09, 0); t.rotation.y = Math.PI / 4; t.scale.z = .85; } }
  if (c.hat === 'yugeon') { m(new THREE.BoxGeometry(.25, .2, .23), black, H, 0, .36, -.01); for (const sx of [-1, 1]) m(new THREE.BoxGeometry(.06, .16, .01), black, H, sx * .07, .3, -.13); }
  if (c.hat === 'bokgeon') { const cap = m(new THREE.SphereGeometry(.15, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), black, H, 0, .2, -.01); cap.scale.set(1, 1.15, 1.05); m(new THREE.BoxGeometry(.13, .34, .01), black, H, 0, .1, -.15).rotation.x = .12; }
  if (c.hat === 'nambawi') { m(new THREE.CylinderGeometry(.155, .16, .17, 16, 1, true), lam(0x3a2c3a, { side: THREE.DoubleSide }), H, 0, .26, 0); m(new THREE.TorusGeometry(.157, .035, 6, 18), lam(0xd9d2c4), H, 0, .19, 0).rotation.x = Math.PI / 2; for (const sx of [-1, 1]) m(new THREE.BoxGeometry(.03, .14, .1), lam(0x3a2c3a), H, sx * .15, .14, -.02); }
  if (c.hat === 'paeraengi') { m(new THREE.CylinderGeometry(.3, .3, .012, 22), straw, H, 0, .29, 0); m(new THREE.CylinderGeometry(.11, .13, .11, 14), straw, H, 0, .35, 0); }
  if (c.hat === 'fur') { const f = m(new THREE.SphereGeometry(.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), lam(0x7a6a58), H, 0, .2, 0); f.scale.set(1.05, 1.15, 1.05); m(new THREE.TorusGeometry(.165, .04, 6, 18), lam(0xb8ac98), H, 0, .21, 0).rotation.x = Math.PI / 2; }
  if (c.hat === 'topknot') { m(new THREE.SphereGeometry(.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, H, 0, .19, -.01); m(new THREE.SphereGeometry(.05, 8, 6), hair, H, 0, .33, -.02); m(new THREE.CylinderGeometry(.137, .137, .03, 16), lam(0x2a2a2e), H, 0, .22, 0); }
  if (c.hat === 'loose' || c.hat === 'braid') {
    m(new THREE.SphereGeometry(.138, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), hair, H, 0, .18, -.01).scale.set(1, 1.08, 1);
    if (c.hat === 'loose') {
      // long hair let down over the back and shoulders, a few strands loose in front
      const back = m(new THREE.CylinderGeometry(.13, .19, .55, 12, 1, true, Math.PI * .5, Math.PI), lam(0x1d1a1e, { side: THREE.DoubleSide }), H, 0, -.05, -.02); back.scale.z = .8;
      for (const sx of [-1, 1]) m(tube([[sx * .1, .2, .08], [sx * .13, .05, .08], [sx * .14, -.12, .06]], .015, 6), hair, H);
    } else {
      // a single braid down the back, tied with a red 댕기
      for (let i = 0; i < 7; i++) m(new THREE.SphereGeometry(.035 - i * .002, 6, 5), hair, H, 0, .12 - i * .07, -.14 - i * .01);
      m(new THREE.BoxGeometry(.06, .18, .01), lam(0xb3262b), H, 0, -.42, -.21);
    }
  }
  if (c.beard === 'none') p.beard.visible = false;
  if (c.beard === 'long') { p.beard.visible = false; if (cute) m(new THREE.SphereGeometry(.06, 10, 8), lam(0xf2eee6), H, 0, .06, .11).scale.set(1, 1.25, .7); else m(new THREE.ConeGeometry(.06, .34, 7), lam(0xe8e4dc), H, 0, -.09, .11).rotation.x = Math.PI - .15; }
  if (cute && c.beard === 'short') p.beard.visible = false;   // the small round faces stay clean
  // ---- in the hand (the staff group swings with the walk; the hand group follows the right arm)
  if (c.hold !== 'staff') p.staff.clear();
  if (c.hold === 'gnarled') { m(tube([[0, -.77, 0], [.03, -.3, .02], [-.02, .1, -.02], [.04, .5, .03], [-.03, .82, 0], [.05, .9, .05]], .026, 20), lam(0x3e2a1e), p.staff); }
  if (c.hold === 'rod') { const r = m(new THREE.CylinderGeometry(.01, .02, 2.7, 5), lam(0x6a5a3a), p.staff, 0, .5, -.3); r.rotation.x = -.45; m(tube([[0, 1.72, -.88], [0, 1.0, -1.0], [0, .2, -1.05]], .003, 6), lam(0xd9d2c4), p.staff); }
  if (c.hold === 'umbrella') {
    const u = new THREE.Group(); u.rotation.z = .2; u.position.set(-.05, 0, 0); p.staff.add(u);
    if (cute) { u.position.set(-.25, .75, 0); u.scale.setScalar(1.25); }   // held up over the big head
    m(new THREE.CylinderGeometry(.012, .012, 1.5, 5), wood, u, 0, .1, 0);
    const can = m(new THREE.ConeGeometry(.62, .22, 18, 1, true), lam(0xd9b46a, { side: THREE.DoubleSide }), u, 0, .9, 0);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; m(tube([[0, 1.01, 0], [Math.sin(a) * .6, .79, Math.cos(a) * .6]], .006, 2), lam(0x6a4a2a), u); }
    void can;
  }
  if (c.hold === 'lantern') {
    const s = new THREE.Group(); s.rotation.x = .75; s.position.y = .05; p.staff.add(s);
    m(new THREE.CylinderGeometry(.012, .012, 1, 5), wood, s, 0, .5, 0);
    const l = new THREE.Group(); l.position.set(0, 1.0, 0); s.add(l); l.rotation.x = -.75;
    m(new THREE.CylinderGeometry(.006, .006, .14, 4), lam(0x2a2420), l, 0, -.07, 0);
    m(new THREE.CylinderGeometry(.09, .09, .2, 10), lam(0xc23b33, { emissive: 0x7a2a10 }), l, 0, -.25, 0);
    for (const y of [-.14, -.36]) m(new THREE.CylinderGeometry(.095, .095, .03, 10), lam(0x2f4f9a), l, 0, y, 0);
  }
  if (c.hold === 'plum') {
    const g = new THREE.Group(); g.rotation.set(-.5, 0, .3); g.scale.setScalar(1.6); p.hand.add(g);
    m(tube([[0, 0, 0], [.02, .2, 0], [-.04, .38, .02], [.03, .5, 0]], .01, 8), lam(0x3a2a20), g); m(tube([[.02, .2, 0], [.12, .3, .02]], .007, 4), lam(0x3a2a20), g);
    for (const [x, y] of [[.02, .24], [-.04, .4], [.04, .5], [.12, .31], [-.02, .32], [.08, .27]]) m(new THREE.SphereGeometry(.024, 6, 5), lam(0xc8323c), g, x, y, .01);
  }
  if (c.hold === 'fan') {
    const fan = m(new THREE.CircleGeometry(.3, 12, Math.PI * .2, Math.PI * .6), lam(0xf0e8d4, { side: THREE.DoubleSide }), p.hand, 0, .02, .03);
    fan.rotation.set(-.3, .2, 0);
    for (let i = 0; i < 5; i++) { const a = Math.PI * (.2 + i * .15); m(new THREE.BoxGeometry(.006, .3, .006), lam(0x5a3e2a), p.hand, Math.cos(a) * .15, .02 + Math.sin(a) * .15, .035).rotation.z = a - Math.PI / 2; }
  }
  if (c.hold === 'brush') { const b = m(new THREE.CylinderGeometry(.012, .014, .36, 6), lam(0x6a4a2a), p.hand, 0, .14, .02); b.rotation.x = -.2; m(new THREE.ConeGeometry(.025, .07, 6), black, p.hand, 0, .35, -.02).rotation.x = -.2; }
  // ---- on the back
  if (c.back === 'bundle') { m(new THREE.BoxGeometry(.32, .24, .16), lam(0xb59a6a), p.body, 0, 1.0, -.27).rotation.z = .1; m(new THREE.TorusGeometry(.26, .018, 4, 16), lam(0x8a7050), p.body, 0, 1.1, -.05).rotation.set(Math.PI / 2 - .3, 0, .5); }
  if (c.back === 'zither') { const z = m(new THREE.BoxGeometry(1.25, .05, .18), lam(0x5a3a26), p.body, 0, 1.0, -.26); z.rotation.set(Math.PI / 2, 0, .95); }
  // ---- touches
  if (c.extra.includes('reed')) {
    const g = new THREE.Group(); p.head.add(g); if (cute) { g.scale.setScalar(.5); g.position.set(.02, .065, .065); }   // a short blade from the corner of the mouth
    const r = m(new THREE.CylinderGeometry(.008, .01, .5, 4), lam(0xb8a060), g, .14, .12, .14); r.rotation.set(.2, 0, -1.2); m(new THREE.ConeGeometry(.04, .14, 5), lam(0xd8c890), g, .37, .2, .18).rotation.z = -1.2;
  }
  if (c.extra.includes('cape')) { const cp = m(new THREE.ConeGeometry(.44, .72, 16, 1, true), lam(0x9a8458, { side: THREE.DoubleSide }), p.body, 0, 1.0, -.01); cp.scale.z = .9; }
  if (c.extra.includes('scarf')) { for (const [o, w] of [[0, .025], [.06, .02]] as const) m(tube([[o, 1.28, -.12], [o + .05, 1.15, -.35], [o - .02, 1.05, -.62], [o + .06, .98, -.86]], w, 10), p.sashMat, p.body); }
  if (c.extra.includes('gourd')) { m(new THREE.SphereGeometry(.075, 10, 8), lam(0xb8783a), p.body, -.24, .9, .08); m(new THREE.SphereGeometry(.05, 10, 8), lam(0xb8783a), p.body, -.24, 1.0, .08); }
  if (c.extra.includes('collar')) m(new THREE.TorusGeometry(.17, .065, 8, 20), lam(0xc8c0b0), p.body, 0, 1.3, 0).rotation.x = Math.PI / 2;
  if (c.extra.includes('leaf')) { const lf = m(new THREE.CircleGeometry(.06, 5), lam(0xc4402a, { side: THREE.DoubleSide }), p.head, .08, .42, .06); lf.rotation.set(-.4, .3, .5); }
}
