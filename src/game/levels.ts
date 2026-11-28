import { CHAPTERS, WaveDef, Weather } from './data';

/** One-way platforms on the fighting line: you walk underneath and land on top (↓ + 점프 drops through). */
export type PlatKind = 'roof' | 'bridge' | 'bench' | 'scaffold';
export type Plat = { x0: number; x1: number; y: number; kind: PlatKind; seed: number };
/** Ghosts waiting along the road; they wake when the hero comes within reach. `y` puts them on a platform. */
export type Group = { x: number; types: string[]; y?: number; done?: boolean };
export type Jar = { x: number; y: number; broken?: boolean; seed: number; loot: 'soul' | 'cake' | 'spirit' };
/** A 결계 arena: the road seals on both sides until its mission is done. */
export type Zone = { x0: number; x1: number; wave: WaveDef; done?: boolean; boss?: string };
export type NodeKind = 'battle' | 'elite' | 'inn' | 'shrine' | 'boss';
export type Stage = { kind: NodeKind; name: string; len: number; plats: Plat[]; groups: Group[]; jars: Jar[]; zones: Zone[]; weather: Weather };

/** small seeded RNG so a map node always builds the same road */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { f, r: (a0: number, b0: number) => a0 + (b0 - a0) * f(), pick: <T>(l: T[]) => l[Math.floor(f() * l.length)], i: (n: number) => Math.floor(f() * n) };
}

const NAMES: Record<string, string[]> = {
  hanyang: ['피맛골', '운종가', '청계 천변', '배오개 장터', '돈의문 길', '남촌 골목', '소광통 다리', '구리개'],
  bamboo: ['죽림 오솔길', '대숲 고개', '바람골', '서낭 고개', '댓잎 개울', '안개 계곡'],
};

export function buildStage(chapter: number, kind: NodeKind, seed: number): Stage {
  const ch = CHAPTERS[chapter], R = rng(seed), bamboo = ch.theme === 'bamboo';
  const pool = ch.waves.filter(w => !w.boss);
  const plats: Plat[] = [], groups: Group[] = [], jars: Jar[] = [], zones: Zone[] = [];
  let x = 14;
  const loot = (): Jar['loot'] => { const v = R.f(); return v < .55 ? 'soul' : v < .82 ? 'cake' : 'spirit'; };
  const jar = (jx: number, jy = 0) => jars.push({ x: jx, y: jy, seed: R.i(999), loot: loot() });
  const foes = (n: number, mix: string) => Array.from({ length: n }, () => ({ g: 'grunt', s: 'shield', b: 'bomber', d: 'dokkaebi', w: 'wraith', a: 'archer' } as Record<string, string>)[mix[R.i(mix.length)]]);
  const tier = chapter + (kind === 'elite' ? 1 : 0);
  const P = (x0: number, x1: number, y: number, k: PlatKind) => plats.push({ x0, x1, y, kind: k, seed: R.i(9999) });
  const plat = bamboo ? 'scaffold' : 'roof';
  // road pieces
  const chunks: Record<string, () => void> = {
    street() {
      jar(x + 5); if (R.f() < .5) jar(x + 6.2);
      groups.push({ x: x + 15, types: foes(2 + tier, bamboo ? 'ggwbs' : 'ggsb') }); x += 24;
    },
    roofs() {
      P(x + 3, x + 10, 2.6, plat); P(x + 13, x + 21, 3.9, plat); P(x + 24, x + 31, 2.6, plat);
      groups.push({ x: x + 17, types: ['archer'], y: 3.9 }); jar(x + 19.5, 3.9);
      groups.push({ x: x + 25, types: foes(1 + tier, 'ggb') }); x += 35;
    },
    bridge() {
      P(x + 3, x + 26, 2.3, bamboo ? 'scaffold' : 'bridge');
      groups.push({ x: x + 24, types: ['archer'], y: 2.3 }); groups.push({ x: x + 14, types: foes(2 + tier, 'gsd') }); jar(x + 8, 2.3); x += 30;
    },
    steps() {
      P(x + 4, x + 7.5, 1.15, 'bench'); P(x + 9, x + 15, 2.5, plat); P(x + 17, x + 22, 3.8, plat);
      jar(x + 5); jar(x + 6.4, 1.15); jar(x + 20, 3.8);
      groups.push({ x: x + 19, types: foes(2 + tier, bamboo ? 'gwa' : 'gab') }); x += 27;
    },
  };
  const order = ['street', 'roofs', 'bridge', 'steps'];
  const chunk = () => chunks[order[R.i(order.length)]]();
  const zone = (w: WaveDef, width = 28) => { zones.push({ x0: x, x1: x + width, wave: w }); jar(x + width - 3); x += width + 6; };
  const pickWave = (f: (w: WaveDef) => boolean) => { const l = pool.filter(f); return l.length ? l[R.i(l.length)] : pool[R.i(pool.length)]; };
  let weather: Weather = 'clear', name = R.pick(NAMES[ch.theme]);
  if (kind === 'battle') {
    const w1 = pickWave(w => w.obj !== 'elite'), w2 = pickWave(w => w.obj !== 'elite' && w !== w1);
    chunk(); chunk(); zone(w1); chunk(); zone(w2); chunk();
    weather = w1.weather || 'clear';
  } else if (kind === 'elite') {
    const w = pickWave(w => w.obj === 'elite');
    chunk(); chunk(); zone(w, 30); chunk();
    weather = w.weather || 'dusk'; name = w.name;
  } else {
    const b = ch.waves.find(w => w.boss)!;
    chunk(); chunk(); zones.push({ x0: x, x1: x + 34, wave: b, boss: b.boss }); x += 34;
    weather = b.weather || 'moon'; name = b.name;
  }
  return { kind, name, len: x + 14, plats, groups, jars, zones, weather };
}

