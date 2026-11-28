import type { DotDef, DotPart, DotFrame } from '../dot';
import { remap, shear, stripWeapon, weapon8, widen, tallen } from '../dotkit';
import { GANGRIM_DOT } from './gangrim';

// 태호 — hand-pixeled. Topknot with a gold pin, headband, beard, white tiger-fur mantle,
// navy 두정갑 with gold studs, red sash, 월도 (glaive).
const G = GANGRIM_DOT.parts;
const head: DotPart = {
  o: [12, 20], pts: {}, rows: [
    '........oooo........',
    '.......oHhHHo.......',
    '...oYYYoHHHHoYYYo...',
    '....ooooHHHHoooo....',
    '.....ooHHHHHHoo.....',
    '....oHHHHhhhHHHo....',
    '...oHHHHhhHHHHHHo...',
    '..oHHHHHHHHHHHHHHo..',
    '..oNNNNNNNNNNNNNYNo.',
    '..oHHHHHHHHHSSSSSSo.',
    '.oHHdHHHHHHSSSSSSSo.',
    '.oHHdHHHHHSoooSSSSSo',
    '.oHHdHHHHHSoEoSSSSSo',
    '.oHHdHHHHsSSSSSSSSo.',
    '.oHHdHHHHsSSSSSSSSo.',
    '.oHHHHHHosHHSSSmSSo.',
    '..oHHHHo.oHHHHHHHo..',
    '...oHHo..oHHHHHHo...',
    '....oo....oHHHHo....',
    '...........oSSo.....',
    '...........oSSo.....',
  ],
};
const tUp: DotPart = {
  o: [8, 15], pts: { neck: [9, 1], shF: [12, 4], shB: [4, 4], cape: [2, 3] }, rows: [
    '....oooooooo....',
    '..ooFFFFFFFFoo..',
    '.oFFkFFFFFkFFFo.',
    'oFFFFFFkFFFFFFFo',
    'ofFFfFFFFFFFkFfo',
    'oAoffffffffffoAo',
    'oAAAAAAAAAAAAqAo',
    'oAaAYAAYAAYAAqAo',
    'oAaAAAAAAAAAAqAo',
    'oAaAAYAAYAAYAqAo',
    'oAaAAAAAAAAAAqAo',
    'oAaAYAAYAAYAAqAo',
    'oCCCCCCCCCCCCCCo',
    'occccccccCCCCcco',
    'oAaAAAAAAAAAAqAo',
    'oAaAYAAYAAYAAqAo',
  ],
};
const TUP = tallen(tUp, 8, 2);
const studs = (p: DotPart): DotPart => ({ ...p, rows: p.rows.map((r, y) => [...r].map((c, x) => (c === 'A' && y % 4 === 2 && x % 4 === 1 ? 'Y' : c)).join('')) });
const legs: Record<string, DotPart> = {};
for (const k of ['stand', 'stride', 'runA', 'runB', 'crouch', 'jump', 'dash']) {
  const src = G[k], at = src.pts!.hip[0];
  legs[k] = studs(remap(tallen(widen(src, at, 3), src.pts!.hip[1] + 4, 3), { R: 'A', r: 'a', q: 'q', J: 'Y', j: 'y' }));
}
const armF: Record<string, DotPart> = {}, armB: Record<string, DotPart> = {};
for (const k of ['fIdle', 'fBack', 'fFwd', 'fThrust', 'fUp', 'fOver', 'fDown', 'fTrail', 'fLow', 'fHigh']) armF[k] = remap(stripWeapon(G[k]), { R: 'A', r: 'a', q: 'q', J: 'Y', j: 'y' });
for (const k of ['bIdle', 'bTrail', 'bFwd']) armB[k] = remap(stripWeapon(G[k]), { r: 'a', j: 'y' });
const glaive = weapon8(
  [['L', ''], ['L', ''], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['L', 'l'], ['Y', 'Y'], ['T', 'T'], ['W', 'w'], ['W', 'w'], ['W', 'W'], ['W', 'W'], ['W', 'W'], ['W', 'w'], ['W', 'w'], ['W', ''], ['W', '']] as [string, string][],
  [['L', ''], ['L', ''], ['L', ''], ['L', ''], ['L', ''], ['L', ''], ['L', ''], ['Y', '']],
);
const glaives: Record<string, DotPart> = {}; for (const d in glaive) glaives['gl' + d] = glaive[d];

const WPN: Record<string, string> = {
  g1f: 'SE', g2f: 'NW', g3f: 'E', g4f: 'S', upf: 'NW', 
  idle0: 'N', idle1: 'N', run0: 'NW', run1: 'NW', run2: 'NW', run3: 'NW', jump: 'NW', fall: 'N', dash: 'W',
  g1w: 'W', g1s: 'E', g2w: 'SE', g2s: 'N', g3w: 'E', g3s: 'E', g4w: 'NW', g4s: 'SE', upw: 'SE', ups: 'N', hurt: 'NW', charge: 'SW', slam: 'S',
};
const frames: Record<string, DotFrame> = {};
for (const k in GANGRIM_DOT.frames) frames[k] = { ...GANGRIM_DOT.frames[k], hat: undefined, wpn: 'gl' + WPN[k] };

export const TAEHO_DOT: DotDef = {
  id: 'taeho', outline: '#120a06',
  pal: {
    o: '#120a06', H: '#241a14', h: '#4a382c', d: '#120c08', S: '#e2a77a', s: '#b0744e', E: '#ffd04a', m: '#5a2a1c',
    N: '#2a1e18', A: '#2a3e7a', a: '#18244c', q: '#4464b2', Y: '#ffc84a', y: '#b08020',
    F: '#f4f0e6', f: '#c8bfae', k: '#1e1b20', C: '#c92b34', c: '#871a22', P: '#6e1f24', p: '#471319',
    D: '#24170f', x: '#4a3428', L: '#6a2a1c', l: '#3e160e', W: '#e8eef6', w: '#9aa8bc', T: '#e03a40',
  },
  chains: [{ anchor: 'cape', n: 7, seg: .18, w: [6, 4], col: 'F', col2: 'k', style: 'ribbon', layer: 'back', grav: -12, rest: 1.3 }],
  parts: {
    head, headHurt: remap(head, { E: 'o' }),
    tUp: TUP, tFwd: shear(TUP, .22), tBack: shear(TUP, -.18),
    ...legs, ...armF, ...armB, ...glaives,
  },
  frames,
};
