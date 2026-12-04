// 자취: what friends leave behind where they sat. Each 산수 유형 leaves its own kind of thing (a cairn, a cup still
// steaming, a jar of fireflies...), always at one of the named places so it can be found and told of by name.
// A trace not yet looked at sends up a thin column of light that can be seen from far off.
import * as THREE from 'three';
import { floorY, walkable, PAVS } from './terrain';
import { glowArt } from './paint';
import { tex } from './mats';
import type { Trace } from './net';

/** one kind per 산수 유형 (the same order as TYPES) */
export const TRACE_KINDS: { name: string; icon: string }[] = [
  { name: '돌탑', icon: '🪨' }, { name: '거문고 한 줄', icon: '🎵' }, { name: '꽃잎 방석', icon: '🌸' }, { name: '바위에 적은 시 한 구절', icon: '📜' },
  { name: '대나무에 매단 글귀', icon: '🎋' }, { name: '김이 나는 찻잔', icon: '🍵' }, { name: '매화 가지', icon: '🌺' }, { name: '펼쳐 둔 책', icon: '📖' },
  { name: '단풍잎 책갈피', icon: '🍁' }, { name: '종이배', icon: '⛵' }, { name: '반딧불 유리병', icon: '✨' }, { name: '솔방울 더미', icon: '🌰' },
];
export const traceKind = (ty: number) => TRACE_KINDS[ty] || TRACE_KINDS[0];
export const traceKey = (t: { na: number; nb: number; ty: number; pl: number }) => `${t.na}.${t.nb}.${t.ty}.${t.pl}`;

