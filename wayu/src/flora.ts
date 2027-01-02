// Trees, bamboo, flowers, grass, reeds and lotus as instanced billboards. Each kind is painted once per season;
// changing the season repaints the canvases in place, so the placement never moves.
// The land is left open: trees stand in groves with meadows between them, cherries line the paths,
// and two broad flower fields change with the seasons.
import * as THREE from 'three';
import { groundY, rx, walkable, wet, pathD, edgeR, coreR, PATHS, WATER_Y, WORLD, GROVE, HUT, LAKE, MEADOW, FLOWER, FIELD, SILVER, TEA, MIRROR, TOWERS, MOON, SPOT, PAVS, OLD_PAVS, POOL, KNOLL, fbm, BRIDGE, FORD, lakeE, mirrorE, OLD_PATHS } from './terrain';
import { pineArt, mapleArt, bambooArt, grassArt, shrubArt, flowerArt, lotusArt, silverArt, teaArt, Season } from './paint';
import { billboardMat, unitPlane, tex, mirrorTreeMat, U } from './mats';
import { castTrees } from './light';
import { grow, still } from './grow';
import { ledges, blockers } from './world';
import { srand, rnd, rr, TAU, angDiff } from './util';

type Item = { x: number; y: number; z: number; w: number; h: number };
type Kind = { paint: (season: Season) => HTMLCanvasElement; sway: number; small?: boolean; items: Item[]; t?: THREE.CanvasTexture; mat?: THREE.MeshBasicMaterial };

