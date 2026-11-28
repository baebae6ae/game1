import { RGB, JADE, GOLD, FOX } from '../core/util';

export type PlayerCfg = {
  id: string; name: string; en: string; role: string; hp: number; spd: number; acc: number; jumpV: number; jumps: number; armor?: boolean;
  accent: string; col: RGB; tex: string; ghost: number;
  blink: { dist: number; cd: number; air: number; smash?: boolean }; slam: { dmg: number; r: number };
  special: 'leap' | 'chain' | 'foxfire'; ult: 'tiger' | 'moon' | 'nine'; ultName: string; specialName: string;
  stats: Record<string, number>; desc: string; sw: string[]; combo: string[]; up: string; air: string[];
};
export const PLAYERS: Record<string, PlayerCfg> = {
  taeho: {
    id: 'taeho', name: '태호', en: 'TAEHO', role: '힘 · 백호장군', hp: 140, spd: 7, acc: 55, jumpV: 14.5, jumps: 2, armor: true,
    accent: '#c9861c', col: GOLD, tex: 'gold', ghost: 0xffc24a,
    blink: { dist: 3.8, cd: .42, air: 1, smash: true }, slam: { dmg: 24, r: 6 }, special: 'leap', specialName: '호천낙', ult: 'tiger', ultName: '백호강림',
    stats: { 힘: 95, 속도: 35, 연타: 30, 사거리: 85 },
    desc: '백호의 피를 이은 장수. 저승문이 열린 밤 하나뿐인 동생 태윤이 문 너머로 끌려갔습니다. 월도 한 번에 적 여럿이 날아가고, 공격 중에는 맞아도 경직되지 않습니다.',
    sw: ['#283c76', '#ffc84a', '#f4f0e6', '#c92b34', '#e0a578'], combo: ['t1', 't2', 't3'], up: 'tup', air: ['ta1', 'ta2'],
  },
  gangrim: {
    id: 'gangrim', name: '강림', en: 'GANGRIM', role: '속도 · 저승차사', hp: 90, spd: 11.5, acc: 95, jumpV: 15.5, jumps: 3,
    accent: '#2f8fcf', col: JADE, tex: 'jade', ghost: 0x46f0d6,
    blink: { dist: 5.6, cd: .18, air: 3 }, slam: { dmg: 10, r: 3.6 }, special: 'chain', specialName: '잔영 연쇄', ult: 'moon', ultName: '월광난무',
    stats: { 힘: 35, 속도: 100, 연타: 100, 사거리: 40 },
    desc: '이승과 저승을 넘나드는 차사. 문이 터지던 밤 함께 길을 걷던 선배 차사 덕춘을 잃었습니다. 쌍단검 6연타와 쉬지 않는 순간이동으로 몰아칩니다.',
    sw: ['#1d2133', '#3ee2c9', '#2a3047', '#efdcd0', '#16302f'], combo: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'], up: 'kup', air: ['ka1', 'ka2', 'ka3', 'ka4'],
  },
  seolhwa: {
    id: 'seolhwa', name: '설화', en: 'SEOLHWA', role: '밸런스 · 구미호 무녀', hp: 110, spd: 9.5, acc: 80, jumpV: 15.5, jumps: 2,
    accent: '#8a5ae0', col: FOX, tex: 'fox', ghost: 0xb88cff,
    blink: { dist: 5, cd: .26, air: 2 }, slam: { dmg: 14, r: 4.4 }, special: 'foxfire', specialName: '여우불', ult: 'nine', ultName: '구미호 강신',
    stats: { 힘: 60, 속도: 70, 연타: 65, 사거리: 75 },
    desc: '구미호의 피를 이은 무녀 검사. 그날 밤 언니 연화를 잃었다고 말합니다. 환도와 여우불로 가까이도 멀리도 싸우며, 영(靈)의 꼬리가 움직임을 따라 흔들립니다.',
    sw: ['#f6f2f5', '#d12a40', '#b48aff', '#251c38', '#f2c04e'], combo: ['s1', 's2', 's3', 's4'], up: 'sup', air: ['sa1', 'sa2', 'sa3'],
  },
};
export const ORDER = ['taeho', 'gangrim', 'seolhwa'];

