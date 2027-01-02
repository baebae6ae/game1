// Living things: cranes wading in the shallows, deer in the meadow, a turtle sunning on its rock, carp in the lake,
// birds crossing the sky, geese in autumn. Run at the cranes or deer and they leave; walk softly and they stay and look at you.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY, WATER_Y, SPOT, MEADOW, LAKE, walkable, isLake } from './terrain';
import { damp, angDiff, rr, TAU, srand, rnd } from './util';
import { asleep } from './grow';
const CUTE = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('classic'));   // ?classic shows the old tall creatures

const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
function m(g: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }

const coat = new THREE.MeshLambertMaterial({ vertexColors: true });
/** the parts of an animal that do not move on their own, made one: an animal is a handful of things to draw, not forty */
function fuse<T extends { root: THREE.Group }>(a: T): T {
  const own = new Set<unknown>(Object.values(a).flat()), groups: THREE.Object3D[] = []; a.root.traverse(o => { if (!(o instanceof THREE.Mesh)) groups.push(o); });
  for (const p of groups) {
    const ms = p.children.filter((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> => o instanceof THREE.Mesh && !own.has(o) && !o.children.length && o.material instanceof THREE.MeshLambertMaterial && o.material.side === THREE.FrontSide); if (ms.length < 2) continue;
    const gs = ms.map(o => { o.updateMatrix(); const g = o.geometry.clone().applyMatrix4(o.matrix), n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color.clone().add(o.material.emissive); for (let i = 0; i < n; i++) k.toArray(c, i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
    for (const o of ms) { p.remove(o); o.geometry.dispose(); o.material.dispose(); } p.add(new THREE.Mesh(mergeGeometries(gs), coat));
  }
  return a;
}

// ------------------------------------------------------------ the round, small versions (with ?cute): plump bodies, short legs, dot eyes
const dotEyes = (p: THREE.Object3D, x: number, y: number, z: number, r: number, side = false) => {
  const ink = lam(0x1b1820), shine = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x888888 });
  for (const sx of [-1, 1]) {
    const e = m(new THREE.SphereGeometry(r, 8, 6), ink, p, side ? sx * x : sx * x, y, z); e.scale.set(side ? .6 : 1, 1.2, side ? 1 : .6);
    m(new THREE.SphereGeometry(r * .35, 6, 4), shine, p, sx * (x + (side ? r * .5 : r * .2)), y + r * .4, z + (side ? r * .3 : r * .5)).castShadow = false;
  }
};
function cuteCrane() {
  const root = new THREE.Group(), white = lam(0xf6f3ec), black = lam(0x1b1820), red = lam(0xd2403a), leg = lam(0x2a2626);
  m(new THREE.SphereGeometry(.3, 16, 12), white, root, 0, .62, 0).scale.set(.95, .88, 1.15);
  m(new THREE.SphereGeometry(.14, 10, 8), black, root, 0, .66, -.3).scale.set(1, .8, 1.1);   // a black tail puff
  const neck = new THREE.Group(); neck.position.set(0, .74, .2); root.add(neck);
  m(new THREE.CylinderGeometry(.06, .08, .26, 8), black, neck, 0, .12, .02).rotation.x = .2;
  m(new THREE.SphereGeometry(.13, 14, 10), white, neck, 0, .3, .07);
  m(new THREE.SphereGeometry(.07, 10, 8, 0, TAU, 0, Math.PI / 2), red, neck, 0, .38, .06);
  dotEyes(neck, .1, .32, .1, .022, true);
  m(new THREE.ConeGeometry(.03, .16, 6), lam(0x8a8460), neck, 0, .28, .26).rotation.x = Math.PI / 2;
  const legs: THREE.Mesh[] = [];
  for (const sx of [-.07, .07]) legs.push(m(new THREE.CylinderGeometry(.02, .02, .4, 5), leg, root, sx, .2, 0));
  const wings: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * .14, .68, 0); root.add(w); wings.push(w);
    const shape = new THREE.Shape(); shape.moveTo(0, -.2); shape.quadraticCurveTo(sx * .6, -.32, sx * .8, -.05); shape.quadraticCurveTo(sx * .55, .2, 0, .22);
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf6f3ec, side: THREE.DoubleSide })); w.add(wm); wm.castShadow = true;
  }
  return { root, neck, legs, wings, wingY: .68 };
}
function cuteDeer(stag: boolean) {
  const root = new THREE.Group(), fur = lam(0xb58658), pale = lam(0xf0e6d2), dark = lam(0x2a2020);
  m(new THREE.SphereGeometry(.3, 16, 12), fur, root, 0, .58, 0).scale.set(.85, .82, 1.2);
  srand(stag ? 5 : 9);
  for (let i = 0; i < 9; i++) { const a = rr(-1.1, 1.1); m(new THREE.SphereGeometry(.03, 6, 4), pale, root, Math.sin(a) * .25, .58 + Math.cos(a) * .24, rr(-.25, .25)).castShadow = false; }
  const neck = new THREE.Group(); neck.position.set(0, .7, .26); root.add(neck);
  m(new THREE.CylinderGeometry(.08, .1, .2, 8), fur, neck, 0, .08, .02).rotation.x = .3;
  const head = new THREE.Group(); head.position.set(0, .26, .06); neck.add(head);
  m(new THREE.SphereGeometry(.17, 14, 12), fur, head, 0, 0, 0);
  m(new THREE.SphereGeometry(.08, 10, 8), pale, head, 0, -.05, .13).scale.set(1.1, .85, 1);
  m(new THREE.SphereGeometry(.025, 6, 5), dark, head, 0, -.02, .21);
  dotEyes(head, .075, .04, .14, .024);
  for (const sx of [-1, 1]) { const e = m(new THREE.SphereGeometry(.07, 8, 6), fur, head, sx * .17, .1, -.02); e.scale.set(1, .45, .7); e.rotation.z = -sx * .4; m(new THREE.SphereGeometry(.045, 8, 6), lam(0xe8b8a8), head, sx * .17, .1, .005).scale.set(1, .4, .4); }
  if (stag) for (const sx of [-1, 1]) {
    const pts = [new THREE.Vector3(sx * .06, .13, -.02), new THREE.Vector3(sx * .1, .26, -.03), new THREE.Vector3(sx * .14, .34, 0)];
    m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 5, .022, 5), lam(0x7a6450), head);
    m(new THREE.SphereGeometry(.03, 6, 5), lam(0x7a6450), head, sx * .14, .34, 0);
  }
  m(new THREE.SphereGeometry(.07, 8, 6), pale, root, 0, .66, -.36);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-.12, .18], [.12, .18], [-.12, -.18], [.12, -.18]]) { const g = new THREE.Group(); g.position.set(lx, .42, lz); root.add(g); m(new THREE.CapsuleGeometry(.045, .3, 3, 6), fur, g, 0, -.22, 0); legs.push(g); }
  return { root, neck, head, legs };
}
function cuteTurtle() {
  const root = new THREE.Group(), shell = lam(0x5a6a44), rim = lam(0x8a9a60), skin = lam(0x9aa070);
  m(new THREE.SphereGeometry(.4, 16, 10, 0, TAU, 0, Math.PI / 2), shell, root, 0, .04, 0).scale.set(1, .7, 1.1);
  m(new THREE.TorusGeometry(.4, .04, 6, 20), rim, root, 0, .05, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m(new THREE.CircleGeometry(.09, 6), rim, root, Math.cos(a) * .2, .25 - .02, Math.sin(a) * .22).rotation.x = -Math.PI / 2 + .5; }
  const head = new THREE.Group(); head.position.set(0, .1, .5); root.add(head);
  m(new THREE.SphereGeometry(.14, 12, 10), skin, head, 0, 0, 0);
  dotEyes(head, .065, .04, .1, .022);
  for (const [x, z] of [[-.3, .26], [.3, .26], [-.28, -.3], [.28, -.3]]) m(new THREE.SphereGeometry(.1, 8, 6), skin, root, x, .04, z).scale.set(1.2, .55, 1);
  return { root, head };
}
// ------------------------------------------------------------ 학
function craneMesh() {
  if (CUTE) return cuteCrane();
  const root = new THREE.Group(), white = lam(0xf4f1ea), black = lam(0x1b1820), red = lam(0xc0322a), leg = lam(0x2a2626);
  const body = m(new THREE.SphereGeometry(.32, 12, 10), white, root, 0, 1.05, 0); body.scale.set(.8, .75, 1.35);
  m(new THREE.ConeGeometry(.18, .4, 8), black, root, 0, 1.08, -.45).rotation.x = -Math.PI / 2 - .3;   // black tail plumes
  const neck = new THREE.Group(); neck.position.set(0, 1.18, .3); root.add(neck);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, .35, .1), new THREE.Vector3(0, .62, .02), new THREE.Vector3(0, .78, .12)]);
  m(new THREE.TubeGeometry(curve, 12, .045, 6), white, neck);
  const nb = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .38, .1), new THREE.Vector3(0, .62, .02), new THREE.Vector3(0, .78, .12)]);
  m(new THREE.TubeGeometry(nb, 8, .05, 6), black, neck);
  m(new THREE.SphereGeometry(.07, 8, 6), black, neck, 0, .8, .14);
  m(new THREE.SphereGeometry(.035, 6, 5), red, neck, 0, .86, .13);
  m(new THREE.ConeGeometry(.02, .22, 5), lam(0x6a6a50), neck, 0, .79, .3).rotation.x = Math.PI / 2;
  const legs: THREE.Mesh[] = [];
  for (const sx of [-.07, .07]) { const l = m(new THREE.CylinderGeometry(.014, .014, .9, 4), leg, root, sx, .45, 0); legs.push(l); }
  // wings: folded along the body when standing, spread when flying
  const wings: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sx * .12, 1.12, 0); root.add(w); wings.push(w);
    const shape = new THREE.Shape(); shape.moveTo(0, -.25); shape.lineTo(sx * 1.1, -.35); shape.lineTo(sx * 1.25, -.1); shape.lineTo(sx * .9, .22); shape.lineTo(0, .3);
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide })); w.add(wm); wm.castShadow = true;
    const tip = new THREE.Shape(); tip.moveTo(sx * .85, -.33); tip.lineTo(sx * 1.1, -.35); tip.lineTo(sx * 1.25, -.1); tip.lineTo(sx * 1.05, .12);
    const tg = new THREE.ShapeGeometry(tip); tg.rotateX(-Math.PI / 2); tg.translate(0, .005, 0); w.add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x1b1820, side: THREE.DoubleSide })));
  }
  return { root, neck, legs, wings, wingY: 1.12 };
}
// ------------------------------------------------------------ 사슴
function deerMesh(stag: boolean) {
  if (CUTE) return cuteDeer(stag);
  const root = new THREE.Group(), fur = lam(0xa8784c), pale = lam(0xe8dcc6), dark = lam(0x2a2020);
  const body = m(new THREE.CapsuleGeometry(.24, .7, 4, 10), fur, root, 0, .92, 0); body.rotation.x = Math.PI / 2;
  // 꽃사슴 spots
  srand(stag ? 5 : 9); const spots: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) { const a = rr(-1.3, 1.3), g = new THREE.SphereGeometry(.035, 5, 4); g.translate(Math.sin(a) * .24, .92 + Math.cos(a) * .24, rr(-.35, .35)); spots.push(g); }
  root.add(new THREE.Mesh(mergeGeometries(spots), pale));
  const neck = new THREE.Group(); neck.position.set(0, 1.04, .38); root.add(neck);
  const nk = m(new THREE.CylinderGeometry(.08, .12, .5, 8), fur, neck, 0, .22, .06); nk.rotation.x = .45;
  const head = new THREE.Group(); head.position.set(0, .46, .16); neck.add(head);
  const hd = m(new THREE.CapsuleGeometry(.08, .2, 4, 8), fur, head, 0, 0, .08); hd.rotation.x = Math.PI / 2 - .3;
  m(new THREE.SphereGeometry(.03, 5, 4), dark, head, 0, -.04, .24);
  for (const sx of [-1, 1]) { const e = m(new THREE.ConeGeometry(.04, .14, 5), fur, head, sx * .08, .1, -.02); e.rotation.z = -sx * .9; }
  if (stag) for (const sx of [-1, 1]) {
    const pts = [new THREE.Vector3(sx * .04, .08, 0), new THREE.Vector3(sx * .12, .3, -.04), new THREE.Vector3(sx * .16, .5, .02)];
    m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, .015, 4), lam(0x6a5440), head);
    m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pts[1], new THREE.Vector3(sx * .2, .36, .08)]), 3, .012, 4), lam(0x6a5440), head);
  }
  m(new THREE.SphereGeometry(.07, 6, 5), pale, root, 0, 1, -.5);   // white tail
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-.13, .32], [.13, .32], [-.13, -.32], [.13, -.32]]) { const g = new THREE.Group(); g.position.set(lx, .8, lz); root.add(g); m(new THREE.CylinderGeometry(.03, .025, .8, 5), fur, g, 0, -.4, 0); legs.push(g); }
  return { root, neck, head, legs };
}
// ------------------------------------------------------------ 거북
function turtleMesh() {
  if (CUTE) return cuteTurtle();
  const root = new THREE.Group(), shell = lam(0x4a5038), skin = lam(0x7a7a5a);
  const sh = m(new THREE.SphereGeometry(.42, 14, 8, 0, TAU, 0, Math.PI / 2), shell, root, 0, .02, 0); sh.scale.set(1, .5, 1.25);
  const head = m(new THREE.SphereGeometry(.1, 8, 6), skin, root, 0, .08, .6); head.scale.set(1, .8, 1.3);
  for (const [x, z] of [[-.33, .32], [.33, .32], [-.3, -.36], [.3, -.36]]) m(new THREE.SphereGeometry(.09, 6, 5), skin, root, x, .02, z).scale.set(1.4, .5, 1);
  return { root, head };
}
// ------------------------------------------------------------ 잉어
function carpMesh(col: number) {
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: col });
  const b = m(new THREE.SphereGeometry(.14, 10, 6), mat, g); b.scale.set(.6, .45, 1.8);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.1, .22, 4), mat); tail.rotation.x = -Math.PI / 2; tail.position.z = -.32; tail.scale.set(1, .25, 1); g.add(tail);
  return { g, tail };
}
// ------------------------------------------------------------ small birds flying across, a V of geese in autumn
function birdMesh(col: number, s: number) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(sx * .5 * s, .15 * s, sx * 1 * s, -.05 * s); sh.lineTo(0, -.18 * s); const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2); const w = new THREE.Mesh(geo, mat); g.add(w); wings.push(w); }
  const body = new THREE.Mesh(new THREE.SphereGeometry(.12 * s, 6, 4), mat); body.scale.set(.7, .6, 2); g.add(body);
  return { g, wings };
}

