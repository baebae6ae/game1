// The walker: a small scholar in a white 도포 and a horsehair 갓, leaning on a staff, the figure who always
// crosses the bridge in a landscape painting. Walks, sits, and rows the little boat on the lake.
import * as THREE from 'three';
import { floorY, walkable, floatable, WATER_Y, SPOT, groundY } from './terrain';
import { blockers, boatMesh } from './world';
import { damp, angDiff, clamp, TAU } from './util';
import { dress, cuteHead } from './costume';

const lam = (c: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }

/** robe and sash colours a walker can wear (others on the highland each pick one) */
export const ROBES = [0xeeeae0, 0xd9e4e0, 0xe6dcc6, 0xdde2ea, 0xe8dade, 0xdfe6d2];
export const SASHES = [0x6d7f9a, 0x8a4a3c, 0x4f6f5a, 0x6a5a7a, 0x9a7a3a, 0x3f4a5a];
/** the small figures (a big round head with dot eyes and pink cheeks, a short body with arms and legs): the look of everyone */
export const CUTE = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('classic'));   // ?classic shows the old tall figures
/** how high above the feet the head, the name tag and a speech bubble sit, for whichever figure is in use */
export const FIG = CUTE ? { head: .95, tag: 1.42, bubble: 1.56, sitDrop: .28, cam: .66 } : { head: 1.45, tag: 1.95, bubble: 2.1, sitDrop: .5, cam: 1 };
/** ty: the 쉼 유형 (0..11) whose costume to wear, or -1 / undefined for the plain white 도포 and 갓 */
export type Look = { robe: number; sash: number; ty?: number };