const mats = new Map<number, THREE.MeshLambertMaterial>();
const lam = (c: number) => { let m = mats.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); mats.set(c, m); } return m; };
function mesh(g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(g, lam(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; return m; }
const sph = (r: number, sy = 1) => { const g = new THREE.SphereGeometry(r, 9, 7); g.scale(1, sy, 1); return g; };
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n);

type Live = { steam?: THREE.Sprite; flies?: THREE.Sprite[] };
/** the thing itself, about knee high at most */
function make(kind: number, glow: THREE.Texture): [THREE.Group, Live] {
  const g = new THREE.Group(), live: Live = {};
  const add = (...m: THREE.Object3D[]) => m.forEach(o => g.add(o));
  switch (kind) {
    case 1: add(mesh(box(1.1, .07, .26), 0x5a3a22, 0, .05), ...[-.08, -.03, .02, .07].map(z => mesh(box(1, .01, .008), 0xe8e0d0, 0, .095, z)), mesh(box(.06, .05, .2), 0x2a1a12, .4, .11)); break;
    case 2: add(mesh(cyl(.45, .45, .03, 18), 0xe0b0bc, 0, .02), ...Array.from({ length: 9 }, (_, i) => mesh(sph(.06, .2), i % 2 ? 0xf2c8d4 : 0xe890a8, Math.cos(i * 2.3) * .55, .03, Math.sin(i * 2.3) * .5))); break;
    case 3: { const r = new THREE.DodecahedronGeometry(.4); r.scale(1.2, .8, 1); add(mesh(r, 0x8a8478, 0, .3), mesh(box(.28, .4, .01), 0xf2ead6, 0, .5, .36, -.25), ...[-.06, 0, .06].map(x => mesh(box(.012, .3, .004), 0x1b1820, x, .5, .37, -.25))); break; }
    case 4: add(mesh(cyl(.035, .04, 1.4, 7), 0x6f8a4a, 0, .7), mesh(cyl(.042, .042, .03, 7), 0x55703a, 0, .5), mesh(cyl(.042, .042, .03, 7), 0x55703a, 0, 1.05), mesh(box(.1, .34, .005), 0xf2ead6, .06, .95, 0, 0, 0, .08), mesh(box(.004, .2, .002), 0x1b1820, .06, .95, .004, 0, 0, .08)); break;
    case 5: { add(mesh(cyl(.25, .25, .03, 16), 0x4a3222, 0, .02), mesh(cyl(.07, .05, .08, 12), 0xe8e0d0, 0, .08)); const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, opacity: .3 })); st.scale.setScalar(.25); g.add(st); live.steam = st; break; }
    case 6: add(mesh(cyl(.015, .025, .9, 5), 0x4a3222, 0, .3, 0, 0, 0, .9), mesh(cyl(.01, .015, .35, 5), 0x4a3222, .15, .42, 0, 0, 0, -.3), ...Array.from({ length: 8 }, (_, i) => mesh(sph(.045), i % 3 ? 0xc8304a : 0xf0c0c8, -.3 + i * .09, .18 + i * .05 + (i % 2) * .05, (i % 2 - .5) * .06))); break;
    case 7: add(mesh(box(.3, .02, .42), 0x6a3a2a, -.15, .02, 0, 0, 0, .12), mesh(box(.3, .02, .42), 0x6a3a2a, .15, .02, 0, 0, 0, -.12), mesh(box(.28, .02, .4), 0xeee6d2, -.14, .04, 0, 0, 0, .12), mesh(box(.28, .02, .4), 0xeee6d2, .14, .04, 0, 0, 0, -.12)); break;
    case 8: add(...Array.from({ length: 7 }, (_, i) => { const l = new THREE.CircleGeometry(.12, 5); l.rotateX(-Math.PI / 2); return mesh(l, [0xc8402a, 0xd87a2a, 0xb83a2a][i % 3], i * .35 - 1, .02 + i * .002, Math.sin(i * 1.7) * .15, 0, i, 0); })); break;
    case 9: { const hull = new THREE.ConeGeometry(.2, .55, 3); hull.rotateZ(Math.PI / 2); hull.scale(1, .5, 1); add(mesh(hull, 0xf2ead6, 0, .08), mesh(new THREE.ConeGeometry(.1, .25, 3), 0xf2ead6, 0, .26)); break; }
    case 10: {
      const jar = new THREE.Mesh(cyl(.13, .13, .32, 14), new THREE.MeshLambertMaterial({ color: 0xcfe0d8, transparent: true, opacity: .35, depthWrite: false })); jar.position.y = .17; add(jar, mesh(cyl(.09, .1, .05, 12), 0x6a4a2a, 0, .35));
      live.flies = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xf2f0a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(.12); g.add(s); return s; });
      break;
    }
    case 11: add(...Array.from({ length: 6 }, (_, i) => { const c = new THREE.ConeGeometry(.07, .17, 7); return mesh(c, 0x6a4a2a, Math.cos(i * 2.1) * (i < 4 ? .15 : .04), .08 + (i >= 4 ? .1 : 0), Math.sin(i * 2.1) * (i < 4 ? .15 : .04), 1.2 + i, i, 0); })); break;
    default: add(mesh(sph(.26, .45), 0x8a8478, 0, .1), mesh(sph(.2, .45), 0x9a948a, .02, .27), mesh(sph(.14, .5), 0x7a746a, -.01, .41), mesh(sph(.09, .6), 0x8a8478, 0, .52));
  }
  return [g, live];
}

