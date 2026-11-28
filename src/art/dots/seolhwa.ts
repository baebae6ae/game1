import type { DotDef, DotPart, DotFrame } from '../dot';
import { remap, shear, stripWeapon, weapon8 } from '../dotkit';
import { GANGRIM_DOT } from './gangrim';

// 설화 — hand-pixeled. Fox ears, big violet eyes, high ponytail with red 댕기, white 저고리 with red 고름,
// long red 치마 with a gold hem, 색동 cuffs, curved 환도.
const G = GANGRIM_DOT.parts;
const head: DotPart = {
  o: [12, 21], pts: { top: [5, 5], tie: [3, 6] }, rows: [
    '...o.........o....',
    '..oFo.......oFo...',
    '..oFno.....oFnFo..',
    '.oFnnFo...oFnnFo..',
    '.oFFFFoooooFFFFo..',
    '..oHHHHHHHHHHHHo..',
    '.oHYYYhhhHHHHHHHo.',
    '.oHHhhHHHHHHHHHHHo',
    'oHHHHHHHHHHHHHHHHo',
    'oHHHHHHHHHHHHSHHHo',
    'oHHdHHHHHHHHSSHSHo',
    'oHHdHHHHHHHSSSSSSo',
    'oHHdHHHHHHSoooSSSo',
    'oHHdHHHHHHSoeEoSSo',
    'oHHdHHHHHHSoEvoSSo',
    'oHHdHHHHHsSSooSSo.',
    'oHHdHHHHHsSpSSSmo.',
    '.oHdHHHHosSSSSSo..',
    '.oHdHHHo.osSSSo...',
    '.oHHdHo...ooSo....',
    '..oHHo.....oSo....',
    '...oo......oSo....',
  ],
};
const tUp: DotPart = {
  o: [6, 12], pts: { neck: [7, 1], shF: [8, 3], shB: [3, 3], hipBack: [1, 10] }, rows: [
    '....oooo....',
    '...oSSWo....',
    '..oWWWXWoo..',
    '.oWWWWXXWWo.',
    'oWWWWWWXXWWo',
    'oWwWWWWXWWWo',
    'oWwWWWWXWWWo',
    'oCCCCCCCCCCo',
    'oCcCCCCCCClo',
    'oCcCCCCCCClo',
    'oCcCCCCCCCCo',
    'oCcCCCCCCCCo',
    'oCcCCCCCCCCo',
  ],
};
const legMap = { R: 'C', r: 'c', q: 'l', J: 'l', j: 'c', D: 'Z', x: 'z', P: 'W' };
const hem = (row: string) => ((row.match(/J/g) || []).length >= 6 ? { J: 'Y' } : null);
const legs: Record<string, DotPart> = {};
for (const k of ['stand', 'stride', 'runA', 'runB', 'crouch', 'jump', 'dash']) legs[k] = remap(G[k], legMap, hem);
const armF: Record<string, DotPart> = {}, armB: Record<string, DotPart> = {};
for (const k of ['fIdle', 'fBack', 'fFwd', 'fThrust', 'fUp', 'fOver', 'fDown', 'fTrail', 'fLow', 'fHigh']) armF[k] = remap(stripWeapon(G[k]), { R: 'W', r: 'w', q: 'W', J: '1', j: 'c' });
for (const k of ['bIdle', 'bTrail', 'bFwd']) armB[k] = remap(stripWeapon(G[k]), { r: 'w', j: '1' });
const sword = weapon8([['G', ''], ['G', ''], ['Y', 'Y'], ...Array(12).fill(['B', 'b']), ['B', ''], ['B', '']] as [string, string][], [['G', '']]);
const swords: Record<string, DotPart> = {}; for (const d in sword) swords['sw' + d] = sword[d];

const WPN: Record<string, string> = {
  g1f: 'SE', g2f: 'NW', g3f: 'E', g4f: 'S', upf: 'NW', 
  idle0: 'NE', idle1: 'NE', run0: 'SW', run1: 'SW', run2: 'SW', run3: 'SW', jump: 'NW', fall: 'SE', dash: 'W',
  g1w: 'NW', g1s: 'E', g2w: 'SE', g2s: 'N', g3w: 'E', g3s: 'E', g4w: 'NW', g4s: 'SE', upw: 'SE', ups: 'N', hurt: 'S', charge: 'SW', slam: 'S',
};
const frames: Record<string, DotFrame> = {};
for (const k in GANGRIM_DOT.frames) frames[k] = { ...GANGRIM_DOT.frames[k], hat: undefined, wpn: 'sw' + WPN[k] };

export const SEOLHWA_DOT: DotDef = {
  id: 'seolhwa', outline: '#140a1c',
  pal: {
    o: '#140a1c', H: '#2a2040', h: '#5b4b88', d: '#18122a', S: '#fbe5d8', s: '#e0b0a2',
    e: '#ffffff', E: '#8a5cf0', v: '#c9b2ff', m: '#c86070', p: '#ffa6b8',
    F: '#fbf8ff', f: '#d6cce8', n: '#ff9fbb', W: '#f6f2f6', w: '#cdc4da', X: '#ff3d58',
    C: '#d12a40', c: '#8c1a2d', l: '#ff6272', Y: '#f2c04e', y: '#b38424', Z: '#3a1c32', z: '#6a3858',
    1: '#e63b4e', B: '#e8eeff', b: '#9aa6cc', G: '#b01e30', T: '#f6f2ff', t: '#b48aff',
  },
  chains: [
    { anchor: 'hipBack', n: 8, seg: .16, w: [5, 2], col: 'T', col2: 't', style: 'ribbon', layer: 'back', grav: 3, rest: .35 },
    { anchor: 'top', n: 7, seg: .14, w: [3, 1], col: 'H', col2: 'h', style: 'ribbon', layer: 'back', grav: -5, rest: .85 },
    { anchor: 'tie', n: 4, seg: .11, w: [2, 1], col: 'X', col2: 'c', style: 'ribbon', layer: 'back', grav: -3, rest: .45 },
  ],
  parts: {
    head, headHurt: remap(head, { e: 'S', E: 'o', v: 'S' }),
    tUp, tFwd: shear(tUp, .28), tBack: shear(tUp, -.22),
    ...legs, ...armF, ...armB, ...swords,
  },
  frames,
};