export function figure(look: Look = { robe: 0, sash: 0 }) {
  if (CUTE) return cuteFigure(look);
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head);
  const robe = lam(ROBES[look.robe % ROBES.length]), sash = lam(SASHES[look.sash % SASHES.length]), skin = lam(0xe0c4a0), hat = lam(0x15141a, { transparent: true, opacity: .9 }), wood = lam(0x5a3e2a);
  const prof = [[.001, 0], [.36, 0], [.33, .3], [.27, .7], [.22, 1.05], [.24, 1.18], [.2, 1.3], [.08, 1.36], [.001, 1.37]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(prof, 14), robe, body);
  mesh(new THREE.CylinderGeometry(.235, .235, .07, 14), sash, body, 0, 1.02, 0);
  // sleeves hang wide, as 도포 sleeves do; each arm pivots at the shoulder
  const sleeve = new THREE.CylinderGeometry(.08, .17, .6, 8); sleeve.translate(0, -.3, 0);
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-.25, 1.22, 0); armR.position.set(.25, 1.22, .02); body.add(armL, armR);
  mesh(sleeve, robe, armL).rotation.z = -.18; mesh(sleeve, robe, armR).rotation.z = .2;
  mesh(new THREE.SphereGeometry(.045, 8, 6), skin, armR, .06, -.6, .02); mesh(new THREE.SphereGeometry(.045, 8, 6), skin, armL, -.06, -.6, .02);
  // things held in the right hand: a teacup, a brush, a bite of food
  const hand = new THREE.Group(); hand.position.set(.07, -.64, .06); armR.add(hand);
  const cup = mesh(new THREE.CylinderGeometry(.045, .03, .05, 10), lam(0xe8e4da), hand); cup.visible = false;
  const brush = mesh(new THREE.CylinderGeometry(.008, .012, .22, 5), lam(0x4a2a1a), hand, 0, .05, 0); brush.visible = false;
  const food = mesh(new THREE.SphereGeometry(.055, 8, 6), lam(0x9a6a3a), hand); food.visible = false;
  head.position.y = 1.36;
  mesh(new THREE.CylinderGeometry(.06, .07, .08, 8), skin, head, 0, .03, 0);
  mesh(new THREE.SphereGeometry(.13, 14, 10), skin, head, 0, .17, 0).scale.set(1, 1.08, 1);
  const beard = mesh(new THREE.ConeGeometry(.05, .12, 6), lam(0x2a2626), head, 0, .03, .1); beard.rotation.x = Math.PI;
  const gat = [mesh(new THREE.CylinderGeometry(.4, .4, .012, 28), hat, head, 0, .27, 0), mesh(new THREE.CylinderGeometry(.1, .12, .19, 16), hat, head, 0, .36, 0)];
  const staff = new THREE.Group(); staff.position.set(.38, .72, .12); body.add(staff);
  mesh(new THREE.CylinderGeometry(.018, .024, 1.55, 6), wood, staff, 0, 0, 0);
  mesh(new THREE.SphereGeometry(.04, 6, 5), wood, staff, 0, .78, 0);
  // things set down in front of the sitter: a 거문고 across the lap, an open book, paper and ink, a tea tray
  const props = new THREE.Group(); root.add(props);
  const zither = new THREE.Group(); props.add(zither); zither.position.set(0, .32, .34); zither.rotation.set(0, .35, -.08);
  mesh(new THREE.BoxGeometry(1.5, .07, .22), lam(0x5a3a26), zither);
  for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(1.4, .006, .006), lam(0xe8dcc0), zither, 0, .04, -.08 + i * .032);
  const book = new THREE.Group(); props.add(book); book.position.set(0, .52, .3); book.rotation.x = -.7;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.16, .01, .22), lam(0xf2ecdf), book, sx * .08, 0, 0).rotation.z = sx * .18;
  mesh(new THREE.BoxGeometry(.33, .006, .23), lam(0x2f4f6a), book, 0, -.01, 0);
  const paper = new THREE.Group(); props.add(paper); paper.position.set(0, .03, .62);
  mesh(new THREE.BoxGeometry(.55, .005, .75), lam(0xf4efe3), paper); mesh(new THREE.CylinderGeometry(.05, .05, .03, 10), lam(0x1b1820), paper, .38, .01, .2);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(.018, .006, .5), lam(0x1b1820), paper, .16 - i * .1, .004, -.05);
  const tray = new THREE.Group(); props.add(tray); tray.position.set(.42, .05, .42);
  mesh(new THREE.CylinderGeometry(.22, .22, .04, 16), lam(0x6a3a26), tray); mesh(new THREE.SphereGeometry(.09, 10, 8), lam(0xd9d2c4), tray, 0, .1, 0).scale.set(1, .9, 1);
  mesh(new THREE.CylinderGeometry(.015, .02, .1, 6), lam(0xd9d2c4), tray, .09, .13, 0).rotation.z = -1;
  for (const p of [zither, book, paper, tray]) p.visible = false;
  if (look.ty !== undefined && look.ty >= 0) dress({ head, body, staff, hand, robeMat: robe, sashMat: sash, gat, beard }, look.ty);
  return { root, body, head, armL, armR, staff, cup, brush, food, zither, book, paper, tray, hs: 1, staffY: .72, bodyY: 0, legs: [] as THREE.Group[], squash: 1, sitDrop: .02 };
}
/** The same scholar, small and round: a head twice the size on a short plump robe, stubby sleeves, two dot eyes and
 *  pink cheeks. The head keeps its own units (hats and hair from costume.ts fit it unchanged) and is drawn at twice the
 *  scale; things worn on the body go on a frame squashed to the short body. */
