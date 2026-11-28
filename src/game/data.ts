import { CHARS, CharDef } from '../art/characters';
import type { DotDef } from '../art/dot';
import { GANGRIM_DOT } from '../art/dots/gangrim';
import { SEOLHWA_DOT } from '../art/dots/seolhwa';
import { TAEHO_DOT } from '../art/dots/taeho';
import { WRAITH_DOT } from '../art/dots/wraith';
import { RGB, JADE, GOLD, FOX } from '../core/util';

export type PlayerCfg = {
  id: string; def: CharDef; dot: DotDef; role: string; hp: number; spd: number; acc: number; jumpV: number; jumps: number; armor?: boolean;
  accent: string; col: RGB; tex: string; ghost: number;
  blink: { dist: number; cd: number; air: number; smash?: boolean }; slam: { dmg: number; r: number };
  special: 'leap' | 'chain' | 'foxfire'; ult: 'tiger' | 'moon' | 'nine'; ultName: string; specialName: string;
  stats: Record<string, number>; desc: string; sw: string[]; combo: string[]; up: string; air: string[];
};
export const PLAYERS: Record<string, PlayerCfg> = {
  taeho: {
    id: 'taeho', def: CHARS.taeho, dot: TAEHO_DOT, role: '힘 · 백호장군', hp: 140, spd: 7, acc: 55, jumpV: 14.5, jumps: 2, armor: true,
    accent: '#ffc24a', col: GOLD, tex: 'gold', ghost: 0xffc24a,
    blink: { dist: 3.8, cd: .42, air: 1, smash: true }, slam: { dmg: 24, r: 6 }, special: 'leap', specialName: '호천낙', ult: 'tiger', ultName: '백호강림',
    stats: { 힘: 95, 속도: 35, 연타: 30, 사거리: 85 },
    desc: '백호의 피를 이은 장수. 저승문이 열린 밤 하나뿐인 동생 태윤이 문 너머로 끌려갔습니다. 월도 한 번에 적 여럿이 날아가고, 공격 중에는 맞아도 경직되지 않습니다.',
    sw: ['#283c76', '#ffc84a', '#f4f0e6', '#c92b34', '#e0a578'], combo: ['t1', 't2', 't3'], up: 'tup', air: ['ta1', 'ta2'],
  },
  gangrim: {
    id: 'gangrim', def: CHARS.gangrim, dot: GANGRIM_DOT, role: '속도 · 저승차사', hp: 90, spd: 11.5, acc: 95, jumpV: 15.5, jumps: 3,
    accent: '#46f0d6', col: JADE, tex: 'jade', ghost: 0x46f0d6,
    blink: { dist: 5.6, cd: .18, air: 3 }, slam: { dmg: 10, r: 3.6 }, special: 'chain', specialName: '잔영 연쇄', ult: 'moon', ultName: '월광난무',
    stats: { 힘: 35, 속도: 100, 연타: 100, 사거리: 40 },
    desc: '이승과 저승을 넘나드는 차사. 문이 터지던 밤 함께 길을 걷던 선배 차사 덕춘을 잃었습니다. 쌍단검 6연타와 쉬지 않는 순간이동으로 몰아칩니다.',
    sw: ['#1d2133', '#3ee2c9', '#2a3047', '#efdcd0', '#16302f'], combo: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'], up: 'kup', air: ['ka1', 'ka2', 'ka3', 'ka4'],
  },
  seolhwa: {
    id: 'seolhwa', def: CHARS.seolhwa, dot: SEOLHWA_DOT, role: '밸런스 · 구미호 무녀', hp: 110, spd: 9.5, acc: 80, jumpV: 15.5, jumps: 2,
    accent: '#b88cff', col: FOX, tex: 'fox', ghost: 0xb88cff,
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
  ta1: A({ pose: 'a1', dur: .38, hit: [.13], box: [-.4, 3.4, -.8, 3], dmg: 12, kb: [4, 5], stop: .09, arc: ['g1', 1.2, 1.65], sfx: .6, shake: .3, air: true, heavy: true }),
  ta2: A({ pose: 'a4', dur: .52, hit: [.2], box: [-.6, 3.4, -1.6, 3], dmg: 18, kb: [6, -3], stop: .14, arc: ['g4', 1.1, 1.75], sfx: .5, shake: .6, air: true, heavy: true }),
  // 강림 — fast, many
  k1: A({ pose: 'g1', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.5], dmg: 4, kb: [2.5, 0], stop: .035, lunge: 5, arc: ['g1', 1.05, 1.1], sfx: 1.2, shake: .07 }),
  k2: A({ pose: 'g2', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.8], dmg: 4, kb: [2, 1.2], stop: .035, lunge: 4, arc: ['g2', 1.05, 1.1], sfx: 1.3, shake: .07 }),
  k3: A({ pose: 'g1', dur: .19, hit: [.045], act: .05, box: [.1, 2.3, .2, 2.5], dmg: 4, kb: [2.5, 0], stop: .035, lunge: 5, arc: ['g1', 1, 1.15], sfx: 1.25, shake: .07, flip: true }),
  k4: A({ pose: 'g3', dur: .3, hit: [.04, .08, .12, .16], act: .035, box: [.2, 2.8, .5, 2.2], dmg: 3, kb: [1, 0], stop: .025, lunge: 3, arc: ['g3', .7, 1.1], sfx: 1.45, shake: .06 }),
  k5: A({ pose: 'g2', dur: .2, hit: [.05], act: .05, box: [.1, 2.4, .2, 2.9], dmg: 5, kb: [2, 2], stop: .04, lunge: 4, arc: ['g2', 1.05, 1.2], sfx: 1.3, shake: .08 }),
  k6: A({ pose: 'g4', dur: .36, hit: [.11], act: .07, box: [-.3, 2.9, 0, 3], dmg: 12, kb: [11, 4], stop: .1, lunge: 8, arc: ['g4', 1.1, 1.3], sfx: .8, shake: .45, heavy: true }),
  kup: A({ pose: 'up', dur: .32, hit: [.07], act: .08, box: [-.2, 2.4, 0, 3.6], dmg: 8, kb: [1.5, 17], stop: .07, lunge: 2, arc: ['up', .95, 1.3], sfx: 1, shake: .25, launch: true }),
  ka1: A({ pose: 'a1', dur: .18, hit: [.045], act: .06, box: [-.2, 2.5, -.6, 2.6], dmg: 4, kb: [1.5, 4.5], stop: .035, arc: ['g1', 1.05, 1.1], sfx: 1.2, shake: .07, air: true }),
  ka2: A({ pose: 'a2', dur: .18, hit: [.045], act: .06, box: [-.2, 2.5, -.6, 2.8], dmg: 4, kb: [1.5, 4.5], stop: .035, arc: ['g2', 1.05, 1.1], sfx: 1.3, shake: .07, air: true }),
  ka3: A({ pose: 'a1', dur: .18, hit: [.045], act: .06, box: [-.2, 2.5, -.6, 2.6], dmg: 4, kb: [1.5, 4.8], stop: .035, arc: ['g1', 1.05, 1.15], sfx: 1.25, shake: .07, air: true, flip: true }),
  ka4: A({ pose: 'a3', dur: .34, hit: [.07, .15], act: .07, box: [-1.6, 2.2, -1.2, 3], dmg: 6, kb: [8, -2], stop: .08, arc: ['spin', 1.1, 1.1], sfx: .9, shake: .3, air: true, spin: true }),
  // 설화 — balanced
  s1: A({ pose: 'g1', dur: .26, hit: [.07], box: [.1, 2.7, .2, 2.6], dmg: 7, kb: [3.5, 0], stop: .055, lunge: 5, arc: ['g1', 1.05, 1.35], sfx: 1, shake: .12 }),
  s2: A({ pose: 'g2', dur: .27, hit: [.07], box: [.1, 2.6, .2, 3], dmg: 7, kb: [3, 2], stop: .055, lunge: 4, arc: ['g2', 1, 1.35], sfx: 1.1, shake: .12 }),
  s3: A({ pose: 'g3', dur: .36, hit: [.06, .12, .18], act: .05, box: [.2, 3.2, .5, 2.2], dmg: 4, kb: [1.2, 0], stop: .035, lunge: 3, arc: ['g3', .7, 1.3], sfx: 1.35, shake: .08 }),
  s4: A({ pose: 'g4', dur: .46, hit: [.15], act: .08, box: [-.4, 3.2, 0, 3.1], dmg: 18, kb: [12, 5], stop: .12, lunge: 8, arc: ['g4', 1.1, 1.45], sfx: .75, shake: .5, heavy: true, wave: true }),
  sup: A({ pose: 'up', dur: .36, hit: [.09], act: .09, box: [-.2, 2.5, 0, 3.7], dmg: 9, kb: [1.5, 17], stop: .08, lunge: 2, arc: ['up', .95, 1.45], sfx: .9, shake: .3, launch: true }),
  sa1: A({ pose: 'a1', dur: .24, hit: [.06], box: [-.2, 2.7, -.6, 2.7], dmg: 6, kb: [2, 4.5], stop: .05, arc: ['g1', 1.05, 1.25], sfx: 1, shake: .1, air: true }),
  sa2: A({ pose: 'a2', dur: .25, hit: [.06], box: [-.2, 2.7, -.6, 2.9], dmg: 6, kb: [2, 5], stop: .05, arc: ['g2', 1.05, 1.25], sfx: 1.1, shake: .1, air: true }),
  sa3: A({ pose: 'a3', dur: .36, hit: [.08, .16], act: .08, box: [-1.6, 2.3, -1.2, 3], dmg: 8, kb: [8, -2], stop: .09, arc: ['spin', 1.1, 1.25], sfx: .8, shake: .35, air: true, spin: true }),
};

export type EType = { def: CharDef; dot?: DotDef; fly?: boolean; hover?: number; hp: number; spd: number; range: number; wind: number; atk: number; rec: number; dmg: number; w: number; h: number; armor: boolean; lunge: number };
export const ETYPE: Record<string, EType> = {
  grunt: { def: CHARS.grunt, hp: 55, spd: 3.3, range: 3.4, wind: .55, atk: .22, rec: .7, dmg: 8, w: .55, h: 2.4, armor: false, lunge: 8 },
  wraith: { def: CHARS.grunt, dot: WRAITH_DOT, fly: true, hover: 3.4, hp: 38, spd: 5.5, range: 7, wind: .55, atk: .5, rec: .8, dmg: 7, w: .6, h: 2.2, armor: false, lunge: 0 },
  dokkaebi: { def: CHARS.dokkaebi, hp: 160, spd: 2.2, range: 3.8, wind: .8, atk: .28, rec: 1.0, dmg: 14, w: .9, h: 3.0, armor: true, lunge: 5 },
};
export const RANKS: [number, string][] = [[120, 'SSS 잔영무쌍'], [80, 'SS 월하'], [50, 'S 섬광'], [32, 'A 질풍'], [18, 'B 연격'], [8, 'C 일섬']];