/** density: how many grass tufts, flowers and reeds to plant (1 = all; battery-saving mode plants fewer) */
export function buildFlora(scene: THREE.Scene, density = 1) {
  const kinds: Kind[] = [];
  const kind = (paint: Kind['paint'], sway: number, small = false) => { const k: Kind = { paint, sway, small, items: [] }; kinds.push(k); return k; };
  const pines = [0, 1, 2, 3].map(i => kind(s => pineArt(i * 41 + 3, s), .25));
  const maples = [0, 1, 2].map(i => kind(s => mapleArt(i * 17 + 2, s, 'maple'), .35));
  const ginkgo = kind(s => mapleArt(91, s, 'ginkgo'), .35);
  const cherry = [0, 1, 2].map(i => kind(s => mapleArt(i * 23 + 7, s, 'cherry'), .35));
  const plum = [0, 1].map(i => kind(s => mapleArt(i * 29 + 11, s, 'plum'), .3));
  const bamboo = [0, 1, 2].map(i => kind(s => bambooArt(i * 13 + 1, s), .22));
  const grass = [0, 1, 2, 3].map(i => kind(s => grassArt(i * 7 + 1, s), 1.6, true));
  const shrub = [0, 1].map(i => kind(s => shrubArt(i * 5 + 3, s), .8, true));
  const reeds = [0, 1].map(i => kind(s => grassArt(i * 11 + 50, s === 'summer' ? 'spring' : s === 'spring' ? 'summer' : s), 1.4, true));
  const flA = [0, 1, 2].map(i => kind(s => flowerArt(i * 13 + 5, 'a', s), 1.5, true));
  const flB = [0, 1, 2].map(i => kind(s => flowerArt(i * 17 + 9, 'b', s), 1.5, true));
  const lotus = [0, 1].map(i => kind(s => lotusArt(i * 7 + 3, s), .4, true));
  // only in the outer lands: tall silver grass, and tea
  const silver = [0, 1].map(i => kind(s => silverArt(i * 9 + 4, s), 1.5, true)), tea = kind(s => teaArt(6, s), .15, true);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  // the first highland is planted by the same lots as ever, so that every tree stands where it always stood: it is asked about
  // as it was then (its own paths, pavilions and edge), and only what would stand on a new path is left out
  const OLD = PAVS.slice(0, OLD_PAVS), OLDP = PATHS.slice(0, OLD_PATHS), pD = (x: number, z: number) => pathD(x, z, true), wk = (x: number, z: number) => { const r = Math.hypot(x, z); return (r < 124 || r < coreR(Math.atan2(z, x)) - 2.5) && walkable(x, z); };
  const near = (x: number, z: number, px: number, pz: number, r: number) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  const nearPav = (x: number, z: number, r: number) => OLD.some(p => near(x, z, p.x, p.z, r));
  const inside = (x: number, z: number, m = 4) => Math.hypot(x, z) < coreR(Math.atan2(z, x)) - m, within = (x: number, z: number, m = 4) => Math.hypot(x, z) < edgeR(Math.atan2(z, x)) - m;
  /** keep paths, bridge, ford, pavilions and the open meadows clear of trees */
  const clearOfTrees = (x: number, z: number) => pD(x, z) < 3.5 || nearPav(x, z, 9) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 10) || near(x, z, rx(FORD.z), FORD.z, 7) || near(x, z, HUT.x, HUT.z, 12)
    || near(x, z, SPOT.rock.x, SPOT.rock.z, 4) || near(x, z, SPOT.boat.x, SPOT.boat.z, 6) || near(x, z, MEADOW.x, MEADOW.z, 16) || near(x, z, SPOT.cranes.x, SPOT.cranes.z, 8)
    || near(x, z, FLOWER.x, FLOWER.z, FLOWER.r * .8) || near(x, z, FIELD.x, FIELD.z, FIELD.r) || near(x, z, GROVE.x, GROVE.z, GROVE.r + 2) || wet(x, z);
  const put = (k: Kind, x: number, z: number, w: number, h: number, y = groundY(x, z)) => { if (pathD(x, z) < (k.small ? 1.3 : 2.6) && pD(x, z) > pathD(x, z) + .01) return; k.items.push({ x, y: y - .15, z, w, h }); };
  const tree = (k: Kind, x: number, z: number, w: number, h: number) => { put(k, x, z, w, h); if (wk(x, z)) blockers.push({ x, z, r: .42 }); };

  srand(1234);
  // groves: trees gather where the noise says so, leaving broad open meadows elsewhere
  for (let i = 0; i < 5200; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 165, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!inside(x, z, 6) || clearOfTrees(x, z)) continue;
    const dens = Math.max(0, fbm(x * .02 + 3, z * .02 - 2) - .08) * 2.4 + (near(x, z, KNOLL.x, KNOLL.z, KNOLL.r) ? .5 : 0);
    if (rnd() > dens * .55) continue;
    const s = rr(.8, 1.25), q = rnd();
    if (q < .5) tree(pick(pines), x, z, 7 * s, 10.5 * s);
    else if (q < .82) tree(pick(maples), x, z, 7 * s, 8.5 * s);
    else if (q < .9) tree(ginkgo, x, z, 6.5 * s, 9 * s);
    else tree(pick(cherry), x, z, 6.5 * s, 8 * s);
  }
  // pines that lean out over the cliffs
  for (let a = 0; a < TAU; a += .045) { if (rnd() < .45) continue; const r = coreR(a) - rr(1.5, 6), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearPav(x, z, 7) || pD(x, z) < 3) continue; const k = pick(pines), w = rr(5, 8), h = rr(6.5, 10); if (edgeR(Math.atan2(z, x)) - coreR(a) < 9) put(k, x, z, w, h); else if (w * 97 % 1 < .3) tree(k, x, z, w, h); }
  for (const l of ledges) put(pick(pines), l.x, l.z, 6 * l.s, 8 * l.s, l.y);
  // 벚꽃길: cherries along the main paths, both sides
  for (const pi of [0, 1, 3, 5]) {
    const p = PATHS[pi];
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let t = 4; t < L - 4; t += rr(8, 11)) for (const side of [-1, 1]) {
        const x = ax + (bx - ax) * t / L + nx * side * rr(3.6, 4.6), z = az + (bz - az) * t / L + nz * side * rr(3.6, 4.6);
        if (!wk(x, z) || wet(x, z) || nearPav(x, z, 5) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 9)) continue;
        tree(pick(cherry), x, z, rr(6, 7.5), rr(7, 8.5));
      }
    }
  }
  // 매화 by the hut and the lake pavilion
  for (const [cx, cz, n] of [[HUT.x, HUT.z, 6], [PAVS[3].x, PAVS[3].z, 4]] as [number, number, number][]) for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = rr(6, 11), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!wk(x, z) || pD(x, z) < 2) continue; tree(pick(plum), x, z, rr(5, 6.5), rr(5.5, 7)); }
  // the bamboo grove, with a winding path through it
  for (let i = 0; i < 650; i++) {
    const a = rnd() * TAU, r = GROVE.r * Math.sqrt(rnd()), x = GROVE.x + Math.cos(a) * r, z = GROVE.z + Math.sin(a) * r;
    if (!wk(x, z) || pD(x, z) < 2) continue;
    const pz = GROVE.z + Math.sin((x - GROVE.x) * .18) * 5; if (Math.abs(z - pz) < 1.6) continue;
    put(pick(bamboo), x, z, rr(2.2, 3), rr(11, 15)); if (rnd() < .5) blockers.push({ x, z, r: .35 });
  }
  // flower fields: thick on the flower hill and in the far meadow, scattered along the path edges
  const flowers = (k: Kind[], cx: number, cz: number, R: number, n: number) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = R * Math.sqrt(rnd()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!wk(x, z) || pD(x, z) < 1.4 || nearPav(x, z, 3.4)) continue; put(pick(k), x, z, rr(.9, 1.4), rr(.8, 1.3)); } };
  flowers(flA, FLOWER.x, FLOWER.z, FLOWER.r, Math.round(4800 * density));
  flowers(flB, FIELD.x, FIELD.z, FIELD.r, Math.round(3000 * density));
  for (let i = 0; i < 900 * density; i++) { const p = pick(OLDP), j = 1 + Math.floor(rnd() * (p.length - 1)), t = rnd(), [ax, az] = p[j - 1], [bx, bz] = p[j], side = rnd() < .5 ? -1 : 1, L = Math.hypot(bx - ax, bz - az) || 1; const x = ax + (bx - ax) * t - (bz - az) / L * side * rr(1.8, 3), z = az + (bz - az) * t + (bx - ax) / L * side * rr(1.8, 3); if (!wk(x, z) || pD(x, z) < 1.4) continue; put(pick(rnd() < .5 ? flA : flB), x, z, rr(.8, 1.1), rr(.7, 1)); }
  // grass and shrubs across the meadows
  for (let i = 0; i < 34000 * density; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 165, x = Math.cos(a) * r, z = Math.sin(a) * r;
    // in drifts, and along the path's edges (the cheapest questions first: most tries end here)
    const drift = fbm(x * .16 + 11, z * .16 - 4) - rnd() * .22; if (drift < -.14) continue; const pd = pD(x, z); if (pd < 1.3 || drift < .02 - (pd < 2.4 ? .16 : 0)) continue;
    if (nearPav(x, z, 3.4) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 1.5) || !inside(x, z, 0) || !wk(x, z)) continue;
    const meadow = near(x, z, MEADOW.x, MEADOW.z, 16);
    if (rnd() < .018 && !meadow) put(pick(shrub), x, z, rr(1.6, 2.6), rr(1, 1.6));
    else put(pick(grass), x, z, rr(.8, 1.5), rr(.35, .68));
  }
  // reeds at the water's edge, lotus in the lake's shallows (the lots go on from where the first highland's grass had left them)
  srand(density < 1 ? 147480575 : 1749191336);
  for (let i = 0; i < 4000 * density; i++) {
    const z = rr(-90, 100), x = (z < 55 ? rx(z) : LAKE.x) + rr(-40, 40), y = groundY(x, z);
    if (!wet(x, z) || y < WATER_Y - .25 || y > WATER_Y + .6 || near(x, z, SPOT.boat.x, SPOT.boat.z, 4) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 3) || Math.abs(z - FORD.z) < 1.4) continue;
    put(pick(reeds), x, z, rr(.9, 1.4), rr(1.2, 2));
  }
  for (let i = 0; i < 900; i++) { const a = rnd() * TAU, e = rr(.55, .95), x = LAKE.x + Math.cos(a) * LAKE.rx * e, z = LAKE.z + Math.sin(a) * LAKE.rz * e, y = groundY(x, z); if (y > WATER_Y - .3 || y < WATER_Y - 1.8 || lakeE(x, z) > 1 || near(x, z, SPOT.boat.x, SPOT.boat.z, 7) || near(x, z, SPOT.turtle.x, SPOT.turtle.z, 4)) continue; put(pick(lotus), x, z, rr(1.4, 2.2), rr(1.2, 1.8), WATER_Y - .05); }
  for (let i = 0; i < 16; i++) { const a = rr(-1, 1) + Math.PI * 1.5, r = POOL.r * rr(1.4, 2); const x = POOL.x + Math.cos(a) * r * 1.5, z = POOL.z + Math.sin(a) * r - 6; put(pick(pines), x, z, 6, 9); }
  // 천년송: one huge old pine leaning out over the clouds
  const old = kind(s => pineArt(777, s), .12); put(old, SPOT.pine.x, SPOT.pine.z, 17, 21); blockers.push({ x: SPOT.pine.x, z: SPOT.pine.z, r: 1.4 });

  // ------------------------------------------------------------ on the graphics card
  // (a season's pictures are painted by the first setSeason, so that nothing is painted twice)
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), blank = () => { const e = document.createElement('canvas'); e.width = e.height = 1; return e; };
  let season: Season | null = null; const tint = new THREE.Color(1, 1, 1);
  const ready = (k: Kind) => { if (!k.mat) { k.t = tex(season ? k.paint(season) : blank()); k.mat = billboardMat(k.t, k.sway, k.small); k.mat.color.copy(tint); } return k.mat; };
  function plant(k: Kind, items: Item[], shade = true) {
    const mesh = new THREE.InstancedMesh(unitPlane, ready(k), items.length), box = new THREE.Box3(), v = new THREE.Vector3(); let big = 0;
    items.forEach((it, i) => { m4.makeScale(it.w, it.h, 1); m4.setPosition(it.x, it.y, it.z); mesh.setMatrixAt(i, m4); const l = .86 + rnd() * .2; mesh.setColorAt(i, c.setRGB(l, l, l * .98)); box.expandByPoint(v.set(it.x, it.y, it.z)); big = Math.max(big, it.h, it.w); });
    mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); mesh.boundingSphere.radius += big * 1.2;
    scene.add(still(mesh)); if (shade && !k.small) grow((function* () { castTrees(mesh, k.t!); })()); return mesh;
  }
  for (const k of kinds) if (k.items.length && !k.small) plant(k, k.items);

  // What grows low (grass, flowers, reeds) can only be seen near by, so only what stands round the walker is given to the
  // graphics card: kept in squares of 32 m, and gathered up afresh every few steps, one kind at a time.
  const CELL = 32, cellOf = (x: number, z: number) => Math.floor(z / CELL) * 64 + Math.floor(x / CELL);
  type Low = { k: Kind; cells: Map<number, { x: number; z: number; m: Float32Array; c: Float32Array }>; mesh: THREE.InstancedMesh | null; cap: number; dirty: boolean };
  const lows = new Map<Kind, Low>();
  function sow(k: Kind, items: Item[]) {
    let L = lows.get(k); if (!L) lows.set(k, L = { k, cells: new Map(), mesh: null, cap: 0, dirty: true }); ready(k);
    const by = new Map<number, Item[]>(); for (const it of items) { const c = cellOf(it.x, it.z), l = by.get(c); if (l) l.push(it); else by.set(c, [it]); }
    for (const [key, l] of by) {
      const had = L.cells.get(key), n0 = had ? had.c.length / 3 : 0, m = new Float32Array((n0 + l.length) * 16), cl = new Float32Array((n0 + l.length) * 3); if (had) { m.set(had.m); cl.set(had.c); }
      l.forEach((it, j) => { const o = (n0 + j) * 16, v = .86 + rnd() * .2; m[o] = it.w; m[o + 5] = it.h; m[o + 10] = m[o + 15] = 1; m[o + 12] = it.x; m[o + 13] = it.y; m[o + 14] = it.z; cl.set([v, v, v * .98], (n0 + j) * 3); });
      L.cells.set(key, { x: Math.floor(l[0].x / CELL) * CELL, z: Math.floor(l[0].z / CELL) * CELL, m, c: cl });
    }
    L.dirty = true;
  }
  function gather(L: Low, x: number, z: number) {
    const R = U.cullSmall.value, reach = R + (R > 100 ? 26 : 14), use = [...L.cells.values()].filter(c => Math.hypot(Math.max(c.x - x, 0, x - c.x - CELL), Math.max(c.z - z, 0, z - c.z - CELL)) < reach), n = use.reduce((s, c) => s + c.c.length / 3, 0); L.dirty = false;
    if (!L.mesh || n > L.cap) { if (L.mesh) { scene.remove(L.mesh); L.mesh.dispose(); } L.cap = Math.max(64, Math.ceil(n * 1.4)); L.mesh = new THREE.InstancedMesh(unitPlane, ready(L.k), L.cap); L.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.cap * 3), 3); L.mesh.frustumCulled = false; scene.add(still(L.mesh)); }
    const M = L.mesh.instanceMatrix, C = L.mesh.instanceColor!; let o = 0; for (const c of use) { (M.array as Float32Array).set(c.m, o * 16); (C.array as Float32Array).set(c.c, o * 3); o += c.c.length / 3; }
    L.mesh.count = n; L.mesh.visible = n > 0; M.clearUpdateRanges(); C.clearUpdateRanges(); M.addUpdateRange(0, n * 16); C.addUpdateRange(0, n * 3); M.needsUpdate = C.needsUpdate = true;
  }
  for (const k of kinds) if (k.items.length && k.small) { sow(k, k.items); k.items = []; }

  // ------------------------------------------------------------ later: trees in the water, and the outer lands
  const glass: { m: THREE.Mesh; x: number; z: number; r: number }[] = [];      // what is seen in the lake and in the pond, kept apart
  function* inWater(list: [Kind, Item[]][]) {
    for (const [k, all] of list) for (const pond of [false, true]) {
      const items = all.filter(it => (it.x > 110 && it.z < -40) === pond);
      if (k.small) continue; const near: Item[] = []; let n = 0;
      for (const it of items) { if (n++ % 40 === 39) yield; if (it.y > 7 || Math.abs(it.y) > 7) continue; let w = false; for (const d of [4, 9, 15]) for (let q = 0; q < 6 && !w; q++) { const a = q / 6 * TAU, X = it.x + Math.cos(a) * d, Z = it.z + Math.sin(a) * d; w = wet(X, Z) && groundY(X, Z) < WATER_Y; } if (w) near.push(it); }
      if (!near.length) continue;
      const mesh = new THREE.InstancedMesh(unitPlane, mirrorTreeMat(k.t!), near.length), box = new THREE.Box3(), v = new THREE.Vector3();
      near.forEach((it, i) => { m4.makeScale(it.w, it.h, 1); m4.setPosition(it.x, it.y, it.z); mesh.setMatrixAt(i, m4); box.expandByPoint(v.set(it.x, -it.h, it.z)).expandByPoint(v.set(it.x, 0, it.z)); });
      mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); mesh.boundingSphere.radius += 8; mesh.renderOrder = 3; scene.add(still(mesh)); const s = mesh.boundingSphere; glass.push({ m: mesh, x: s.center.x, z: s.center.z, r: s.radius }); yield;
    }
  }
  grow(inWater(kinds.filter(k => !k.small && k.items.length).map(k => [k, k.items])), () => 40);

  const LANDS = [{ a0: 30, a1: 142, seed: 41, x: 26, z: 180 }, { a0: 142, a1: 237, seed: 42, x: -200, z: 10 }, { a0: 237, a1: 390, seed: 43, x: 180, z: -110 }];
  const eye = { x: 0, z: 0 };
  function* land(L: typeof LANDS[number], id: number): Generator<void, void, void> {
    // (two or three pictures of each kind are enough in one land: every one more is another thing to draw)
    const P2 = id === 2 ? pines.slice(0, 3) : pines.slice(1, 3), M2 = maples.slice(id, id + 1), C2 = cherry.slice(0, 2);
    const got = new Map<Kind, Item[]>(), add = (k: Kind, x: number, z: number, w: number, h: number, hard = true) => { if (!got.has(k)) got.set(k, []); got.get(k)!.push({ x, y: groundY(x, z) - .15, z, w, h }); if (hard) blockers.push({ x, z, r: .42 }); };
    const clear = (x: number, z: number) => wet(x, z) || pathD(x, z) < 3.5 || nearPav(x, z, 9) || near(x, z, TEA.x, TEA.z, TEA.r * .95) || near(x, z, SILVER.x, SILVER.z, SILVER.r * .9) || near(x, z, TOWERS.x, TOWERS.z, TOWERS.r + 3) || near(x, z, MOON.x, MOON.z, 24);
    let seed = L.seed * 7919; const turn = (n: number) => srand(seed + n * 131);      // (others draw lots too between two steps: start each step from its own number)
    for (let n = 0; n < 24; n++) {
      turn(n);
      for (let i = 0; i < 230; i++) {
        const a = (L.a0 + (L.a1 - L.a0) * rnd()) / 360 * TAU, r = Math.sqrt(135 * 135 + rnd() * (305 * 305 - 135 * 135)), x = Math.cos(a) * r, z = Math.sin(a) * r, q = rnd(), s = rr(.85, 1.3), lot = rnd(), which = rnd();
        if (r < coreR(a > Math.PI ? a - TAU : a) - 5 || !within(x, z, 5) || clear(x, z)) continue;
        const d = Math.max(0, fbm(x * .018 - 7, z * .018 + 5) - (id === 2 ? -.10 : .06)) * 2.2; if (lot > d * (id === 2 ? .62 : .5)) continue; const of = (ks: Kind[]) => ks[Math.floor(which * ks.length)];
        if (id === 2) { if (q < .72) add(of(P2), x, z, 7 * s, 11.5 * s); else if (q < .9) add(of(M2), x, z, 7 * s, 8.5 * s); else add(of(C2), x, z, 6.5 * s, 8 * s); }      // 솔숲
        else if (id === 1) { if (q < .45) { for (let j = 0; j < 5; j++) { const X = x + rr(-2.6, 2.6), Z = z + rr(-2.6, 2.6); if (!clear(X, Z)) add(bamboo[j % 3], X, Z, rr(2.2, 3), rr(10, 14), j < 2); } } else if (q < .8) add(of(P2), x, z, 7 * s, 10 * s); else add(of(plum), x, z, 5.6 * s, 6 * s); }
        else { if (q < .4) add(of(M2), x, z, 7 * s, 8.5 * s); else if (q < .7) add(ginkgo, x, z, 6.5 * s, 9 * s); else add(of(P2), x, z, 7 * s, 10 * s); }
      }
      yield;
    }
    // pines leaning out over the new cliffs
    turn(50); for (let d = L.a0; d < L.a1; d += 2.1) { const a = d / 360 * TAU, e = edgeR(a > Math.PI ? a - TAU : a), r = e - rr(1.5, 6), x = Math.cos(a) * r, z = Math.sin(a) * r, k = pick(P2), w = rr(5, 8), h = rr(6.5, 10); if (rnd() < .4 || e - coreR(a) < 9 || nearPav(x, z, 8) || pathD(x, z) < 3) continue; add(k, x, z, w, h, false); } yield;
    // cherries where the new paths set out, plum and ginkgo by the pavilions
    turn(60); const mine = id === 0 ? [8, 9] : id === 1 ? [10] : [11, 12], row = id === 0 ? [ginkgo, ...M2] : id === 1 ? plum : C2;
    for (const pi of mine) { const p = PATHS[pi]; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l; for (let t = 5; t < l - 3; t += rr(9, 14)) for (const sd of [-1, 1]) { const o = rr(3.6, 4.8), x = ax + (bx - ax) * t / l + nx * sd * o, z = az + (bz - az) * t / l + nz * sd * o, k = pick(row), w = rr(5.5, 7), h = rr(6.5, 8.5); if (near(x, z, HUT.x, HUT.z, 42) || rnd() < .35 || Math.hypot(x, z) < 92 || !walkable(x, z) || wet(x, z) || nearPav(x, z, 5) || near(x, z, TEA.x, TEA.z, TEA.r * .8) || near(x, z, SILVER.x, SILVER.z, SILVER.r * .6) || pathD(x, z) < 2.6) continue; add(k, x, z, w, h); } yield; } }
    if (id === 0) add(ginkgo, SILVER.x - 10, SILVER.z + 7, 15, 19);      // one great ginkgo over the silver grass
    if (id === 2) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rr(-.15, .15), x = MIRROR.x + Math.cos(a) * MIRROR.rx * 1.34, z = MIRROR.z + Math.sin(a) * MIRROR.rz * 1.4; if (nearPav(x, z, 8) || pathD(x, z) < 2.6 || !walkable(x, z)) continue; add(i % 3 ? pick(C2) : pick(M2), x, z, rr(6, 8), rr(7, 9)); } yield;
    for (const [k, items] of got) { turn(70); plant(k, items); yield; }
    grow(inWater([...got]), () => 60);
  }
  LANDS.forEach((L, i) => grow(land(L, i), () => 20 + Math.hypot(eye.x - L.x, eye.z - L.z) / 10));

  // what grows low in the outer lands is only there round the walker: planted as they come near, taken up again behind them
  const P = 64, patches = new Map<number, { on: boolean; sown: [Kind, Set<number>][] }>();
  function* patch(px: number, pz: number, me: { on: boolean; sown: [Kind, Set<number>][] }): Generator<void, void, void> {
    const got = new Map<Kind, Item[]>(), add = (k: Kind, x: number, z: number, w: number, h: number, y = groundY(x, z)) => { if (!got.has(k)) got.set(k, []); got.get(k)!.push({ x, y: y - .15, z, w, h }); };
    const seed = 5000 + Math.round(px / P) * 97 + Math.round(pz / P) * 1013, g1 = grass[Math.abs(Math.round(px / P + pz / P)) % 4], g2 = grass[Math.abs(Math.round(px / P - pz / P) + 1) % 4], fl = (Math.round(px / P) + Math.round(pz / P)) % 2 ? flA : flB, f1 = fl[Math.abs(Math.round(pz / P)) % 3];
    const open = (x: number, z: number) => Math.hypot(x, z) > coreR(Math.atan2(z, x)) - 1 && pathD(x, z) > 1.35 && !nearPav(x, z, 3.4) && walkable(x, z), steps = 14, tries = Math.round(P * P * .46 * density / steps);
    const inHere = (x: number, z: number) => x >= px && x < px + P && z >= pz && z < pz + P;
    for (let n = 0; n < steps; n++) {
      srand(seed + n * 31);
      for (let i = 0; i < tries; i++) {
        const x = px + rnd() * P, z = pz + rnd() * P, l = rnd(), w = rnd(), h = rnd(), ds = Math.hypot(x - SILVER.x, z - SILVER.z) / SILVER.r, dt = Math.hypot(x - TEA.x, z - TEA.z) / TEA.r;
        if (ds < 1.25 && l > ds * ds * .55) { if (open(x, z)) { add(w < .5 ? silver[0] : silver[1], x, z, 1.9 + w * 1.1, 1.3 + h * .8); const X = x + (w - .5) * 3.4, Z = z + (h - .5) * 3.4; if (open(X, Z)) { add(h < .5 ? silver[0] : silver[1], X, Z, 1.7 + h, 1.1 + w * .8); add(w < .5 ? g1 : g2, x + (h - .5) * 2, z + (w - .5) * 2, 1.5, .6); } } continue; }
        if (dt < .98) continue;
        const drift = fbm(x * .16 + 11, z * .16 - 4) - l * .22; if (drift < -.02 || !open(x, z)) continue;
        if (w < .10 && fbm(x * .03 + 2, z * .03) > .05) add(f1, x, z, .9 + h * .5, .8 + h * .5); else if (w > .985) add(shrub[0], x, z, 1.6 + h, 1 + h * .6); else add(w < .55 ? g1 : g2, x, z, .8 + w * .7, .35 + h * .33);
      }
      yield;
    }
    // tea in rows along the terraces
    if (Math.hypot(Math.max(px - TEA.x, 0, TEA.x - px - P), Math.max(pz - TEA.z, 0, TEA.z - pz - P)) < TEA.r) for (let r = 7.5; r < TEA.r * .93; r += 2.15) { srand(seed + 900 + Math.round(r * 10)); const n = Math.floor(r * TAU / 1.38); for (let i = 0; i < n; i++) { const a = i / n * TAU, j = rr(-.12, .12), w = rr(1.5, 1.85), h = rr(.8, 1), x = TEA.x + Math.cos(a) * (r + j), z = TEA.z + Math.sin(a) * (r + j); if (inHere(x, z) && open(x, z) && Math.abs(angDiff(a, 2.2)) > .05) add(tea, x, z, w, h); } yield; }
    // reeds and lotus in the pond
    if (px < MIRROR.x + MIRROR.rx * 1.3 && px + P > MIRROR.x - MIRROR.rx * 1.3 && pz < MIRROR.z + MIRROR.rz * 1.3 && pz + P > MIRROR.z - MIRROR.rz * 1.3) { srand(seed + 77); for (let i = 0; i < 420 * Math.max(.7, density); i++) { const x = px + rnd() * P, z = pz + rnd() * P, l = rnd(), w = rnd(), h = rnd(), e = mirrorE(x, z); if (e > 1.15) continue; const y = groundY(x, z); if (y > WATER_Y - .25 && y < WATER_Y + .6 && l < .8) add(w < .5 ? reeds[0] : reeds[1], x, z, 1 + w * .4, 1.2 + h * .7); else if (y < WATER_Y - .35 && y > WATER_Y - 1.2 && l < .22 && fbm(x * .09, z * .09) > .05) add(w < .5 ? lotus[0] : lotus[1], x, z, 1.4 + w * .7, 1.2 + h * .5, WATER_Y - .05); } yield; }
    for (const [k, items] of got) { if (!me.on) return; srand(seed + 5); me.sown.push([k, new Set(items.map(it => cellOf(it.x, it.z)))]); sow(k, items); yield; }
  }
  let beat = 0, gx = 1e9, gz = 0, gr = 0;
  return {
    /** the walker is here: see to the low plants round them */
    follow(x: number, z: number, now = false) {
      { const R = U.cullSmall.value, far = Math.hypot(x - gx, z - gz), all = now || far > (R > 100 ? 24 : 12) || R !== gr; if (all) { gx = x; gz = z; gr = R; for (const L of lows.values()) L.dirty = true; }
        for (const L of lows.values()) if (L.dirty) { gather(L, gx, gz); if (!now && far < 40) break; } }      // (one kind a frame; all at once after a leap)
      eye.x = x; eye.z = z; if (beat++ % 15) return; const R = U.cullSmall.value, n = WORLD / P; for (const g of glass) g.m.visible = Math.hypot(g.x - x, g.z - z) < g.r + R * .7;
      for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
        const px = i * P, pz = j * P, key = (j + 9) * 32 + i + 9, d = Math.hypot(Math.max(px - x, 0, x - px - P), Math.max(pz - z, 0, z - pz - P)); let q = patches.get(key);
        if (d < R + 12 && !q) { if (Math.hypot(px + P / 2, pz + P / 2) < 70) continue; q = { on: true, sown: [] }; patches.set(key, q); grow(patch(px, pz, q), () => d / 20); }
        else if (q && d > R + 60) { q.on = false; for (const [k, cells] of q.sown) { const L = lows.get(k)!; for (const c of cells) L.cells.delete(c); } patches.delete(key); }
      }
    },
    /** repaint every kind for a season */
    setSeason(s: Season) { season = s; for (const k of kinds) if (k.t) { k.t.image = k.paint(s); k.t.needsUpdate = true; } },
    /** foliage follows the light of the hour */
    setTint(col: THREE.Color) { tint.copy(col); for (const k of kinds) k.mat?.color.copy(col); },
  };
}