function cuteFigure(look: Look) {
  // root → legs (at the hips) and body (torso, arms, head); the body's origin is the hip, HIP above the ground
  const HIP = .27;
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head); body.position.y = HIP;
  const robe = lam(ROBES[look.robe % ROBES.length]), sash = lam(SASHES[look.sash % SASHES.length]), skin = lam(0xf0d6b8, { emissive: 0x6b5a48 }), hat = lam(0x15141a, { transparent: true, opacity: .9 }), wood = lam(0x5a3e2a);
  const trousers = lam(0xe9e4d8), shoe = lam(0x2a2628);
  // legs: short trousers and little black shoes, each swinging from the hip
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * .085, HIP, 0); root.add(g); legs.push(g);
    mesh(new THREE.CapsuleGeometry(.062, .15, 4, 8), trousers, g, 0, -.13, 0);
    const sh = mesh(new THREE.SphereGeometry(.07, 10, 8), shoe, g, 0, -.245, .03); sh.scale.set(.95, .6, 1.35);
  }
  // the 도포: narrow at the shoulders, flaring to a hem above the knee
  const prof = [[.001, -.13], [.235, -.13], [.22, -.02], [.185, .14], [.168, .27], [.15, .36], [.1, .41], [.001, .42]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(prof, 18), robe, body);
  mesh(new THREE.CylinderGeometry(.19, .198, .045, 18), sash, body, 0, .12, 0);
  const collar = mesh(new THREE.TorusGeometry(.085, .018, 5, 16, Math.PI * 1.1), lam(0xf4f0e6), body, 0, .39, .02); collar.rotation.set(Math.PI / 2 - .25, 0, Math.PI * .95); collar.castShadow = false;
  // arms: a sleeve each, hanging from the shoulder, a small hand at the end
  const sleeve = new THREE.CapsuleGeometry(.058, .17, 4, 8); sleeve.translate(0, -.13, 0);
  const cuff = new THREE.CylinderGeometry(.075, .065, .07, 10); cuff.translate(0, -.25, 0);
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-.17, .35, 0); armR.position.set(.17, .35, .01); body.add(armL, armR);
  for (const [a, sx] of [[armL, -1], [armR, 1]] as const) { const g = new THREE.Group(); g.rotation.z = sx * .28; a.add(g); mesh(sleeve, robe, g); mesh(cuff, robe, g); mesh(new THREE.SphereGeometry(.048, 10, 8), skin, g, 0, -.31, .01); }
  const hand = new THREE.Group(); hand.position.set(.09, -.3, .04); armR.add(hand);
  const cup = mesh(new THREE.CylinderGeometry(.055, .042, .065, 10), lam(0xe8e4da), hand); cup.visible = false;
  const brush = mesh(new THREE.CylinderGeometry(.011, .015, .2, 5), lam(0x4a2a1a), hand, 0, .06, 0); brush.visible = false;
  const food = mesh(new THREE.SphereGeometry(.065, 8, 6), lam(0x9a6a3a), hand); food.visible = false;
  // the head: hats and hair from costume.ts are made for these units and grow with the head
  head.position.y = .4; head.scale.setScalar(2);
  mesh(new THREE.CylinderGeometry(.03, .035, .04, 8), skin, head, 0, .02, 0);
  mesh(new THREE.SphereGeometry(.13, 18, 14), skin, head, 0, .17, 0).scale.set(1.04, 1, 1);
  const eye = new THREE.SphereGeometry(.018, 10, 8), ink = lam(0x1b1820), shine = lam(0xffffff, { emissive: 0x888888 });
  for (const sx of [-1, 1]) {
    mesh(eye, ink, head, sx * .05, .16, .121).scale.set(1, 1.2, .55);
    mesh(new THREE.SphereGeometry(.0055, 6, 5), shine, head, sx * .05 + .005, .168, .131).castShadow = false;   // a glint
    const ch = mesh(new THREE.CircleGeometry(.026, 14), lam(0xf2a59c), head, sx * .084, .128, .112); ch.rotation.y = sx * .6; ch.castShadow = false;
  }
  const mouth = mesh(new THREE.TorusGeometry(.013, .0038, 4, 10, Math.PI), ink, head, 0, .127, .128); mouth.rotation.z = Math.PI; mouth.castShadow = false;
  const beard = mesh(new THREE.SphereGeometry(.035, 8, 6), lam(0x2a2626), head, 0, .07, .1); beard.visible = false;
  const gat: THREE.Object3D[] = [];
  if (look.ty === undefined || look.ty < 0) cuteHead(head, 'plain');   // the plain scholar: hair and a small 갓
  void hat;
  const staff = new THREE.Group(); staff.position.set(.27, .02, .08); staff.scale.setScalar(.55); body.add(staff);
  mesh(new THREE.CylinderGeometry(.03, .036, 1.55, 6), wood, staff, 0, 0, 0);
  mesh(new THREE.SphereGeometry(.06, 8, 6), wood, staff, 0, .78, 0);
  const props = new THREE.Group(); props.scale.setScalar(.7); props.position.set(0, -.04, .12); root.add(props);
  const zither = new THREE.Group(); props.add(zither); zither.position.set(0, .32, .34); zither.rotation.set(0, .35, -.08);
  mesh(new THREE.BoxGeometry(1.5, .07, .22), lam(0x5a3a26), zither);
  for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(1.4, .006, .006), lam(0xe8dcc0), zither, 0, .04, -.08 + i * .032);
  const book = new THREE.Group(); props.add(book); book.position.set(0, .52, .3); book.rotation.x = -.7;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.16, .01, .22), lam(0xf2ecdf), book, sx * .08, 0, 0).rotation.z = sx * .18;
  mesh(new THREE.BoxGeometry(.33, .006, .23), lam(0x2f4f6a), book, 0, -.01, 0);
  const paper = new THREE.Group(); props.add(paper); paper.position.set(0, .03, .62);
  mesh(new THREE.BoxGeometry(.55, .005, .75), lam(0xf4efe3), paper); mesh(new THREE.CylinderGeometry(.05, .05, .03, 10), lam(0x1b1820), paper, .38, .01, .2);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(.018, .006, .5), lam(0x1b1820), paper, .16 - i * .1, .004, -.05);
  const tray = new THREE.Group(); props.add(tray); tray.position.set(.42, .05, .42);
  mesh(new THREE.CylinderGeometry(.22, .22, .04, 16), lam(0x6a3a26), tray); mesh(new THREE.SphereGeometry(.09, 10, 8), lam(0xd9d2c4), tray, 0, .1, 0).scale.set(1, .9, 1);
  mesh(new THREE.CylinderGeometry(.015, .02, .1, 6), lam(0xd9d2c4), tray, .09, .13, 0).rotation.z = -1;
  for (const p of [zither, book, paper, tray]) p.visible = false;
  // what the costumes hang on the body (a bundle, a cape, a collar...) goes on a frame fitted to the small torso
  const frame = new THREE.Group(); frame.scale.set(.7, .5, .7); frame.position.y = -.27; body.add(frame);
  if (look.ty !== undefined && look.ty >= 0) dress({ head, body: frame, staff, hand, robeMat: robe, sashMat: sash, gat, beard }, look.ty, true);
  return { root, body, head, armL, armR, staff, cup, brush, food, zither, book, paper, tray, hs: 2, staffY: .02, bodyY: HIP, legs, squash: .2, sitDrop: HIP - .07 };
}
export type Act = 'look' | 'tea' | 'zither' | 'poem' | 'book' | 'nap';
export const ACTS: Act[] = ['look', 'tea', 'zither', 'poem', 'book', 'nap'];
export type Mode = 'walk' | 'sit' | 'boat';
export type Emote = 'bow' | 'wave' | 'nod';
export type Figure = ReturnType<typeof figure>;
/** everything a figure's pose depends on: the walker's own state, or what the network says about someone else */
export type PoseState = { pos: THREE.Vector3; yaw: number; mode: Mode; act: Act; vel: number; phase: number; sitK: number; napK: number; eatT: number; emote: Emote | null; emoteT: number };
export const EMOTE_TIME = 1.8;