export function buildTraces(scene: THREE.Scene, places: { name: string; x: number; z: number; r: number }[], free: (x: number, z: number) => boolean) {
  const glow = tex(glowArt(255, 236, 200)), glow2 = tex(glowArt(255, 180, 110));
  type Item = { tr: Trace; obj: THREE.Group; live: Live; beam: THREE.Group; glow: THREE.Sprite; k: number; pos: THREE.Vector3; lit: boolean };
  // a small red lantern floating above a trace not yet looked at: red reads from far off on the paper, and it glows at night
  const lanternGeo = new THREE.CylinderGeometry(.2, .2, .34, 12), capGeo = new THREE.CylinderGeometry(.21, .21, .05, 12), tasselGeo = new THREE.CylinderGeometry(.012, .012, .3, 4);
  const lanternM = new THREE.MeshLambertMaterial({ color: 0xc0392b, emissive: 0x3a0a06 }), capM = new THREE.MeshLambertMaterial({ color: 0x2f3f6a }), tasselM = new THREE.MeshLambertMaterial({ color: 0xb8322a });
  const items = new Map<string, Item>();
  /** where at its place a trace sits: on a pavilion's floor, or on open ground near the place; the same spot every time */
  function spot(tr: Trace) {
    const pl = places[tr.pl]; if (!pl) return null;
    let h = 0; for (const ch of traceKey(tr)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const a0 = (h % 360) / 180 * Math.PI, pv = PAVS.find(p => p.name === pl.name);
    if (pv) return new THREE.Vector3(pv.x + Math.sin(a0) * 1.5, pv.y, pv.z + Math.cos(a0) * 1.5);
    for (let r = 3 + (h % 4); r < pl.r + 14; r += 1.5) for (let k = 0; k < 10; k++) {
      const a = a0 + k * .63, x = pl.x + Math.sin(a) * r, z = pl.z + Math.cos(a) * r;
      if (walkable(x, z) && free(x, z)) return new THREE.Vector3(x, floorY(x, z), z);
    }
    return null;
  }
  return {
    /** show these traces; `lit` ones (a friend's, not yet looked at) send up their light */
    set(list: Trace[], lit: (t: Trace) => boolean) {
      const keep = new Set<string>();
      for (const tr of list) {
        const key = traceKey(tr); keep.add(key);
        let it = items.get(key);
        if (it && it.tr.t !== tr.t) { scene.remove(it.obj); scene.remove(it.beam); items.delete(key); it = undefined; }
        if (!it) {
          const pos = spot(tr); if (!pos) continue;
          const [obj, live] = make(tr.ty, glow); obj.position.copy(pos); obj.rotation.y = (tr.t % 628) / 100; obj.scale.setScalar(1.35); scene.add(obj);
          const beam = new THREE.Group(), body = new THREE.Mesh(lanternGeo, lanternM); beam.add(body);
          for (const y of [-.19, .19]) { const c = new THREE.Mesh(capGeo, capM); c.position.y = y; beam.add(c); }
          const ts = new THREE.Mesh(tasselGeo, tasselM); ts.position.y = -.36; beam.add(ts);
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.scale.setScalar(2.2); beam.add(halo);
          beam.position.set(pos.x, pos.y + 2.6, pos.z); beam.scale.setScalar(0); scene.add(beam);
          it = { tr, obj, live, beam, glow: halo, k: 0, pos, lit: false }; items.set(key, it);
        }
        it.tr = tr; it.lit = lit(tr);
      }
      for (const [k, it] of items) if (!keep.has(k)) { scene.remove(it.obj); scene.remove(it.beam); items.delete(k); }
    },
    relight(lit: (t: Trace) => boolean) { for (const it of items.values()) it.lit = lit(it.tr); },
    update(t: number, night = 0) {
      for (const it of items.values()) {
        it.k += ((it.lit ? 1 : 0) - it.k) * .08; it.beam.visible = it.k > .01;
        if (it.beam.visible) {
          it.beam.scale.setScalar(it.k * 1.5); it.beam.position.y = it.pos.y + 2.6 + Math.sin(t * .9 + it.pos.x) * .18; it.beam.rotation.z = Math.sin(t * .7 + it.pos.z) * .08;
          (it.glow.material as THREE.SpriteMaterial).opacity = it.k * (.15 + night * .8);
        }
        if (it.live.steam) { const k = (t * .4 + it.pos.z) % 1; it.live.steam.position.y = .15 + k * .5; (it.live.steam.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * .3; }
        if (it.live.flies) it.live.flies.forEach((f, i) => { f.position.set(Math.sin(t * 1.1 + i * 2) * .07, .17 + Math.sin(t * 1.7 + i) * .1, Math.cos(t * .9 + i * 3) * .07); (f.material as THREE.SpriteMaterial).opacity = .5 + Math.sin(t * 3 + i * 1.3) * .4; });
      }
    },
    /** the closest trace within reach */
    near(p: THREE.Vector3, reach = 2.2) { let best: Item | null = null, bd = reach; for (const it of items.values()) { const d = Math.hypot(it.pos.x - p.x, it.pos.z - p.z); if (d < bd) { bd = d; best = it; } } return best ? { tr: best.tr, pos: best.pos } : null; },
    /** lit traces, nearest first (for the edge lanterns) */
    lit(p: THREE.Vector3) { return [...items.values()].filter(i => i.lit).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).map(i => ({ tr: i.tr, pos: i.pos })); },
    posOf(tr: Trace) { return items.get(traceKey(tr))?.pos || null; },
  };
}