/** 갈림길 지도: five steps of choices, a 주막 before the boss. */
export type MapNode = { id: number; col: number; row: number; n: number; kind: NodeKind; next: number[]; seed: number; done?: boolean };
export function genMap(chapter: number, seed: number): MapNode[] {
  const R = rng(seed * 7 + chapter * 131);
  const cols: NodeKind[][] = [
    ['battle'],
    R.f() < .5 ? ['battle', 'shrine'] : ['battle', 'elite'],
    shuffle<NodeKind>(R, ([['battle', 'elite', 'inn'], ['battle', 'battle', 'shrine'], ['elite', 'battle', 'shrine']] as NodeKind[][])[R.i(3)]),
    shuffle<NodeKind>(R, ['battle', R.f() < .5 ? 'elite' : 'shrine']),
    ['inn'],
    ['boss'],
  ];
  const nodes: MapNode[] = []; let id = 0;
  cols.forEach((c, ci) => c.forEach((k, ri) => nodes.push({ id: id++, col: ci, row: ri, n: c.length, kind: k, next: [], seed: R.i(1e9) })));
  const col = (c: number) => nodes.filter(n => n.col === c);
  for (let c = 0; c < cols.length - 1; c++) {
    const A = col(c), B = col(c + 1), pos = (n: MapNode) => (n.row + .5) / n.n;
    for (const a of A) {
      const s = B.slice().sort((p, q) => Math.abs(pos(p) - pos(a)) - Math.abs(pos(q) - pos(a)));
      a.next.push(s[0].id); if (s[1] && Math.abs(pos(s[1]) - pos(a)) < .42) a.next.push(s[1].id);
    }
    for (const b of B) if (!A.some(a => a.next.includes(b.id))) { const a = A.slice().sort((p, q) => Math.abs(pos(p) - pos(b)) - Math.abs(pos(q) - pos(b)))[0]; a.next.push(b.id); }
  }
  return nodes;
}
function shuffle<T>(R: ReturnType<typeof rng>, l: T[]) { for (let i = l.length - 1; i > 0; i--) { const j = R.i(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
export const NODE_INFO: Record<NodeKind, { name: string; seal: string; desc: string }> = {
  battle: { name: '길목', seal: '戰', desc: '길을 뚫고 결계 두 곳을 깬다' },
  elite: { name: '정예', seal: '精', desc: '이름난 귀신이 기다린다 · 넋을 많이 준다' },
  inn: { name: '주막', seal: '酒', desc: '모두 체력 회복 · 넋으로 힘을 산다' },
  shrine: { name: '서낭당', seal: '神', desc: '수련 하나를 공짜로 새긴다' },
  boss: { name: '우두머리', seal: '鬼', desc: '이 장의 끝' },
};