/** set a figure's pose: walking sway, sitting and its pastimes, a nap, eating, and the greetings (읍, a wave, a nod) */
export function pose(f: Figure, s: PoseState, dt: number, t: number) {
  const walkK = s.mode === 'walk' ? clamp(s.vel / 2.1, 0, 1.6) : 0, sw = Math.sin(s.phase);
  f.root.position.copy(s.pos); f.root.rotation.y = s.yaw;
  const q = f.squash;
  f.body.position.y = f.bodyY + Math.abs(Math.cos(s.phase)) * .045 * walkK - s.sitK * f.sitDrop;
  f.body.scale.set(1 + s.sitK * .32 * q, 1 - s.sitK * .44 * q, 1 + s.sitK * .32 * q);
  f.head.scale.set(f.hs / f.body.scale.x, f.hs / f.body.scale.y, f.hs / f.body.scale.z);
  // legs (the small figures show theirs): stride while walking, stretched out in front when sitting
  f.legs.forEach((l, i) => { l.position.y = f.body.position.y; l.rotation.x = (i ? -1 : 1) * sw * .65 * walkK - s.sitK * 1.45; });
  f.body.rotation.z = sw * .03 * walkK;
  let bodyX = .04 * walkK + (s.mode === 'boat' ? Math.sin(s.phase * 3) * .08 : 0);
  // what the hands are doing
  const act = s.mode === 'sit' ? s.act : null; s.eatT = Math.max(0, s.eatT - dt); s.emoteT = Math.max(0, s.emoteT - dt); if (!s.emoteT) s.emote = null;
  let aL = -sw * .35 * walkK, aR = sw * .15 * walkK, headX = 0, headY = s.mode === 'sit' && act === 'look' ? Math.sin(t * .25) * .35 : 0, aRz = 0;
  const sip = (t % 7) < 1.8;
  if (act === 'tea') { aR = sip ? -1.75 : -.5; aL = -.45; headX = sip ? -.15 : .1; }
  else if (act === 'zither') { aR = -.75 + Math.sin(t * 5.3) * .12; aL = -.6 + Math.sin(t * 2.1) * .05; headX = .25; }
  else if (act === 'book') { aR = -1; aL = -1; headX = .38; }
  else if (act === 'poem') { aR = -.85 + Math.sin(t * 2.6) * .1; aL = -.3; headX = .45; }
  else if (act === 'nap') { aR = 0; aL = 0; }
  if (s.eatT > 0) { aR = -1.9 + Math.sin(t * 14) * .08; headX = -.1 + Math.sin(t * 14) * .05; }
  if (s.emote) {
    const k = Math.sin(Math.min(1, (EMOTE_TIME - s.emoteT) / EMOTE_TIME) * Math.PI);   // in and out
    if (s.emote === 'bow') { aL = -1.35; aR = -1.35; bodyX += .55 * k * (s.mode === 'sit' ? .6 : 1); headX = .25 * k; }   // 읍: hands joined before the chest, a deep bow
    else if (s.emote === 'wave') { aR = -2.7; aRz = .35 + Math.sin(t * 9) * .35; }
    else { headX = .45 * Math.max(0, Math.sin((EMOTE_TIME - s.emoteT) * 7)); }
  }
  f.body.rotation.x = damp(f.body.rotation.x, bodyX, 8, dt);
  f.armL.rotation.x = damp(f.armL.rotation.x, aL, 8, dt); f.armR.rotation.x = damp(f.armR.rotation.x, aR, 8, dt); f.armR.rotation.z = damp(f.armR.rotation.z, aRz, 8, dt);
  f.head.rotation.x = damp(f.head.rotation.x, headX, 5, dt); f.head.rotation.y = headY;
  f.cup.visible = act === 'tea'; f.brush.visible = act === 'poem'; f.food.visible = s.eatT > 0;
  f.zither.visible = act === 'zither'; f.book.visible = act === 'book'; f.paper.visible = act === 'poem'; f.tray.visible = act === 'tea';
  // lying back for a nap
  s.napK = damp(s.napK, act === 'nap' ? 1 : 0, 3, dt);
  if (s.napK > .01) { const k = s.napK; f.body.rotation.x = -k * 1.5; f.body.position.y += k * .22 * (f.hs > 1 ? .2 : 1); f.body.position.z = k * .5 * (f.hs > 1 ? .5 : 1); f.body.scale.set(1 + s.sitK * .32 * q * (1 - k), 1 - s.sitK * .44 * q * (1 - k), 1 + s.sitK * .32 * q * (1 - k)); f.head.scale.set(f.hs / f.body.scale.x, f.hs / f.body.scale.y, f.hs / f.body.scale.z); }
  else f.body.position.z = 0;
  f.staff.visible = s.mode !== 'boat' && !(s.emote === 'bow' || s.emote === 'wave'); f.staff.rotation.x = -sw * .25 * walkK - .1; f.staff.position.y = f.staffY - s.sitK * f.staffY * .7; f.staff.rotation.z = s.sitK * 1.2;
}