type Shy = { root: THREE.Group; home: THREE.Vector3; at: THREE.Vector3; to: THREE.Vector3; yaw: number; state: 'idle' | 'walk' | 'flee' | 'fly' | 'away'; t: number; calm: number };

export function buildLife(scene: THREE.Scene) {
  const cranes = [0, 1, 2].map(i => { const c = fuse(craneMesh()); scene.add(asleep(c.root)); const h = new THREE.Vector3(SPOT.cranes.x + i * 2.2 - 2, 0, SPOT.cranes.z + (i - 1) * 2.5); h.y = groundY(h.x, h.z); c.root.position.copy(h); return { ...c, s: { root: c.root, home: h.clone(), at: h.clone(), to: h.clone(), yaw: rr(0, TAU), state: 'idle', t: rr(0, 4), calm: 0 } as Shy, flap: 0, h: 0 }; });
  const deer = [true, false, false].map((stag, i) => { const d = fuse(deerMesh(stag)); scene.add(asleep(d.root)); const h = new THREE.Vector3(MEADOW.x + i * 3 - 3, 0, MEADOW.z + (i % 2) * 3); h.y = groundY(h.x, h.z); d.root.position.copy(h); return { ...d, s: { root: d.root, home: h.clone(), at: h.clone(), to: h.clone(), yaw: rr(0, TAU), state: 'idle', t: rr(0, 4), calm: 0 } as Shy, graze: 0, gait: 0 }; });
  const turtle = fuse(turtleMesh()); scene.add(asleep(turtle.root)); turtle.root.position.set(SPOT.turtle.x, WATER_Y + .5, SPOT.turtle.z); turtle.root.rotation.y = 2.4;
  srand(4);
  const carp = [0xd9572e, 0xf0ece0, 0xe08a2e, 0x2a2626, 0xd9572e, 0xf0ece0, 0xc4402a].map(col => { const c = carpMesh(col); scene.add(asleep(c.g)); return { ...c, a: rnd() * TAU, r: rr(6, 20), sp: rr(.04, .08) * (rnd() < .5 ? -1 : 1), ph: rnd() * TAU, cx: LAKE.x + rr(-8, 8), cz: LAKE.z + rr(-6, 6) }; });
  const flock = Array.from({ length: 7 }, () => { const b = birdMesh(0x1b1820, .35); scene.add(asleep(b.g)); b.g.visible = false; return { ...b, off: new THREE.Vector3(rr(-6, 6), rr(-2, 2), rr(-6, 6)), ph: rnd() * TAU }; });
  const geese = Array.from({ length: 9 }, (_, i) => { const b = birdMesh(0x3a3632, .9); scene.add(asleep(b.g)); b.g.visible = false; const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); return { ...b, off: new THREE.Vector3(k * 2.6, 0, -Math.abs(k) * 2.4), ph: i * .7 }; });
  const sky = { flock: { on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0 }, geese: { on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0 }, nextFlock: 20, nextGeese: 40 };
  const tmp = new THREE.Vector3();

  /** shared shy-animal brain: wander near home; flee if someone runs at them; slowly get used to a quiet walker */
  function shy(s: Shy, dt: number, pp: THREE.Vector3, running: boolean, flyer: boolean, ok: (x: number, z: number) => boolean) {
    const d = Math.hypot(pp.x - s.at.x, pp.z - s.at.z);
    s.t -= dt;
    const scared = (running && d < 16) || d < 1.6;
    if (s.state !== 'fly' && s.state !== 'away' && s.state !== 'flee' && scared) {
      s.calm = 0;
      if (flyer) { s.state = 'fly'; s.t = 10; } else {
        s.state = 'flee'; s.t = 5;
        const a = Math.atan2(s.at.x - pp.x, s.at.z - pp.z); for (let i = 0; i < 8; i++) { const aa = a + (i % 2 ? 1 : -1) * i * .3; const x = s.at.x + Math.sin(aa) * 14, z = s.at.z + Math.cos(aa) * 14; if (ok(x, z)) { s.to.set(x, 0, z); break; } }
      }
      return 'scared';
    }
    if (d < 7 && !running && s.state !== 'fly' && s.state !== 'away') s.calm += dt; else s.calm = Math.max(0, s.calm - dt * .5);
    if (s.state === 'idle' && s.t <= 0) {
      for (let i = 0; i < 6; i++) { const x = s.home.x + rr(-6, 6), z = s.home.z + rr(-5, 5); if (ok(x, z)) { s.to.set(x, 0, z); s.state = 'walk'; break; } }
      s.t = rr(4, 9);
    }
    if ((s.state === 'walk' || s.state === 'flee')) {
      const dx = s.to.x - s.at.x, dz = s.to.z - s.at.z, l = Math.hypot(dx, dz), sp = s.state === 'flee' ? 4.2 : .55;
      if (l < .3 || s.t <= 0) { s.state = s.state === 'flee' ? 'away' : 'idle'; s.t = s.state === 'away' ? 14 : rr(3, 8); }
      else { s.yaw += angDiff(s.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 4); const step = Math.min(l, sp * dt); const nx = s.at.x + Math.sin(s.yaw) * step, nz = s.at.z + Math.cos(s.yaw) * step; if (ok(nx, nz)) { s.at.x = nx; s.at.z = nz; } else s.t = 0; }
    }
    if (s.state === 'away' && s.t <= 0) { s.state = 'walk'; s.to.copy(s.home); s.t = 30; }
    // a calm walker nearby: the animal turns to look
    if (s.calm > 0 && d < 7 && s.state === 'idle') s.yaw += angDiff(s.yaw, Math.atan2(pp.x - s.at.x, pp.z - s.at.z)) * Math.min(1, dt * 1.2);
    return '';
  }
  const okDeer = (x: number, z: number) => walkable(x, z) && Math.hypot(x - MEADOW.x, z - MEADOW.z) < 30;
  const okCrane = (x: number, z: number) => { const g = groundY(x, z); return g > WATER_Y - .35 && g < WATER_Y + .5 && Math.hypot(x - SPOT.cranes.x, z - SPOT.cranes.z) < 14; };

  return {
    cranes, deer, turtle,
    /** whoever of them stands on the ground, for their shadows */
    standing(out: { x: number; y: number; z: number; h: number; w: number }[]) {
      for (const d of deer) out.push({ x: d.root.position.x, y: d.root.position.y, z: d.root.position.z, h: 1.15, w: 1.15 });
      for (const c of cranes) if (c.h < .2) out.push({ x: c.root.position.x, y: c.root.position.y + .1, z: c.root.position.z, h: 1.35, w: .7 });
    },
    /** returns 'crane-fly' / 'deer-run' when something bolts */
    update(dt: number, t: number, pp: THREE.Vector3, running: boolean, night: number, birdsOk: boolean, season: string) {
      const ev: string[] = [];
      for (const c of cranes) {
        if (shy(c.s, dt, pp, running, true, okCrane) === 'scared') ev.push('crane-fly');
        if (c.s.state === 'fly') {
          // spiral up and away, then glide back in
          c.h = Math.min(c.h + dt * 4, 24); const a = t * .25 + c.s.home.x;
          c.s.at.x += (c.s.home.x + Math.cos(a) * 30 - c.s.at.x) * dt * .4; c.s.at.z += (c.s.home.z + Math.sin(a) * 30 - c.s.at.z) * dt * .4;
          c.s.yaw = a + Math.PI; if (c.s.t <= 0) { c.s.state = 'walk'; c.s.to.copy(c.s.home); c.s.t = 30; }
        } else c.h = Math.max(0, c.h - dt * 3);
        const flying = c.h > .2; c.flap += dt * (flying ? 5 : 0);
        c.root.position.set(c.s.at.x, groundY(c.s.at.x, c.s.at.z) * (flying ? 0 : 1) + (flying ? WATER_Y + c.h : 0), c.s.at.z);
        if (!flying) c.root.position.y = Math.max(groundY(c.s.at.x, c.s.at.z), WATER_Y - .3) - .1;
        c.root.rotation.y = c.s.yaw;
        c.wings.forEach((w, i) => { w.rotation.z = flying ? Math.sin(c.flap) * .7 * (i ? -1 : 1) : 0; w.scale.x = flying ? 1 : .35; w.position.y = c.wingY - (flying ? .02 : 0); });
        c.legs.forEach(l => l.rotation.x = flying ? 1.2 : 0);
        c.neck.rotation.x = flying ? .9 : c.s.state === 'idle' ? Math.max(0, Math.sin(t * .4 + c.s.home.z)) * .9 : .1;
      }
      for (const d of deer) {
        if (shy(d.s, dt, pp, running, false, okDeer) === 'scared') ev.push('deer-run');
        const moving = d.s.state === 'walk' || d.s.state === 'flee'; d.gait += dt * (d.s.state === 'flee' ? 12 : moving ? 4 : 0);
        d.root.position.set(d.s.at.x, groundY(d.s.at.x, d.s.at.z) + (d.s.state === 'flee' ? Math.abs(Math.sin(d.gait)) * .25 : 0), d.s.at.z); d.root.rotation.y = d.s.yaw;
        d.legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(d.gait + (i % 2 ? Math.PI : 0) + (i > 1 ? .8 : 0)) * (d.s.state === 'flee' ? .7 : .35) : 0);
        d.graze = damp(d.graze, d.s.state === 'idle' && d.s.calm <= 0 && Math.sin(t * .3 + d.s.home.x) > -.2 ? 1 : 0, 2, dt);
        d.neck.rotation.x = d.graze * 1.5 - .1;
        d.head.rotation.y = d.s.calm > 0 ? Math.sin(t * 1.5) * .1 : 0;
      }
      // too far off to be told from a tuft of grass
      for (const a of [...cranes, ...deer]) a.root.visible = Math.hypot(a.s.at.x - pp.x, a.s.at.z - pp.z) < 105;
      turtle.root.visible = Math.hypot(SPOT.turtle.x - pp.x, SPOT.turtle.z - pp.z) < 90; for (const c of carp) c.g.visible = turtle.root.visible;
      turtle.head.position.z = (CUTE ? .48 : .55) + Math.sin(t * .3) * .08;
      for (const c of carp) {
        c.a += c.sp * dt * (1 + .5 * Math.sin(t * .2 + c.ph)); const r = c.r * (1 + .2 * Math.sin(t * .13 + c.ph));
        const x = c.cx + Math.cos(c.a) * r, z = c.cz + Math.sin(c.a) * r * .7;
        if (isLake(x, z)) { tmp.set(x, WATER_Y - .35 + Math.sin(t + c.ph) * .05, z); c.g.lookAt(tmp.x + (tmp.x - c.g.position.x) * 10, tmp.y, tmp.z + (tmp.z - c.g.position.z) * 10); c.g.position.copy(tmp); }
        c.tail.rotation.y = Math.sin(t * 6 + c.ph) * .5;
      }
      // the sky: a little flock now and then by day, geese in autumn
      const F = sky.flock; sky.nextFlock -= dt;
      if (!F.on && sky.nextFlock <= 0 && birdsOk && night < .5) { F.on = true; F.t = 40; const a = rr(0, TAU); F.p.set(pp.x - Math.cos(a) * 90, rr(14, 26), pp.z - Math.sin(a) * 90); F.v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rr(7, 10)); }
      if (F.on) { F.t -= dt; F.p.addScaledVector(F.v, dt); flock.forEach((b, i) => { b.g.visible = true; b.g.position.copy(F.p).add(b.off).add(tmp.set(0, Math.sin(t * 2 + i) * .6, 0)); b.g.rotation.y = Math.atan2(F.v.x, F.v.z); b.wings.forEach((w, k) => w.rotation.z = Math.sin(t * 14 + b.ph) * .7 * (k ? -1 : 1)); }); if (F.t <= 0) { F.on = false; flock.forEach(b => b.g.visible = false); sky.nextFlock = rr(40, 90); } }
      const G = sky.geese; sky.nextGeese -= dt;
      if (!G.on && sky.nextGeese <= 0 && season === 'autumn' && night < .7) { G.on = true; G.t = 60; const a = rr(0, TAU); G.p.set(pp.x - Math.cos(a) * 140, rr(34, 48), pp.z - Math.sin(a) * 140); G.v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(5.5); }
      if (G.on) { G.t -= dt; G.p.addScaledVector(G.v, dt); const yaw = Math.atan2(G.v.x, G.v.z); geese.forEach((b, i) => { b.g.visible = true; tmp.copy(b.off).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw); b.g.position.copy(G.p).add(tmp); b.g.rotation.y = yaw; b.wings.forEach((w, k) => w.rotation.z = Math.sin(t * 5 + b.ph) * .55 * (k ? -1 : 1)); }); if (G.t <= 0) { G.on = false; geese.forEach(b => b.g.visible = false); sky.nextGeese = rr(60, 120); } }
      return ev;
    },
    turtleNear: (p: THREE.Vector3) => Math.hypot(p.x - SPOT.turtle.x, p.z - SPOT.turtle.z) < 5.5,
  };
}
export type Life = ReturnType<typeof buildLife>;
