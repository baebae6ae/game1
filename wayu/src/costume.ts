// What each 쉼 유형 wears over the ink traveller's robe: its colours, a hat (a 갓, or a traveller's hat in straw), a beard,
// something in the hand, something on the back, a few touches. The 한량 lets his hair down and chews a reed; the 어부 wears
// a straw cape and carries a rod; the 서생 walks under an oiled-paper umbrella; and so on.
import * as THREE from 'three';

type Hat = 'gat' | 'satgat' | 'paeraengi';
type Hair = 'up' | 'loose' | 'braid';
type Hold = 'staff' | 'gnarled' | 'rod' | 'umbrella' | 'lantern' | 'plum' | 'fan' | 'brush';
type Back = 'none' | 'bundle' | 'zither';
type Extra = 'reed' | 'cape' | 'scarf' | 'gourd' | 'collar' | 'leaf';
export type Costume = { robe: number; sash: number; hat: Hat; hair?: Hair; beard: 'none' | 'short' | 'long'; hold: Hold; back: Back; extra: Extra[] };

/** by type id (see types.ts) */
export const COSTUMES: Costume[] = [
  { robe: 0xd4d6cf, sash: 0x5a6a7a, hat: 'satgat', beard: 'short', hold: 'staff', back: 'bundle', extra: [] },                 // 0 나그네
  { robe: 0xf2efe6, sash: 0x8a8a8a, hat: 'gat', beard: 'long', hold: 'staff', back: 'zither', extra: [] },                // 1 은자
  { robe: 0xe9c9cf, sash: 0x4f8a7a, hat: 'gat', hair: 'loose', beard: 'none', hold: 'fan', back: 'none', extra: ['reed'] },                // 2 한량
  { robe: 0xdfe6ea, sash: 0x3f4a7a, hat: 'gat', beard: 'short', hold: 'brush', back: 'none', extra: ['scarf'] },           // 3 시인
  { robe: 0x50648a, sash: 0xe8e2d0, hat: 'gat', beard: 'short', hold: 'staff', back: 'none', extra: [] },                     // 4 선비
  { robe: 0xd9b48a, sash: 0x8a3a2a, hat: 'gat', beard: 'none', hold: 'staff', back: 'none', extra: ['gourd'] },           // 5 이야기꾼
  { robe: 0xf0e6e6, sash: 0xb3262b, hat: 'gat', beard: 'none', hold: 'plum', back: 'none', extra: [] },                  // 6 주인장
  { robe: 0xe6e1d2, sash: 0x2f3f5a, hat: 'gat', beard: 'none', hold: 'umbrella', back: 'none', extra: [] },               // 7 서생
  { robe: 0xc7955a, sash: 0x6a3a22, hat: 'paeraengi', beard: 'none', hold: 'staff', back: 'bundle', extra: ['leaf'] },       // 8 유람객
  { robe: 0xb8b2a0, sash: 0x5a5040, hat: 'satgat', beard: 'short', hold: 'rod', back: 'none', extra: ['cape'] },              // 9 어부
  { robe: 0xe8eedf, sash: 0x5a7ab0, hat: 'gat', hair: 'braid', beard: 'none', hold: 'lantern', back: 'none', extra: [] },                 // 10 몽상가
  { robe: 0x45484e, sash: 0x8a7a5a, hat: 'gat', beard: 'long', hold: 'gnarled', back: 'none', extra: ['collar'] },             // 11 고수
];

type Thing = (g: THREE.BufferGeometry, c: number | THREE.Material, p: THREE.Object3D, x?: number, y?: number, z?: number) => THREE.Mesh;
const tube = (pts: number[][], r: number, seg = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, 6);

/** what to hang them on. head: the face looks along +z, a ball of radius .13 centred at y .17; back: from the feet up, in
 *  metres (shoulders at .85, belt at .55); staff: stands at the right hand; hand: where the right sleeve ends; hat: its brim at y 0 */
