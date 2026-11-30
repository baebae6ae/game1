import { CHAPTERS, WaveDef, Weather, Theme } from './data';

/** Platforms on the fighting line. One-way kinds are walked under and landed on from above (↓ + 점프 drops through);
 *  `solid` kinds (성벽, 바위, 명부 담) block the way and are climbed by wall-jumping. `bob` makes boats and scrolls float. */
export type PlatKind = 'roof' | 'bridge' | 'bench' | 'scaffold' | 'terrace' | 'eave' | 'boat' | 'crate' | 'scroll' | 'chain' | 'wall' | 'cliff' | 'rampart';
export type Plat = { x0: number; x1: number; y: number; kind: PlatKind; seed: number; solid?: boolean; bob?: number; base?: number };
/** Ghosts waiting along the road; they wake when the hero comes within reach. `y` puts them on a platform. */
export type Group = { x: number; types: string[]; y?: number; done?: boolean };
export type Loot = 'soul' | 'cake' | 'spirit' | 'chest';
export type Jar = { x: number; y: number; broken?: boolean; seed: number; loot: Loot };
/** A 결계 arena: the road seals on both sides until its mission is done. */
export type Zone = { x0: number; x1: number; wave: WaveDef; done?: boolean; boss?: string };
/** Burning ground that flares on a cycle (warn → burn → out). */
export type Fire = { x0: number; x1: number; ph: number };
/** Under a loose roof: tiles drop where the hero is heading. */
export type TileZone = { x0: number; x1: number };
/** A gap in the road: a ditch, ravine, the sea or the abyss. Falling costs health and puts you back on the edge. */
export type Pit = { x0: number; x1: number; water: boolean };
/** A storehouse with a cracked door; break it open for a hidden stash. */
export type Secret = { x: number; y: number; hp: number; open?: boolean; seed: number };
export type NodeKind = 'battle' | 'elite' | 'inn' | 'shrine' | 'boss';
export type Stage = { kind: NodeKind; name: string; theme: Theme; len: number; plats: Plat[]; groups: Group[]; jars: Jar[]; zones: Zone[]; weather: Weather;
  fires: Fire[]; tiles: TileZone[]; pits: Pit[]; secrets: Secret[] };

/** small seeded RNG so a map node always builds the same road */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { f, r: (a0: number, b0: number) => a0 + (b0 - a0) * f(), pick: <T>(l: T[]) => l[Math.floor(f() * l.length)], i: (n: number) => Math.floor(f() * n) };
}

const NAMES: Record<Theme, string[]> = {
  hanyang: ['피맛골', '운종가', '청계 천변', '배오개 장터', '돈의문 길', '남촌 골목', '소광통 다리', '구리개'],
  bamboo: ['죽림 오솔길', '대숲 고개', '바람골', '서낭 고개', '댓잎 개울', '안개 계곡'],
  palace: ['영제교', '근정문 행각', '수정전 뒤뜰', '집옥재 길', '자경전 담장', '동궁 마당'],
  harbor: ['어시장 골목', '젓갈 창고', '갯골 나루', '돛배 선착장', '소금 창고', '등대 길'],
  underworld: ['황천길', '망각의 다리', '업화 계단', '명부 회랑', '사자 골목', '심판의 뜰'],
};
/** Which pieces of road each place is built from (repeats weight the draw). */
const CHUNKS: Record<Theme, string[]> = {
  hanyang: ['street', 'roofs', 'bridge', 'steps', 'fire', 'tiles', 'ditch', 'roofs', 'street'],
  bamboo: ['street', 'roofs', 'bridge', 'ravine', 'cliff', 'ravine', 'steps'],
  palace: ['street', 'roofs', 'steps', 'tiles', 'wall', 'fire', 'tiles', 'roofs'],
  harbor: ['sea', 'pier', 'sea', 'crates', 'street', 'pier'],
  underworld: ['abyss', 'fire', 'wall', 'chainbridge', 'abyss', 'roofs', 'fire'],
};
const ROOF: Record<Theme, Plat['kind']> = { hanyang: 'roof', bamboo: 'scaffold', palace: 'eave', harbor: 'crate', underworld: 'scroll' };
const WALL: Record<Theme, Plat['kind']> = { hanyang: 'wall', bamboo: 'cliff', palace: 'rampart', harbor: 'wall', underworld: 'rampart' };

