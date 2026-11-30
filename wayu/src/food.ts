// Things to eat that turn up by the paths, a few at a time, different each season: a steamed potato in spring,
// corn in summer, roast chestnuts in autumn, a baked sweet potato in winter... Eat one and another turns up elsewhere later.
import * as THREE from 'three';
import { PATHS, walkable, floorY } from './terrain';
import { Season } from './paint';
import { glowArt } from './paint';
import { tex } from './mats';
import { rr, TAU } from './util';

type Food = { name: string; obj: string; line: string; col: number; hot?: boolean; make: () => THREE.Object3D };
const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
function g(...parts: [THREE.BufferGeometry, number, number?, number?, number?, number?][]) {
  const o = new THREE.Group();
  for (const [geo, c, x = 0, y = 0, z = 0, rz = 0] of parts) { const m = new THREE.Mesh(geo, lam(c)); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; o.add(m); }
  return o;
}
const S = (r: number, sx = 1, sy = 1, sz = 1) => { const s = new THREE.SphereGeometry(r, 10, 8); s.scale(sx, sy, sz); return s; };
/** a leaf or a little plate under each thing, so it reads as set down on purpose */
const leaf = () => { const c = new THREE.CircleGeometry(.24, 12); c.rotateX(-Math.PI / 2); c.scale(1.3, 1, .9); return c; };

const FOODS: Record<Season, Food[]> = {
  spring: [
    { name: '찐 감자', obj: '을', line: '포슬포슬한 감자, 손이 따뜻해진다.', col: 0xc9a46a, hot: true, make: () => g([leaf(), 0x5f7f4a], [S(.09, 1.3, .9, 1), 0xc9a46a, -.06, .07], [S(.08, 1.2, .85, 1), 0xb8925a, .08, .06, .04]) },
    { name: '쑥떡', obj: '을', line: '쑥 향이 입안 가득 퍼진다.', col: 0x6f8a4a, make: () => g([leaf(), 0x7f9f5a], [S(.1, 1.3, .5, 1), 0x6f8a4a, 0, .05], [S(.09, 1.3, .5, 1), 0x7a9654, .05, .1, .03]) },
    { name: '진달래 화전', obj: '을', line: '꽃잎 얹은 화전, 봄이 입안에 핀다.', col: 0xe8d8b0, make: () => g([new THREE.CylinderGeometry(.14, .14, .03, 16), 0xe8d8b0, 0, .02], [S(.035, 1, .3, 1), 0xd0457a, 0, .045], [S(.03, 1, .3, 1), 0xd0457a, .04, .045, .03]) },
  ],
  summer: [
    { name: '찰옥수수', obj: '를', line: '톡톡 터지는 찰옥수수, 여름 맛이다.', col: 0xe8c84a, hot: true, make: () => g([leaf(), 0x5f7f4a], [new THREE.CapsuleGeometry(.06, .2, 4, 8), 0xe8c84a, 0, .07, 0, Math.PI / 2], [new THREE.ConeGeometry(.07, .18, 5), 0x6f9a4a, -.18, .07, 0, Math.PI / 2]) },
    { name: '수박 한 조각', obj: '을', line: '시원한 수박, 단물이 턱으로 흐른다.', col: 0xd8404a, make: () => { const w = new THREE.CylinderGeometry(.2, .2, .07, 12, 1, false, 0, Math.PI * .45); return g([w, 0xd8404a, 0, .1, 0], [new THREE.CylinderGeometry(.21, .21, .072, 12, 1, false, 0, Math.PI * .45), 0x3a6a3a, 0, .099, 0]); } },
    { name: '산딸기', obj: '를', line: '새콤달콤한 산딸기 한 줌.', col: 0xc8303a, make: () => g([leaf(), 0x5f7f4a], ...Array.from({ length: 7 }, (_, i) => [S(.035), 0xc8303a, Math.cos(i) * .07, .04, Math.sin(i * 1.7) * .06] as [THREE.BufferGeometry, number, number, number, number])) },
  ],
  autumn: [
    { name: '군밤', obj: '을', line: '호호 불어 까먹는 군밤, 고소하다.', col: 0x6a3a22, hot: true, make: () => g([leaf(), 0xb8742a], ...Array.from({ length: 5 }, (_, i) => [S(.05, 1, .8, 1), 0x6a3a22, Math.cos(i * 1.3) * .08, .045, Math.sin(i * 1.3) * .07] as [THREE.BufferGeometry, number, number, number, number])) },
    { name: '홍시', obj: '를', line: '말랑한 홍시, 꿀처럼 달다.', col: 0xe0602a, make: () => g([leaf(), 0xb8742a], [S(.1, 1, .85, 1), 0xe0602a, 0, .09], [new THREE.CylinderGeometry(.05, .05, .015, 4), 0x4a5a2a, 0, .175]) },
    { name: '찐 고구마', obj: '를', line: '속이 노란 고구마, 목이 메도록 달다.', col: 0x8a3a4a, hot: true, make: () => g([leaf(), 0xb8742a], [S(.07, 2, .9, 1), 0x8a3a4a, 0, .07]) },
  ],
  winter: [
    { name: '군고구마', obj: '를', line: '김이 나는 군고구마, 손끝까지 따뜻하다.', col: 0x5a2a2a, hot: true, make: () => g([new THREE.CylinderGeometry(.2, .2, .02, 14), 0x8a8478, 0, .01], [S(.07, 2, .9, 1), 0x5a2a2a, 0, .07]) },
    { name: '군밤', obj: '을', line: '호호 불어 까먹는 군밤, 고소하다.', col: 0x6a3a22, hot: true, make: () => g([new THREE.CylinderGeometry(.2, .2, .02, 14), 0x8a8478, 0, .01], ...Array.from({ length: 5 }, (_, i) => [S(.05, 1, .8, 1), 0x6a3a22, Math.cos(i * 1.3) * .08, .05, Math.sin(i * 1.3) * .07] as [THREE.BufferGeometry, number, number, number, number])) },
    { name: '곶감', obj: '을', line: '쫀득한 곶감, 겨울이 달다.', col: 0xb8582a, make: () => g([new THREE.CylinderGeometry(.2, .2, .02, 14), 0x8a8478, 0, .01], [S(.08, 1, .45, 1), 0xb8582a, -.05, .05], [S(.08, 1, .45, 1), 0xa8502a, .07, .05, .03]) },
  ],
};