export type Atk = {
  pose: string; dur: number; hit: number[]; act: number; box: [number, number, number, number]; dmg: number; kb: [number, number];
  stop: number; lunge: number; arc: [string, number, number]; sfx: number; shake: number;
  heavy?: boolean; launch?: boolean; air?: boolean; spin?: boolean; flip?: boolean; quake?: number; wave?: boolean;
};
const A = (o: Partial<Atk>): Atk => Object.assign({ act: .07, kb: [3, 0], stop: .05, lunge: 0, shake: .1, sfx: 1 }, o) as Atk;
export const ATK: Record<string, Atk> = {
  // 태호 — slow, huge
  t1: A({ pose: 'g1', dur: .46, hit: [.17], act: .09, box: [-.3, 3.9, 0, 3.2], dmg: 13, kb: [7, 1.5], stop: .1, lunge: 4, arc: ['g1', 1.3, 1.75], sfx: .6, shake: .35, heavy: true }),
  t2: A({ pose: 'g2', dur: .48, hit: [.18], act: .09, box: [-.3, 3.6, 0, 3.8], dmg: 13, kb: [4, 10], stop: .1, lunge: 3, arc: ['g2', 1.2, 1.75], sfx: .65, shake: .35, heavy: true }),
  t3: A({ pose: 'g4', dur: .74, hit: [.32], act: .1, box: [-.8, 4.4, -.2, 3.6], dmg: 30, kb: [15, 6], stop: .18, lunge: 7, arc: ['g4', 1.3, 1.95], sfx: .5, shake: .95, heavy: true, quake: 5 }),
  tup: A({ pose: 'up', dur: .5, hit: [.15], act: .1, box: [-.4, 3.2, 0, 4.2], dmg: 14, kb: [1.5, 17], stop: .11, lunge: 2, arc: ['up', 1.1, 1.85], sfx: .6, shake: .45, launch: true, heavy: true }),
  ta1: A({ pose: 'a1', dur: .38, hit: [.13], box: [-0.7, 3.7, -1.2, 3.4], dmg: 12, kb: [4, 5], stop: .09, arc: ['g1', 1.2, 1.65], sfx: .6, shake: .3, air: true, heavy: true }),
  ta2: A({ pose: 'a4', dur: .52, hit: [.2], box: [-0.9, 3.7, -2, 3.4], dmg: 18, kb: [6, -3], stop: .14, arc: ['g4', 1.1, 1.75], sfx: .5, shake: .6, air: true, heavy: true }),
  // 강림 — fast, many
  k1: A({ pose: 'g1', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.5], dmg: 4, kb: [2.5, 0], stop: .035, lunge: 5, arc: ['g1', 1.05, 1.1], sfx: 1.2, shake: .07 }),
  k2: A({ pose: 'g2', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.8], dmg: 4, kb: [2, 1.2], stop: .035, lunge: 4, arc: ['g2', 1.05, 1.1], sfx: 1.3, shake: .07 }),
  k3: A({ pose: 'g1', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.5], dmg: 4, kb: [2.5, 0], stop: .035, lunge: 5, arc: ['g1', 1, 1.15], sfx: 1.25, shake: .07, flip: true }),
  k4: A({ pose: 'g3', dur: .3, hit: [.04, .08, .12, .16], act: .035, box: [.2, 2.8, .5, 2.2], dmg: 3, kb: [1, 0], stop: .025, lunge: 3, arc: ['g3', .7, 1.1], sfx: 1.45, shake: .06 }),
  k5: A({ pose: 'g2', dur: .2, hit: [.05], act: .05, box: [.1, 2.4, .2, 2.9], dmg: 5, kb: [2, 2], stop: .04, lunge: 4, arc: ['g2', 1.05, 1.2], sfx: 1.3, shake: .08 }),
  k6: A({ pose: 'g4', dur: .36, hit: [.11], act: .07, box: [-.3, 2.9, 0, 3], dmg: 12, kb: [11, 4], stop: .1, lunge: 8, arc: ['g4', 1.1, 1.3], sfx: .8, shake: .45, heavy: true }),
  kup: A({ pose: 'up', dur: .32, hit: [.07], act: .08, box: [-.2, 2.4, 0, 3.6], dmg: 8, kb: [1.5, 17], stop: .07, lunge: 2, arc: ['up', .95, 1.3], sfx: 1, shake: .25, launch: true }),
  ka1: A({ pose: 'a1', dur: .18, hit: [.045], act: .06, box: [-0.5, 2.8, -1, 3], dmg: 4, kb: [1.5, 4.5], stop: .035, arc: ['g1', 1.05, 1.1], sfx: 1.2, shake: .07, air: true }),
  ka2: A({ pose: 'a2', dur: .18, hit: [.045], act: .06, box: [-0.5, 2.8, -1, 3.2], dmg: 4, kb: [1.5, 4.5], stop: .035, arc: ['g2', 1.05, 1.1], sfx: 1.3, shake: .07, air: true }),
  ka3: A({ pose: 'a1', dur: .18, hit: [.045], act: .06, box: [-0.5, 2.8, -1, 3], dmg: 4, kb: [1.5, 4.8], stop: .035, arc: ['g1', 1.05, 1.15], sfx: 1.25, shake: .07, air: true, flip: true }),
  ka4: A({ pose: 'a3', dur: .34, hit: [.07, .15], act: .07, box: [-1.9, 2.5, -1.6, 3.4], dmg: 6, kb: [8, -2], stop: .08, arc: ['spin', 1.1, 1.1], sfx: .9, shake: .3, air: true, spin: true }),
  // 설화 — balanced
  s1: A({ pose: 'g1', dur: .26, hit: [.07], box: [.1, 2.7, .2, 2.6], dmg: 7, kb: [3.5, 0], stop: .055, lunge: 5, arc: ['g1', 1.05, 1.35], sfx: 1, shake: .12 }),
  s2: A({ pose: 'g2', dur: .27, hit: [.07], box: [.1, 2.6, .2, 3], dmg: 7, kb: [3, 2], stop: .055, lunge: 4, arc: ['g2', 1, 1.35], sfx: 1.1, shake: .12 }),
  s3: A({ pose: 'g3', dur: .36, hit: [.06, .12, .18], act: .05, box: [.2, 3.2, .5, 2.2], dmg: 4, kb: [1.2, 0], stop: .035, lunge: 3, arc: ['g3', .7, 1.3], sfx: 1.35, shake: .08 }),
  s4: A({ pose: 'g4', dur: .46, hit: [.15], act: .08, box: [-.4, 3.2, 0, 3.1], dmg: 18, kb: [12, 5], stop: .12, lunge: 8, arc: ['g4', 1.1, 1.45], sfx: .75, shake: .5, heavy: true, wave: true }),
  sup: A({ pose: 'up', dur: .36, hit: [.09], act: .09, box: [-.2, 2.5, 0, 3.7], dmg: 9, kb: [1.5, 17], stop: .08, lunge: 2, arc: ['up', .95, 1.45], sfx: .9, shake: .3, launch: true }),
  sa1: A({ pose: 'a1', dur: .24, hit: [.06], box: [-0.5, 3, -1, 3.1], dmg: 6, kb: [2, 4.5], stop: .05, arc: ['g1', 1.05, 1.25], sfx: 1, shake: .1, air: true }),
  sa2: A({ pose: 'a2', dur: .25, hit: [.06], box: [-0.5, 3, -1, 3.3], dmg: 6, kb: [2, 5], stop: .05, arc: ['g2', 1.05, 1.25], sfx: 1.1, shake: .1, air: true }),
  sa3: A({ pose: 'a3', dur: .36, hit: [.08, .16], act: .08, box: [-1.9, 2.6, -1.6, 3.4], dmg: 8, kb: [8, -2], stop: .09, arc: ['spin', 1.1, 1.25], sfx: .8, shake: .35, air: true, spin: true }),
};