export function buildStage(chapter: number, kind: NodeKind, seed: number): Stage {
  const ch = CHAPTERS[chapter], R = rng(seed), th = ch.theme;
  const pool = ch.waves.filter(w => !w.boss);
  const S: Stage = { kind, name: R.pick(NAMES[th]), theme: th, len: 0, plats: [], groups: [], jars: [], zones: [], weather: 'clear', fires: [], tiles: [], pits: [], secrets: [] };
  let x = 14;
  const loot = (): Loot => { const v = R.f(); return v < .55 ? 'soul' : v < .82 ? 'cake' : 'spirit'; };
  const jar = (jx: number, jy = 0) => S.jars.push({ x: jx, y: jy, seed: R.i(999), loot: loot() });
  const MIX: Record<Theme, string> = { hanyang: 'ggsb', bamboo: 'ggwbs', palace: 'ggkks', harbor: 'gmmb', underworld: 'gjwmk' };
  const L: Record<string, string> = { g: 'grunt', s: 'shield', b: 'bomber', d: 'dokkaebi', w: 'wraith', a: 'archer', k: 'guard', m: 'drowned', j: 'jailer' };
  const foes = (n: number, mix = MIX[th]) => Array.from({ length: n }, () => L[mix[R.i(mix.length)]]);
  const tier = Math.min(3, Math.floor(chapter / 2) + (kind === 'elite' ? 1 : 0));
  const P = (x0: number, x1: number, y: number, k: Plat['kind'], o: Partial<Plat> = {}) => { const p: Plat = { x0, x1, y, kind: k, seed: R.i(9999), ...o }; if (p.bob) p.base = y; S.plats.push(p); return p; };
  const pit = (x0: number, x1: number, water = th === 'harbor' || th === 'hanyang') => S.pits.push({ x0, x1, water });
  const group = (gx: number, n: number, y?: number, mix?: string) => S.groups.push({ x: gx, types: foes(n, mix), y });
  const roof = ROOF[th];
  // road pieces — every piece leaves at least 4 m of plain ground at its end
  const chunks: Record<string, () => void> = {
    street() {
      jar(x + 5); if (R.f() < .5) jar(x + 6.2);
      if (R.f() < .4 && !S.secrets.length) { S.secrets.push({ x: x + 10, y: 0, hp: 45, seed: R.i(999) }); x += 6; }
      group(x + 15, 2 + tier); x += 24;
    },
    roofs() {
      P(x + 3, x + 10, 2.6, roof); P(x + 13, x + 21, 3.9, roof); P(x + 24, x + 31, 2.6, roof);
      S.groups.push({ x: x + 17, types: ['archer'], y: 3.9 }); jar(x + 19.5, 3.9);
      group(x + 25, 1 + tier); x += 35;
    },
    bridge() {
      P(x + 3, x + 26, 2.3, th === 'bamboo' ? 'scaffold' : 'bridge');
      S.groups.push({ x: x + 24, types: ['archer'], y: 2.3 }); group(x + 14, 2 + tier); jar(x + 8, 2.3); x += 30;
    },
    steps() {
      P(x + 4, x + 7.5, 1.15, th === 'palace' ? 'terrace' : 'bench'); P(x + 9, x + 15, 2.5, roof); P(x + 17, x + 22, 3.8, roof);
      jar(x + 5); jar(x + 6.4, 1.15); jar(x + 20, 3.8);
      group(x + 19, 2 + tier); x += 27;
    },
    // burning ground with a safe route over the top
    fire() {
      S.fires.push({ x0: x + 4, x1: x + 11, ph: 0 }, { x0: x + 15, x1: x + 23, ph: 1.6 });
      P(x + 5, x + 10, 2.6, roof); P(x + 16, x + 22, 2.6, roof); jar(x + 7.5, 2.6); jar(x + 19, 2.6);
      group(x + 27, 1 + tier); x += 31;
    },
    // a long loose roof: tiles fall on whoever walks beneath
    tiles() {
      P(x + 4, x + 24, 4.6, th === 'palace' ? 'eave' : 'roof'); S.tiles.push({ x0: x + 4, x1: x + 24 });
      P(x + 1, x + 3.5, 2.2, th === 'palace' ? 'terrace' : 'bench'); jar(x + 14, 4.6); jar(x + 20, 4.6);
      group(x + 18, 2 + tier); x += 28;
    },
    // a ditch / stream to jump
    ditch() {
      pit(x + 6, x + 9.5, true); jar(x + 4); pit(x + 15, x + 19, true); P(x + 16.4, x + 17.6, 1.2, 'bench');
      group(x + 24, 2 + tier); x += 28;
    },
    ravine() {
      pit(x + 5, x + 9, false); P(x + 11, x + 16, 2.2, 'scaffold'); pit(x + 10, x + 17, false); jar(x + 13.5, 2.2);
      group(x + 21, 2 + tier); x += 25;
    },
    // a sheer wall you climb by kicking off it
    cliff() { chunks.wall(); },
    wall() {
      P(x + 8, x + 10, 6.2, WALL[th], { solid: true }); jar(x + 9, 6.2);
      S.groups.push({ x: x + 9, types: ['archer'], y: 6.2 });
      P(x + 14, x + 18, 3.1, roof); group(x + 20, 1 + tier); x += 26;
    },
    // open water with boats bobbing on it
    sea() {
      pit(x + 5, x + 25, true);
      P(x + 7.5, x + 11.5, 1.3, 'boat', { bob: .3 }); P(x + 14, x + 17.5, 1.5, 'boat', { bob: .35 }); P(x + 20, x + 23.5, 1.3, 'boat', { bob: .3 });
      jar(x + 15.6, 1.5); S.groups.push({ x: x + 21.5, types: ['drowned'], y: 1.3 });
      group(x + 29, 1 + tier); x += 32;
    },
    pier() {
      pit(x + 4, x + 24, true); P(x + 3, x + 25, 2.2, 'bridge');
      S.groups.push({ x: x + 20, types: foes(2 + tier), y: 2.2 }); jar(x + 10, 2.2); x += 29;
    },
    crates() {
      P(x + 4, x + 7, 1.3, 'crate'); P(x + 8, x + 11, 2.6, 'crate'); P(x + 14, x + 20, 3.6, 'crate');
      S.groups.push({ x: x + 17, types: ['archer'], y: 3.6 }); jar(x + 9.5, 2.6); jar(x + 5.5, 1.3);
      group(x + 23, 2 + tier); x += 27;
    },
    // the abyss under floating 명부 scrolls
    abyss() {
      pit(x + 5, x + 22, false);
      P(x + 7, x + 10, 1.4, 'scroll', { bob: .45 }); P(x + 12.5, x + 15.5, 2.4, 'scroll', { bob: .5 }); P(x + 18, x + 21, 1.6, 'scroll', { bob: .45 });
      jar(x + 14, 2.4); group(x + 26, 1 + tier); x += 30;
    },
    chainbridge() {
      pit(x + 4, x + 22, false); P(x + 3, x + 23, 2, 'chain');
      S.groups.push({ x: x + 16, types: foes(2 + tier), y: 2 }); jar(x + 9, 2); x += 27;
    },
  };
  chunks.pier2 = chunks.pier;
  const list = CHUNKS[th];
  let last = '';
  const chunk = (calm = false) => {
    let c = list[R.i(list.length)];
    for (let i = 0; i < 6 && (c === last || (calm && ['fire', 'tiles', 'sea', 'abyss', 'wall', 'cliff', 'ravine'].includes(c))); i++) c = list[R.i(list.length)];
    last = c; chunks[c]();
  };
  const zone = (w: WaveDef, width = 28) => { S.zones.push({ x0: x, x1: x + width, wave: w }); jar(x + width - 3); x += width + 6; };
  const pickWave = (f: (w: WaveDef) => boolean) => { const l = pool.filter(f); return l.length ? l[R.i(l.length)] : pool[R.i(pool.length)]; };
  if (kind === 'battle') {
    const w1 = pickWave(w => w.obj !== 'elite'), w2 = pickWave(w => w.obj !== 'elite' && w !== w1);
    chunk(true); chunk(); zone(w1); chunk(); chunk(); zone(w2); chunk();
    S.weather = w1.weather || 'clear';
  } else if (kind === 'elite') {
    const w = pickWave(w => w.obj === 'elite');
    chunk(true); chunk(); chunk(); zone(w, 30); chunk();
    S.weather = w.weather || 'dusk'; S.name = w.name;
  } else if (kind === 'shrine') {
    const w = pickWave(w => w.obj !== 'elite' && w.obj !== 'kill');
    chunk(true); chunk(); zone(w);
    S.weather = w.weather || 'mist'; S.name = '서낭당 시련';
  } else {
    const b = ch.waves.find(w => w.boss)!;
    chunk(true); chunk(); S.zones.push({ x0: x, x1: x + 34, wave: b, boss: b.boss }); x += 34;
    S.weather = b.weather || 'moon'; S.name = b.name;
  }
  if (th === 'underworld') S.weather = 'hell';
  S.len = x + 14;
  return S;
}

/** 갈림길 지도: every path fights at least three times before the boss; one middle step may be a rest. */
export type MapNode = { id: number; col: number; row: number; n: number; kind: NodeKind; next: number[]; seed: number; done?: boolean };
export function genMap(chapter: number, seed: number): MapNode[] {
  const R = rng(seed * 7 + chapter * 131);
  const cols: NodeKind[][] = [
    ['battle'],
    R.f() < .5 ? ['battle', 'elite'] : ['battle', 'battle'],
    shuffle<NodeKind>(R, ['battle', 'elite', R.f() < .5 ? 'shrine' : 'inn']),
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
  battle: { name: '길목', seal: '戰', desc: '길을 뚫고 결계 두 곳을 깬다 · 넋을 넉넉히 얻는다' },
  elite: { name: '정예', seal: '精', desc: '이름난 귀신을 잡으면 수련 하나를 고른다' },
  inn: { name: '주막', seal: '酒', desc: '싸움 없이 모두 회복 · 넋으로 수련을 산다' },
  shrine: { name: '서낭당', seal: '神', desc: '시련 한 곳을 넘으면 수련 하나를 고른다' },
  boss: { name: '우두머리', seal: '鬼', desc: '이 장의 끝' },
};