export type Parts = { thing: Thing; head: THREE.Object3D; back: THREE.Object3D; staff: THREE.Object3D; hand: THREE.Object3D; hat: THREE.Object3D };
export function dress(c: Costume, p: Parts) {
  const m = p.thing, hair = 0x2e2629;
  if (c.hair === 'loose') { const b = m(new THREE.CylinderGeometry(.118, .15, .30, 18, 4, true, Math.PI * .5, Math.PI), hair, p.head, 0, .05, -.015); b.scale.z = .9; }   // let down: it falls behind to the shoulders
  if (c.hair === 'braid') { for (let i = 0; i < 7; i++) m(new THREE.SphereGeometry(.031 - i * .0022, 10, 8), hair, p.head, 0, .09 - i * .042, -.135 - i * .004); m(new THREE.BoxGeometry(.05, .1, .008), 0xc0332e, p.head, 0, -.225, -.165); }   // a braid, tied with a red 댕기
  // ---- in the hand
  if (c.hold === 'staff') { m(new THREE.CylinderGeometry(.022, .028, 1.55, 8), 0x5a3e2a, p.staff); m(new THREE.SphereGeometry(.045, 10, 8), 0x5a3e2a, p.staff, 0, .78, 0); }
  if (c.hold === 'gnarled') m(tube([[0, -.77, 0], [.03, -.3, .02], [-.02, .1, -.02], [.04, .5, .03], [-.03, .82, 0], [.05, .9, .05]], .03, 24), 0x3e2a1e, p.staff);
  if (c.hold === 'rod') { m(new THREE.CylinderGeometry(.008, .02, 2.5, 6), 0x6a5a3a, p.staff, 0, .5, -.3).rotation.x = -.45; m(tube([[0, 1.62, -.84], [0, 1.0, -.95], [0, .2, -1.0]], .003, 6), 0x8a8578, p.staff); }
  if (c.hold === 'umbrella') {   // held up and tipped over the shoulder
    const u = new THREE.Group(); u.position.set(-.16, .72, -.06); u.rotation.z = .24; u.scale.setScalar(1.25); p.staff.add(u);
    m(new THREE.CylinderGeometry(.012, .012, 1.5, 6), 0x5a3e2a, u, 0, .1, 0); m(new THREE.ConeGeometry(.62, .22, 24, 1, true), 0xdcb96f, u, 0, .9, 0);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; m(tube([[0, 1.015, 0], [Math.sin(a) * .6, .795, Math.cos(a) * .6]], .006, 2), 0x6a4a2a, u); }
  }
  if (c.hold === 'lantern') {
    const s = new THREE.Group(); s.rotation.x = .75; s.position.set(-.05, .36, -.02); p.staff.add(s); m(new THREE.CylinderGeometry(.012, .012, 1, 6), 0x5a3e2a, s, 0, .5, 0);
    const l = new THREE.Group(); l.position.set(0, 1.0, 0); l.rotation.x = -.75; s.add(l); m(new THREE.CylinderGeometry(.006, .006, .14, 5), 0x2a2420, l, 0, -.07, 0);
    m(new THREE.CylinderGeometry(.09, .09, .2, 14), 0xd8553f, l, 0, -.25, 0); for (const y of [-.14, -.36]) m(new THREE.CylinderGeometry(.095, .095, .03, 14), 0x2f4f9a, l, 0, y, 0);
  }
  if (c.hold === 'plum') {
    const g = new THREE.Group(); g.rotation.set(.35, 0, .2); g.scale.setScalar(1.1); p.hand.add(g); m(tube([[0, 0, 0], [.02, .2, 0], [-.04, .38, .02], [.03, .5, 0]], .01, 10), 0x3a2a20, g); m(tube([[.02, .2, 0], [.12, .3, .02]], .007, 4), 0x3a2a20, g);
    for (const [x, y] of [[.02, .24], [-.04, .4], [.04, .5], [.12, .31], [-.02, .32], [.08, .27]]) m(new THREE.SphereGeometry(.024, 8, 6), 0xd0424a, g, x, y, .01);
  }
  if (c.hold === 'fan') {
    const g = new THREE.Group(); g.position.set(0, .02, .03); g.rotation.set(-.3, .2, 0); g.scale.setScalar(.8); p.hand.add(g); m(new THREE.CircleGeometry(.3, 18, Math.PI * .2, Math.PI * .6), 0xf0e8d4, g);
    for (let i = 0; i < 5; i++) { const a = Math.PI * (.2 + i * .15); m(new THREE.BoxGeometry(.006, .3, .006), 0x5a3e2a, g, Math.cos(a) * .15, Math.sin(a) * .15, .005).rotation.z = a - Math.PI / 2; }
  }
  if (c.hold === 'brush') { const g = new THREE.Group(); g.rotation.x = .2; g.position.set(0, .02, .02); p.hand.add(g); m(new THREE.CylinderGeometry(.011, .013, .32, 8), 0x6a4a2a, g, 0, .1, 0); m(new THREE.ConeGeometry(.022, .065, 8), 0x1b1820, g, 0, .29, 0); }
  // ---- on the back, over the shoulders, at the belt
  if (c.back === 'bundle') { const b = m(new THREE.SphereGeometry(.15, 16, 12), 0xb59a6a, p.back, 0, .66, -.215); b.scale.set(1, .72, .62); b.rotation.z = .1; m(new THREE.TorusGeometry(.175, .012, 6, 28), 0x8a7050, p.back, 0, .72, -.035).rotation.set(Math.PI / 2 - .3, 0, .5); m(new THREE.SphereGeometry(.03, 8, 6), 0x9c8256, p.back, .02, .775, -.235); }
  if (c.back === 'zither') m(new THREE.BoxGeometry(.86, .035, .13), 0x5a3a26, p.back, 0, .66, -.2).rotation.set(Math.PI / 2, 0, .95);
  if (c.extra.includes('cape')) { const cp = m(new THREE.CylinderGeometry(.115, .33, .43, 24, 4, true), 0xa9935f, p.back, 0, .665, .01); cp.scale.z = 1.05; }
  if (c.extra.includes('scarf')) for (const [o, w] of [[0, .02], [.05, .015]]) m(tube([[o, .87, -.1], [o + .04, .79, -.24], [o - .02, .72, -.42], [o + .05, .67, -.58]], w, 14), c.sash, p.back);
  if (c.extra.includes('gourd')) { m(new THREE.SphereGeometry(.055, 12, 10), 0xb8783a, p.back, -.12, .49, .14); m(new THREE.SphereGeometry(.036, 12, 10), 0xb8783a, p.back, -.12, .56, .14); }
  if (c.extra.includes('collar')) m(new THREE.TorusGeometry(.115, .045, 10, 28), 0xcfc7b6, p.back, 0, .845, 0).rotation.x = Math.PI / 2;
  // ---- small touches
  if (c.extra.includes('reed')) { m(new THREE.CylinderGeometry(.003, .004, .13, 5), 0xa08c50, p.head, .075, .100, .118).rotation.set(0, -.35, 1.75); m(new THREE.ConeGeometry(.012, .045, 6), 0xcfbf86, p.head, .145, .09, .094).rotation.z = 1.75; }
  if (c.extra.includes('leaf')) { const lf = m(new THREE.CircleGeometry(.045, 5), 0xc4402a, p.hat, .09, .075, .09); lf.rotation.set(-.3, .6, .5); }
}
