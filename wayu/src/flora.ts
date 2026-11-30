// Trees, bamboo, shrubs, grass and reeds as instanced billboards. Each kind is painted once per season;
// changing the season repaints the canvases in place, so the placement never moves.
import * as THREE from 'three';
import { groundY, rx, walkable, WATER_Y, GROVE, HUT, LAKE, HILL, MEADOW, SPOT, PAV, POOL, fbm, BRIDGE, FORD } from './terrain';
import { pineArt, mapleArt, bambooArt, grassArt, shrubArt, Season } from './paint';
import { billboardMat, unitPlane, tex } from './mats';
import { ledges, blockers } from './world';
import { srand, rnd, rr } from './util';

type Kind = { paint: (season: Season) => HTMLCanvasElement; sway: number; items: { x: number; y: number; z: number; w: number; h: number }[]; tint?: number };

export function buildFlora(scene: THREE.Scene) {
  const kinds: Kind[] = [];
  const kind = (paint: Kind['paint'], sway: number) => { const k: Kind = { paint, sway, items: [] }; kinds.push(k); return k; };
  const pines = [0, 1, 2, 3].map(i => kind(s => pineArt(i * 41 + 3, s), .25));
  const maples = [0, 1, 2].map(i => kind(s => mapleArt(i * 17 + 2, s, 'maple'), .35));
  const ginkgo = kind(s => mapleArt(91, s, 'ginkgo'), .35);
  const cherry = [0, 1].map(i => kind(s => mapleArt(i * 23 + 7, s, 'cherry'), .35));
  const bamboo = [0, 1, 2].map(i => kind(s => bambooArt(i * 13 + 1, s), .22));
  const grass = [0, 1, 2, 3].map(i => kind(s => grassArt(i * 7 + 1, s), 1.6));
  const shrub = [0, 1].map(i => kind(s => shrubArt(i * 5 + 3, s), .8));
  const reeds = [0, 1].map(i => kind(s => grassArt(i * 11 + 50, s === 'summer' ? 'spring' : s === 'spring' ? 'summer' : s), 1.4));
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const near = (x: number, z: number, px: number, pz: number, r: number) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  /** keep the walking lines, the bridge and the special spots clear */
  const clear = (x: number, z: number, r = 4) => near(x, z, rx(BRIDGE.z), BRIDGE.z, 8 + r) || near(x, z, rx(FORD.z), FORD.z, 6 + r) || near(x, z, HUT.x, HUT.z, 12 + r * 2) || near(x, z, PAV.x, PAV.z, 5 + r)
    || near(x, z, SPOT.rock.x, SPOT.rock.z, 3 + r) || near(x, z, SPOT.herb.x, SPOT.herb.z, 2) || near(x, z, SPOT.boat.x, SPOT.boat.z, 4 + r) || near(x, z, MEADOW.x, MEADOW.z, 12) || near(x, z, SPOT.cranes.x, SPOT.cranes.z, 6);
  const put = (k: Kind, x: number, z: number, w: number, h: number, y = groundY(x, z)) => k.items.push({ x, y: y - .15, z, w, h });

  srand(1234);
  // pines climb the valley walls and cling to the peaks
  for (let i = 0; i < 900 && pines[0].items.length + pines[1].items.length < 900; i++) {
    const z = rr(-160, 165), side = rnd() < .5 ? -1 : 1, d = rr(14, 95), x = rx(z) + side * d, y = groundY(x, z);
    if (y < WATER_Y + .3 || clear(x, z, 2) || fbm(x * .03, z * .03) < -.25) continue;
    const s = rr(.75, 1.3) * (d > 50 ? 1.3 : 1); put(pick(pines), x, z, 7 * s, 10.5 * s);
    if (d < 40 && walkable(x, z)) blockers.push({ x, z, r: .45 });
  }
  for (let i = 0; i < 120; i++) { const a = rnd() * Math.PI * 2, r = HILL.r * rr(.35, .9), x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r; if (clear(x, z, 2)) continue; put(pick(pines), x, z, rr(5, 8), rr(7.5, 12)); blockers.push({ x, z, r: .45 }); }
  for (const l of ledges) put(pick(pines), l.x, l.z, 6 * l.s, 8 * l.s, l.y);
  // broadleaf trees along the banks; cherries by the hut and the lake
  for (let i = 0; i < 260; i++) {
    const z = rr(-100, 80), side = rnd() < .5 ? -1 : 1, d = rr(9, 42), x = rx(z) + side * d;
    if (!walkable(x, z) || clear(x, z) || near(x, z, GROVE.x, GROVE.z, GROVE.r)) continue;
    const s = rr(.8, 1.25); put(rnd() < .12 ? ginkgo : pick(maples), x, z, 7 * s, 8.5 * s); blockers.push({ x, z, r: .4 });
  }
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, e = rr(1.08, 1.4), x = LAKE.x + Math.cos(a) * LAKE.rx * e, z = LAKE.z + Math.sin(a) * LAKE.rz * e;
    if (!walkable(x, z) || clear(x, z, 0)) continue; put(pick(cherry), x, z, rr(5.5, 7.5), rr(6.5, 8.5)); blockers.push({ x, z, r: .4 });
  }
  for (const [lx, lz] of [[-6, -4], [5, -5], [-8, 4]]) put(cherry[0], HUT.x + lx, HUT.z + lz, 6.5, 8);
  // the bamboo grove, dense at the heart with a clearing where the 불로초 grows
  for (let i = 0; i < 700; i++) {
    const a = rnd() * Math.PI * 2, r = GROVE.r * Math.sqrt(rnd()), x = GROVE.x + Math.cos(a) * r, z = GROVE.z + Math.sin(a) * r;
    if (near(x, z, SPOT.herb.x, SPOT.herb.z, 3.2) || !walkable(x, z)) continue;
    // a winding path through the grove
    const pz = GROVE.z + Math.sin((x - GROVE.x) * .18) * 5; if (Math.abs(z - pz) < 1.6 && !near(x, z, SPOT.herb.x, SPOT.herb.z, 6)) continue;
    put(pick(bamboo), x, z, rr(2.2, 3), rr(11, 15)); if (rnd() < .5) blockers.push({ x, z, r: .35 });
  }
  // shrubs and grass
  for (let i = 0; i < 4200; i++) {
    const z = rr(-118, 140), x = rx(z) + rr(-70, 70);
    if (!walkable(x, z) || near(x, z, PAV.x, PAV.z, 3.5) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 1.5)) continue;
    const meadow = near(x, z, MEADOW.x, MEADOW.z, 16);
    if (rnd() < .09 && !meadow) put(pick(shrub), x, z, rr(1.6, 2.6), rr(1, 1.6));
    else put(pick(grass), x, z, rr(.7, 1.2) * (meadow ? 1.2 : 1), rr(.6, 1.1) * (meadow ? 1.25 : 1));
  }
  // reeds at the water's edge
  for (let i = 0; i < 3000; i++) {
    const z = rr(-108, 130), x = rx(z) + rr(-50, 50), y = groundY(x, z);
    if (y < WATER_Y - .25 || y > WATER_Y + .5 || near(x, z, SPOT.boat.x, SPOT.boat.z, 3) || near(x, z, rx(BRIDGE.z), BRIDGE.z, 3) || Math.abs(z - FORD.z) < 1.2) continue;
    put(pick(reeds), x, z, rr(.9, 1.4), rr(1.2, 2));
  }
  for (let i = 0; i < 20; i++) { const a = rr(-1, 1) + Math.PI * 1.5, r = POOL.r * rr(1.2, 1.7); put(pick(pines), POOL.x + Math.cos(a) * r * 1.4, POOL.z + Math.sin(a) * r - 6, 6, 9, groundY(POOL.x + Math.cos(a) * r * 1.4, POOL.z + Math.sin(a) * r - 6)); }
  // 천년송: one huge old pine leaning over the river
  const old = kind(s => pineArt(777, s), .12); put(old, SPOT.pine.x, SPOT.pine.z, 17, 22); blockers.push({ x: SPOT.pine.x, z: SPOT.pine.z, r: 1.2 });

  const meshes: { k: Kind; mesh: THREE.InstancedMesh; t: THREE.CanvasTexture }[] = [];
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const k of kinds) {
    if (!k.items.length) continue;
    const t = tex(k.paint('spring')), mat = billboardMat(t, k.sway);
    const mesh = new THREE.InstancedMesh(unitPlane, mat, k.items.length); mesh.frustumCulled = false;
    k.items.forEach((it, i) => { m4.makeScale(it.w, it.h, 1); m4.setPosition(it.x, it.y, it.z); mesh.setMatrixAt(i, m4); const v = .86 + rnd() * .2; mesh.setColorAt(i, c.setRGB(v, v, v * .98)); });
    scene.add(mesh); meshes.push({ k, mesh, t });
  }
  return {
    /** repaint every kind for a season */
    setSeason(s: Season) { for (const m of meshes) { m.t.image = m.k.paint(s); m.t.needsUpdate = true; } },
    /** foliage follows the light of the hour */
    setTint(col: THREE.Color) { for (const m of meshes) (m.mesh.material as THREE.MeshBasicMaterial).color.copy(col); },
    count: () => meshes.reduce((a, m) => a + m.mesh.count, 0),
  };
}