export type FoeKindT = 'grunt' | 'dokkaebi' | 'wraith' | 'archer' | 'shield' | 'bomber' | 'cheolsik' | 'baekmyeon';
export type EType = { kind: FoeKindT; name: string; fly?: boolean; ranged?: boolean; shield?: boolean; bomb?: boolean; boss?: boolean; hover?: number; hp: number; spd: number; range: number; wind: number; atk: number; rec: number; dmg: number; w: number; h: number; armor: boolean; lunge: number };
export const ETYPE: Record<string, EType> = {
  grunt: { kind: 'grunt', name: '탈귀', hp: 55, spd: 3.3, range: 3.4, wind: .55, atk: .22, rec: .7, dmg: 8, w: .55, h: 2.4, armor: false, lunge: 8 },
  wraith: { kind: 'wraith', name: '원귀', fly: true, hover: 3.4, hp: 38, spd: 5.5, range: 7, wind: .55, atk: .5, rec: .8, dmg: 7, w: .6, h: 2.2, armor: false, lunge: 0 },
  archer: { kind: 'archer', name: '활귀', ranged: true, hp: 40, spd: 2.8, range: 9, wind: .75, atk: .2, rec: 1.3, dmg: 7, w: .5, h: 2.3, armor: false, lunge: 0 },
  shield: { kind: 'shield', name: '방패귀', shield: true, hp: 85, spd: 2.5, range: 3.1, wind: .7, atk: .25, rec: .9, dmg: 9, w: .7, h: 2.4, armor: false, lunge: 6 },
  bomber: { kind: 'bomber', name: '폭귀', bomb: true, hp: 22, spd: 6.4, range: 1.7, wind: 1.0, atk: .1, rec: 0, dmg: 14, w: .5, h: 1.5, armor: false, lunge: 0 },
  cheolsik: { kind: 'cheolsik', name: '불가사리 · 철식', boss: true, hp: 1150, spd: 3.4, range: 4.6, wind: .8, atk: .4, rec: 1.0, dmg: 14, w: 2.1, h: 3.3, armor: true, lunge: 0 },
  baekmyeon: { kind: 'baekmyeon', name: '장산범 · 백면', boss: true, hp: 1250, spd: 5.2, range: 5, wind: .65, atk: .45, rec: .9, dmg: 15, w: 1.6, h: 2.9, armor: true, lunge: 0 },
  dokkaebi: { kind: 'dokkaebi', name: '도깨비', hp: 160, spd: 2.2, range: 3.8, wind: .8, atk: .28, rec: 1.0, dmg: 14, w: .9, h: 3.0, armor: true, lunge: 5 },
};
/** Style ranks by style meter (0–100). */
export const RANKS: [number, string][] = [[97, 'SSS 잔영무쌍'], [88, 'SS 월하'], [76, 'S 섬광'], [58, 'A 질풍'], [38, 'B 연격'], [18, 'C 일섬'], [1, 'D 기세']];

