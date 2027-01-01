// Trees, bamboo, flowers, grass, reeds and lotus as instanced billboards. Each kind is painted once per season;
// changing the season repaints the canvases in place, so the placement never moves.
// The land is left open: trees stand in groves with meadows between them, cherries line the paths,
// and two broad flower fields change with the seasons.
import * as THREE from 'three';
import { groundY, rx, walkable, wet, pathD, edgeR, PATHS, WATER_Y, GROVE, HUT, LAKE, MEADOW, FLOWER, FIELD, SPOT, PAVS, POOL, KNOLL, fbm, BRIDGE, FORD, lakeE } from './terrain';
import { pineArt, mapleArt, bambooArt, grassArt, shrubArt, flowerArt, lotusArt, Season } from './paint';
import { billboardMat, unitPlane, tex } from './mats';
import { ledges, blockers } from './world';
import { srand, rnd, rr, TAU } from './util';

type Kind = { paint: (season: Season) => HTMLCanvasElement; sway: number; small?: boolean; items: { x: number; y: number; z: number; w: number; h: number }[] };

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
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const near = (x: number, z: number, px: number, pz: number, r: number) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  const nearPav = (x: number, z: number, r: number) => PAVS.some(p => near(x, z, p.x, p.z, r));
  const inside = (x: number, z: number, m = 4) => Math.hypot(x, z) < edgeR(Math.atan2(z, x)) - m;
  /** keep paths, bridge, ford, pavilions and the open meadows clear of trees */
  const clearOfTrees = (x: number, z: number) => pathD(x, z) < 3.5 || nearPav(x, z, 9) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 10) || near(x, z, rx(FORD.z), FORD.z, 7) || near(x, z, HUT.x, HUT.z, 12)
    || near(x, z, SPOT.rock.x, SPOT.rock.z, 4) || near(x, z, SPOT.boat.x, SPOT.boat.z, 6) || near(x, z, MEADOW.x, MEADOW.z, 16) || near(x, z, SPOT.cranes.x, SPOT.cranes.z, 8)
    || near(x, z, FLOWER.x, FLOWER.z, FLOWER.r * .8) || near(x, z, FIELD.x, FIELD.z, FIELD.r) || near(x, z, GROVE.x, GROVE.z, GROVE.r + 2) || wet(x, z);
  const put = (k: Kind, x: number, z: number, w: number, h: number, y = groundY(x, z)) => k.items.push({ x, y: y - .15, z, w, h });
  const tree = (k: Kind, x: number, z: number, w: number, h: number) => { put(k, x, z, w, h); if (walkable(x, z)) blockers.push({ x, z, r: .42 }); };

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
  for (let a = 0; a < TAU; a += .045) { if (rnd() < .45) continue; const r = edgeR(a) - rr(1.5, 6), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearPav(x, z, 7) || pathD(x, z) < 3) continue; put(pick(pines), x, z, rr(5, 8), rr(6.5, 10)); }
  for (const l of ledges) put(pick(pines), l.x, l.z, 6 * l.s, 8 * l.s, l.y);
  // 벚꽃길: cherries along the main paths, both sides
  for (const pi of [0, 1, 3, 5]) {
    const p = PATHS[pi];
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let t = 4; t < L - 4; t += rr(8, 11)) for (const side of [-1, 1]) {
        const x = ax + (bx - ax) * t / L + nx * side * rr(3.6, 4.6), z = az + (bz - az) * t / L + nz * side * rr(3.6, 4.6);
        if (!walkable(x, z) || wet(x, z) || nearPav(x, z, 5) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 9)) continue;
        tree(pick(cherry), x, z, rr(6, 7.5), rr(7, 8.5));
      }
    }
  }
  // 매화 by the hut and the lake pavilion
  for (const [cx, cz, n] of [[HUT.x, HUT.z, 6], [PAVS[3].x, PAVS[3].z, 4]] as [number, number, number][]) for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = rr(6, 11), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!walkable(x, z) || pathD(x, z) < 2) continue; tree(pick(plum), x, z, rr(5, 6.5), rr(5.5, 7)); }
  // the bamboo grove, with a winding path through it
  for (let i = 0; i < 650; i++) {
    const a = rnd() * TAU, r = GROVE.r * Math.sqrt(rnd()), x = GROVE.x + Math.cos(a) * r, z = GROVE.z + Math.sin(a) * r;
    if (!walkable(x, z) || pathD(x, z) < 2) continue;
    const pz = GROVE.z + Math.sin((x - GROVE.x) * .18) * 5; if (Math.abs(z - pz) < 1.6) continue;
    put(pick(bamboo), x, z, rr(2.2, 3), rr(11, 15)); if (rnd() < .5) blockers.push({ x, z, r: .35 });
  }
  // flower fields: thick on the flower hill and in the far meadow, scattered along the path edges
  const flowers = (k: Kind[], cx: number, cz: number, R: number, n: number) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = R * Math.sqrt(rnd()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!walkable(x, z) || pathD(x, z) < 1.4 || nearPav(x, z, 3.4)) continue; put(pick(k), x, z, rr(.9, 1.4), rr(.8, 1.3)); } };
  flowers(flA, FLOWER.x, FLOWER.z, FLOWER.r, Math.round(4800 * density));
  flowers(flB, FIELD.x, FIELD.z, FIELD.r, Math.round(3000 * density));
  for (let i = 0; i < 900 * density; i++) { const p = pick(PATHS), j = 1 + Math.floor(rnd() * (p.length - 1)), t = rnd(), [ax, az] = p[j - 1], [bx, bz] = p[j], side = rnd() < .5 ? -1 : 1, L = Math.hypot(bx - ax, bz - az) || 1; const x = ax + (bx - ax) * t - (bz - az) / L * side * rr(1.8, 3), z = az + (bz - az) * t + (bx - ax) / L * side * rr(1.8, 3); if (!walkable(x, z) || pathD(x, z) < 1.4) continue; put(pick(rnd() < .5 ? flA : flB), x, z, rr(.8, 1.1), rr(.7, 1)); }
  // grass and shrubs across the meadows
  for (let i = 0; i < 34000 * density; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 165, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!walkable(x, z) || pathD(x, z) < 1.3 || nearPav(x, z, 3.4) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 1.5)) continue;
    if (fbm(x * .16 + 11, z * .16 - 4) < .02 + rnd() * .22 - .16 * (pathD(x, z) < 2.4 ? 1 : 0)) continue;   // in drifts, and along the path's edges
    const meadow = near(x, z, MEADOW.x, MEADOW.z, 16);
    if (rnd() < .018 && !meadow) put(pick(shrub), x, z, rr(1.6, 2.6), rr(1, 1.6));
    else put(pick(grass), x, z, rr(.8, 1.5), rr(.35, .68));
  }
  // reeds at the water's edge, lotus in the lake's shallows
  for (let i = 0; i < 4000 * density; i++) {
    const z = rr(-90, 100), x = (z < 55 ? rx(z) : LAKE.x) + rr(-40, 40), y = groundY(x, z);
    if (!wet(x, z) || y < WATER_Y - .25 || y > WATER_Y + .6 || near(x, z, SPOT.boat.x, SPOT.boat.z, 4) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 3) || Math.abs(z - FORD.z) < 1.4) continue;
    put(pick(reeds), x, z, rr(.9, 1.4), rr(1.2, 2));
  }
  for (let i = 0; i < 900; i++) { const a = rnd() * TAU, e = rr(.55, .95), x = LAKE.x + Math.cos(a) * LAKE.rx * e, z = LAKE.z + Math.sin(a) * LAKE.rz * e, y = groundY(x, z); if (y > WATER_Y - .3 || y < WATER_Y - 1.8 || lakeE(x, z) > 1 || near(x, z, SPOT.boat.x, SPOT.boat.z, 7) || near(x, z, SPOT.turtle.x, SPOT.turtle.z, 4)) continue; put(pick(lotus), x, z, rr(1.4, 2.2), rr(1.2, 1.8), WATER_Y - .05); }
  for (let i = 0; i < 16; i++) { const a = rr(-1, 1) + Math.PI * 1.5, r = POOL.r * rr(1.4, 2); const x = POOL.x + Math.cos(a) * r * 1.5, z = POOL.z + Math.sin(a) * r - 6; put(pick(pines), x, z, 6, 9); }
  // 천년송: one huge old pine leaning out over the clouds
  const old = kind(s => pineArt(777, s), .12); put(old, SPOT.pine.x, SPOT.pine.z, 17, 21); blockers.push({ x: SPOT.pine.x, z: SPOT.pine.z, r: 1.4 });

  const meshes: { k: Kind; mesh: THREE.InstancedMesh; t: THREE.CanvasTexture }[] = [];
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const k of kinds) {
    if (!k.items.length) continue;
    const t = tex(k.paint('spring')), mat = billboardMat(t, k.sway, k.small);
    const mesh = new THREE.InstancedMesh(unitPlane, mat, k.items.length); mesh.frustumCulled = false;
    k.items.forEach((it, i) => { m4.makeScale(it.w, it.h, 1); m4.setPosition(it.x, it.y, it.z); mesh.setMatrixAt(i, m4); const v = .86 + rnd() * .2; mesh.setColorAt(i, c.setRGB(v, v, v * .98)); });
    scene.add(mesh); meshes.push({ k, mesh, t });
  }
  return {
    /** repaint every kind for a season */
    setSeason(s: Season) { for (const m of meshes) { m.t.image = m.k.paint(s); m.t.needsUpdate = true; } },
    /** foliage follows the light of the hour */
    setTint(col: THREE.Color) { for (const m of meshes) (m.mesh.material as THREE.MeshBasicMaterial).color.copy(col); },
  };
}