export function buildWalker(scene: THREE.Scene, look: Look) {
  let f = figure(look); scene.add(f.root);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.45, 20), new THREE.MeshBasicMaterial({ color: 0x1b1820, transparent: true, opacity: .18, depthWrite: false })); blob.rotation.x = -Math.PI / 2; scene.add(blob);
  const boat = boatMesh(); scene.add(boat);
  const home = { x: SPOT.boat.x, z: SPOT.boat.z };
  // find water for the mooring: step toward the lake until it floats
  for (let i = 0; i < 40 && !floatable(home.x, home.z); i++) home.z += .5;
  boat.position.set(home.x, WATER_Y, home.z); boat.rotation.y = -Math.PI / 2;
  const s = {
    pos: new THREE.Vector3(2, 0, 40), yaw: Math.PI, vel: 0, mode: 'walk' as Mode, act: 'look' as Act, eatT: 0, napK: 0, emote: null as Emote | null, emoteT: 0, running: false, slowFor: 0, phase: 0, sitK: 0, step: 0,
    boatYaw: Math.PI / 2, boatV: 0, boatTurn: 0,
  };
  const out = { stepped: false, surface: 'earth' as 'earth' | 'wood' | 'water' | 'stone' };
  function resolve(x: number, z: number) {
    for (let it = 0; it < 2; it++) for (const b of blockers) {
      const dx = x - b.x, dz = z - b.z, rr = b.r + .3, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; x += dx * k; z += dz * k; }
    }
    return [x, z];
  }
  return {
    s, boat, get root() { return f.root; },
    /** move with a camera-relative input (ix right, iz forward), returns footstep info */
    update(dt: number, ix: number, iz: number, run: boolean, camYaw: number, t: number) {
      out.stepped = false;
      const mag = Math.min(1, Math.hypot(ix, iz));
      if (s.mode === 'boat') {
        // A/D turn, W/S row; the boat glides on and slows by itself
        s.boatTurn = damp(s.boatTurn, -ix * .9, 4, dt); s.boatYaw += s.boatTurn * dt;
        s.boatV = damp(s.boatV, iz * 2.6, iz ? 1.2 : .5, dt);
        const nx = boat.position.x + Math.sin(s.boatYaw) * s.boatV * dt, nz = boat.position.z + Math.cos(s.boatYaw) * s.boatV * dt;
        if (floatable(nx, nz)) { boat.position.x = nx; boat.position.z = nz; } else s.boatV *= -.3;
        boat.position.y = WATER_Y + Math.sin(t * 1.3) * .03; boat.rotation.set(Math.sin(t * 1.1) * .03, s.boatYaw - Math.PI / 2, Math.sin(t * .9) * .025);
        s.pos.set(boat.position.x, boat.position.y + .05, boat.position.z); s.yaw = s.boatYaw; s.sitK = damp(s.sitK, 1, 5, dt);
        s.running = false; s.phase += Math.abs(s.boatV) * dt;
      } else if (s.mode === 'sit') {
        s.sitK = damp(s.sitK, 1, 4, dt); s.vel = 0; s.running = false;
      } else {
        s.sitK = damp(s.sitK, 0, 6, dt);
        const sp = mag * (run ? 4.6 : 2.1);
        s.vel = damp(s.vel, sp, 8, dt); s.running = run && mag > .3;
        if (mag > .05) {
          const want = camYaw + Math.PI - Math.atan2(ix, iz);
          s.yaw += angDiff(s.yaw, want) * Math.min(1, dt * 9);
        }
        if (s.vel > .02) {
          const dx = Math.sin(s.yaw) * s.vel * dt, dz = Math.cos(s.yaw) * s.vel * dt;
          let [x, z] = resolve(s.pos.x + dx, s.pos.z + dz);
          if (!walkable(x, z)) { if (walkable(s.pos.x + dx, s.pos.z)) { x = s.pos.x + dx; z = s.pos.z; } else if (walkable(s.pos.x, s.pos.z + dz)) { x = s.pos.x; z = s.pos.z + dz; } else { x = s.pos.x; z = s.pos.z; } }
          s.pos.x = x; s.pos.z = z;
          const before = Math.floor(s.phase / Math.PI); s.phase += s.vel * dt * 3.1; if (Math.floor(s.phase / Math.PI) !== before) out.stepped = true;
        }
        s.pos.y = damp(s.pos.y, floorY(s.pos.x, s.pos.z), 14, dt);
        const g = groundY(s.pos.x, s.pos.z);
        out.surface = s.pos.y > g + .3 ? 'wood' : g < WATER_Y + .25 ? 'water' : 'earth';
      }
      pose(f, s, dt, t);
      blob.position.set(s.pos.x, (s.mode === 'boat' ? WATER_Y : floorY(s.pos.x, s.pos.z)) + .03, s.pos.z); blob.visible = s.mode !== 'boat';
      if (s.mode !== 'boat') { boat.position.y = WATER_Y + Math.sin(t * 1.3) * .03; boat.rotation.x = Math.sin(t * 1.1) * .03; }
      return out;
    },
    sit(a: Act = 'look') { if (s.mode === 'walk' || s.mode === 'sit') { s.mode = 'sit'; s.act = a; } },
    /** change clothes (after the 쉼 유형 test): the figure is rebuilt in place */
    setLook(l: Look) { const old = f; f = figure(l); scene.add(f.root); f.root.position.copy(old.root.position); f.root.rotation.copy(old.root.rotation); scene.remove(old.root); },
    greet(e: Emote) { s.emote = e; s.emoteT = EMOTE_TIME; },
    eat(col: number) { (f.food.material as THREE.MeshLambertMaterial).color.setHex(col); s.eatT = 2.4; },
    stand() { if (s.mode === 'sit') s.mode = 'walk'; },
    /** can a walker standing here step away in a few directions? (guards a remembered spot that has become a trap) */
    free(x: number, z: number) {
      let n = 0;
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, [nx, nz] = resolve(x + Math.sin(a) * 1.2, z + Math.cos(a) * 1.2); if (walkable(nx, nz) && Math.hypot(nx - x, nz - z) > .6) n++; }
      return n >= 3;
    },
    nearBoat() { return s.mode === 'walk' && Math.hypot(s.pos.x - boat.position.x, s.pos.z - boat.position.z) < 3.4; },
    board() { s.mode = 'boat'; s.boatYaw = boat.rotation.y + Math.PI / 2; s.boatV = 0; },
    /** step ashore onto the nearest walkable ground */
    land() {
      for (let r = 1.5; r < 6; r += .5) for (let a = 0; a < TAU; a += TAU / 16) {
        const x = boat.position.x + Math.sin(a) * r, z = boat.position.z + Math.cos(a) * r;
        if (walkable(x, z)) { s.mode = 'walk'; s.pos.set(x, floorY(x, z), z); s.yaw = a; return true; }
      }
      return false;
    },
  };
}
export type Walker = ReturnType<typeof buildWalker>;