export type Weather = 'clear' | 'dusk' | 'rain' | 'moon' | 'mist';
/** g 탈귀, d 도깨비, w 원귀, a 활귀, s 방패귀, b 폭귀 */
export type WaveDef = { name: string; g?: number; d?: number; w?: number; a?: number; s?: number; b?: number; weather?: Weather; boss?: string };
export type Chapter = { n: number; title: string; sub: string; theme: 'hanyang' | 'bamboo'; waves: WaveDef[]; outro: string[] };
export const CHAPTERS: Chapter[] = [
  {
    n: 1, title: '한양 거리', sub: '저승문이 열린 첫날 밤', theme: 'hanyang',
    waves: [
      { name: '저잣거리', g: 3 },
      { name: '종루 앞', g: 3, w: 2, a: 1 },
      { name: '육조 거리', g: 2, d: 1, s: 1, w: 1, weather: 'dusk' },
      { name: '광통교', g: 3, a: 2, b: 2, s: 1, weather: 'rain' },
      { name: '저승문 아래', g: 2, d: 1, w: 2, a: 1, b: 2, weather: 'moon' },
      { name: '불탄 종루', boss: 'cheolsik', weather: 'moon' },
    ],
    outro: [
      '철식이 무너지자\n녹은 쇳물 속에서 종 하나가 길게 울었다.',
      '문 주변 담벼락에는 푸른 그을음이 번져 있었다.\n여우불이 지나간 자국 같았다.',
      '아무도 그것을 눈여겨보지 않았다.\n설화조차도.',
      '세 사람은 문으로 가는 길,\n바람이 우는 대숲으로 들어선다.',
    ],
  },
  {
    n: 2, title: '대숲', sub: '잃은 이들의 목소리', theme: 'bamboo',
    waves: [
      { name: '대숲 어귀', g: 2, w: 2, b: 1, weather: 'mist' },
      { name: '바람 소리', s: 2, a: 2, w: 2, weather: 'mist' },
      { name: '갈림길', g: 3, d: 1, b: 2, a: 1, weather: 'dusk' },
      { name: '안개 속', d: 2, w: 3, s: 1, b: 1, weather: 'moon' },
      { name: '흰 그림자', boss: 'baekmyeon', weather: 'mist' },
    ],
    outro: [
      '백면은 마지막까지\n사람의 목소리로 울었다.',
      '동생의 목소리. 선배의 목소리.\n그리고—',
      '"설화야, 이제 그만해."',
      '설화는 대답하지 않았다.\n누구의 목소리였는지, 아무도 묻지 않았다.',
    ],
  },
];

export type Upgrade = { id: string; name: string; desc: string };
export const UPGRADES: Upgrade[] = [
  { id: 'atk', name: '날 선 기세', desc: '모든 공격 피해 +20%' },
  { id: 'hp', name: '굳센 뼈', desc: '최대 체력 +25%, 체력을 모두 회복' },
  { id: 'blink', name: '바람 걸음', desc: '순간이동 재사용 시간 -35%' },
  { id: 'gauge', name: '잔영 공명', desc: '잔영 게이지가 50% 더 빨리 참' },
  { id: 'drain', name: '넋 거두기', desc: '적을 쓰러뜨릴 때마다 체력 5 회복' },
  { id: 'special', name: '숙련', desc: '특수기 재사용 시간 -35%' },
  { id: 'flow', name: '끊기지 않는 흐름', desc: '콤보 유지 시간 2배, 스타일 상승 +30%' },
  { id: 'counter', name: '역습', desc: '반격 피해 2배, 완벽 회피 판정이 넓어짐' },
  { id: 'guard', name: '철갑', desc: '받는 피해 -20%' },
];