export function buildFood(scene: THREE.Scene) {
  const N = 16;
  const steamTex = tex(glowArt(255, 255, 255));
  const slots: { grp: THREE.Group; food: Food | null; wait: number; steam: THREE.Sprite[] }[] = [];
  let season: Season = 'spring';
  function spot() {
    for (let k = 0; k < 30; k++) {
      const p = PATHS[Math.floor(Math.random() * PATHS.length)], j = 1 + Math.floor(Math.random() * (p.length - 1)), t = Math.random();
      const [ax, az] = p[j - 1], [bx, bz] = p[j], L = Math.hypot(bx - ax, bz - az) || 1, side = Math.random() < .5 ? -1 : 1, off = rr(.9, 1.6);
      const x = ax + (bx - ax) * t - (bz - az) / L * side * off, z = az + (bz - az) * t + (bx - ax) / L * side * off;
      if (walkable(x, z) && !slots.some(s => s.food && Math.hypot(s.grp.position.x - x, s.grp.position.z - z) < 25)) return [x, z];
    }
    return null;
  }
  function place(s: typeof slots[number]) {
    const at = spot(); if (!at) { s.wait = 5; return; }
    s.grp.clear(); s.steam = [];
    const list = FOODS[season], f = list[Math.floor(Math.random() * list.length)];
    s.food = f; s.grp.add(f.make()); s.grp.position.set(at[0], floorY(at[0], at[1]) + .01, at[1]); s.grp.rotation.y = rr(0, TAU); s.grp.scale.setScalar(1.8); s.grp.visible = true;
    if (f.hot) for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.ph = i / 3; s.grp.add(sp); s.steam.push(sp); }
  }
  for (let i = 0; i < N; i++) { const grp = new THREE.Group(); scene.add(grp); slots.push({ grp, food: null, wait: 0, steam: [] }); }
  slots.forEach(place);
  return {
    setSeason(s: Season) { if (s === season) return; season = s; slots.forEach(place); },
    /** the closest thing to eat within reach */
    near(p: THREE.Vector3) { let best: typeof slots[number] | null = null, bd = 1.7; for (const s of slots) { if (!s.food) continue; const d = Math.hypot(s.grp.position.x - p.x, s.grp.position.z - p.z); if (d < bd) { bd = d; best = s; } } return best; },
    /** where the food is now (for checks) */
    list: () => slots.filter(s => s.food).map(s => ({ name: s.food!.name, x: s.grp.position.x, z: s.grp.position.z })),
    eat(s: typeof slots[number]) { const f = s.food!; s.food = null; s.grp.visible = false; s.wait = rr(50, 110); return f; },
    update(dt: number, t: number) {
      for (const s of slots) {
        if (!s.food) { s.wait -= dt; if (s.wait <= 0) place(s); continue; }
        for (const sp of s.steam) { const k = (t * .35 + sp.userData.ph) % 1; sp.position.set(Math.sin(t + sp.userData.ph * 7) * .05, .15 + k * .7, 0); sp.scale.setScalar(.12 + k * .3); (sp.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * .35; }
      }
    },
  };
}
export type FoodSys = ReturnType<typeof buildFood>;
