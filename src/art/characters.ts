import { Painter, Mat, MatSet, Stamp, blob, poly, capsule, ellipse, ribbonPath, Pt } from './painter';
import { Rig, Pose, Solved, AnchorDef, Pt2 } from './rig';

/** World units per art pixel. */
export const PX = 0.05;

export type ChainSpec = {
  anchor: string; n: number; seg: number; w: [number, number]; bulge?: number;
  mat: string; tip?: string; style: 'ribbon' | 'beads' | 'stripe'; layer: 'back' | 'front'; grav: number; rest: number;
};
export type DrawOpts = { chains: Pt2[][]; glow: boolean };
export type CharDef = {
  id: string; name: string; en: string; rig: Rig; mats: MatSet; outline: string; extra?: string[];
  anchors: AnchorDef; chains: ChainSpec[];
  draw(P: Painter, S: Solved, p: Pose, o: DrawOpts): void;
};

const M = (base: string, shade: string, light: string, line: string, hl = false): Mat => ({ base, shade, light, line, hl });
const I = new DOMMatrix();

function drawChain(P: Painter, pts: Pt2[] | undefined, s: ChainSpec) {
  if (!pts || pts.length < 2) return;
  if (s.style === 'beads') {
    pts.slice(1).forEach((q, i) => P.part(I, ellipse(q.x, q.y, 1.15, 1.15), i % 2 ? (s.tip || s.mat) : s.mat, { noShade: true, noLine: true }));
    return;
  }
  P.part(I, ribbonPath(pts, s.w[0], s.w[1], s.bulge || 0), s.mat, { k: 0.8 });
  if (s.style === 'stripe' && s.tip) {
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i], b = pts[i + 1], t = i / (pts.length - 1), w = (s.w[0] + (s.w[1] - s.w[0]) * t) * .42;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d * w, ny = dx / d * w;
      P.line(I, [[a.x + nx, a.y + ny], [(a.x + b.x) / 2 - nx * .3, (a.y + b.y) / 2 - ny * .3]], P.mats[s.tip].base, 1.2);
    }
  } else if (s.tip) {
    const k = Math.max(2, Math.floor(pts.length * .35));
    P.part(I, ribbonPath(pts.slice(-k), s.w[1] + (s.w[0] - s.w[1]) * .45 + (s.bulge || 0) * .3, s.w[1]), s.tip, { k: .6 });
  }
}
const chains = (P: Painter, d: CharDef, o: DrawOpts, layer: 'back' | 'front') => d.chains.forEach((s, i) => s.layer === layer && drawChain(P, o.chains[i], s));

// ---------------------------------------------------------------- shared limb pieces
function leg(P: Painter, S: Solved, side: 'F' | 'B', R: Rig, mat: string, w: [number, number, number], boot: string, bootTop: number) {
  const back = side === 'B', th = S.F[('th' + side) as 'thF'], sn = S.F[('sn' + side) as 'snF'], ft = S.F[('ft' + side) as 'ftF'];
  P.part(th, capsule(R.thigh, w[0], w[1]), mat, { back });
  P.part(sn, capsule(R.shin, w[1] * .92, w[2]), mat, { back });
  P.part(sn, blob([[-w[2] / 2 - .9, bootTop], [w[2] / 2 + .9, bootTop - .4], [w[2] / 2 + 1, R.shin + .5], [-w[2] / 2 - 1.1, R.shin + 1]], .3), boot, { back });
  P.part(ft, blob([[-3, -2.8], [2.2, -3.2], [6.5, -1.2], [7.4, 1.3], [-3, 2.4]], .45), boot, { back });
}
function fist(P: Painter, fo: DOMMatrix, R: Rig, mat: string, s = 1, back = false) {
  const L = R.fore;
  P.part(fo, blob([[-2.3 * s, L - 1.4], [2.4 * s, L - 1.1], [3 * s, L + 1.6 * s], [1.6 * s, L + 3.6 * s], [-2 * s, L + 3.2 * s], [-2.8 * s, L + 1.2]]), mat, { back, k: .6 });
}

// ---------------------------------------------------------------- 강림 GANGRIM — 저승차사
const GANGRIM_EYE: Stamp = { rows: ['kkkk.', 'kjjk.', '.kk..'], pal: { k: '#0b0816', j: '#37e6cc' } };
const GANGRIM_MOUTH: Stamp = { rows: ['mm'], pal: { m: '#9a6a68' } };
export const GANGRIM: CharDef = {
  id: 'gangrim', name: '강림', en: 'GANGRIM',
  rig: { thigh: 17, shin: 17, torso: 22, neck: 3, upper: 12, fore: 11, shB: 3.5, ankle: 2.5 },
  outline: '#07060d',
  mats: {
    skin: M('#efdcd0', '#c7a49c', '#fff3ec', '#7e5a58', true),
    hair: M('#1c1e30', '#0f1020', '#454e74', '#06060e', true),
    robe: M('#1d2133', '#11131f', '#323a58', '#06070d', true),
    lining: M('#3ee2c9', '#1d9f90', '#b4fff2', '#0c4e47', true),
    pants: M('#171a29', '#0d0f19', '#272c42', '#05060b'),
    boots: M('#121219', '#08080e', '#30323f', '#040407', true),
    gat: M('#15161f', '#0a0a11', '#3c415c', '#040407', true),
    brim: M('#2a3047', '#1a1e30', '#56608a', '#07080f', true),
    blade: M('#dbe6f0', '#9eb0c3', '#ffffff', '#38424f', true),
    grip: M('#26383a', '#152221', '#3f5a58', '#081010'),
    bead: M('#46f0d6', '#1d9f90', '#c8fff6', '#0c4e47'), beadD: M('#16302f', '#0c1b1b', '#2a4a48', '#040808'),
  },
  anchors: { nape: ['head', -5, -8], brimB: ['head', -3.5, -18.5], brimF: ['head', 4.5, -18.5], hipBack: ['torso', -5.5, -3.5] },
  chains: [
    { anchor: 'nape', n: 7, seg: .1, w: [3, 1.2], mat: 'hair', style: 'ribbon', layer: 'back', grav: -6, rest: 1.0 },
    { anchor: 'hipBack', n: 6, seg: .12, w: [2, 1.2], mat: 'lining', style: 'ribbon', layer: 'back', grav: -4, rest: .7 },
    { anchor: 'brimB', n: 7, seg: .075, w: [1, 1], mat: 'bead', tip: 'beadD', style: 'beads', layer: 'back', grav: -7, rest: 1.35 },
  ],
  draw(P, S, p, o) {
    const F = S.F, R = this.rig;
    const sleeve = (up: DOMMatrix, fo: DOMMatrix, back: boolean) => {
      P.part(up, blob([[-3.2, -2], [3.4, -2], [4.3, 8], [5, 12.5], [-4.4, 13], [-3.8, 6]]), 'robe', { back });
      P.part(fo, capsule(R.fore, 3.4, 3), 'skin', { back });
      P.part(fo, blob([[-3.6, -2.2], [3.6, -2.2], [5.4, 3.5], [5.2, 7.8], [-0.8, 8.6], [-5.4, 7.4], [-4.6, 2]]), 'robe', { back });
      P.line(fo, [[-5, 7.3], [-0.8, 8.4], [5, 7.6]], back ? '#17766b' : '#3ee2c9', 1.1);
    };
    // back arm & dagger
    sleeve(F.upB, F.foB, true);
    P.part(F.wpn2, dagger.blade, 'blade', { back: true }); P.part(F.wpn2, dagger.guard, 'lining', { back: true, noShade: true });
    fist(P, F.foB, R, 'skin', 1, true);
    // back leg + flaps
    leg(P, S, 'B', R, 'pants', [6.6, 5.4, 4.2], 'boots', 8);
    chains(P, this, o, 'back');
    P.part(F.thB, blob([[-6.5, -4], [3.5, -4], [4.2, 10], [3, 26.5], [-4.5, 28], [-8.5, 26], [-7.4, 10]]), 'robe', { back: true });
    P.part(F.torso, blob([[-5.6, 2], [5.6, 2], [5.2, 12], [3, 19], [-4.5, 19], [-6.5, 11]]), 'robe', { k: 1.4 });
    // front leg + flap
    leg(P, S, 'F', R, 'pants', [6.6, 5.4, 4.2], 'boots', 8);
    P.part(F.thF, blob([[-3.6, -4], [5.2, -4], [6.6, 10], [7.2, 26.5], [1.2, 28], [-4, 26], [-4.6, 10]]), 'robe', { k: 1.3 });
    P.part(F.thF, poly([[4.8, -2], [6.4, -2], [7.4, 26.5], [5.7, 27.4]]), 'lining', { noShade: true });
    // torso
    P.part(F.torso, blob([[-5.6, 1.5], [-5.2, -6], [-5.8, -14], [-5.5, -19.5], [-3, -22.6], [2.6, -23.2], [5.9, -20], [6.5, -14], [5.4, -7], [5.9, 1.5]]), 'robe', { k: 1.4 });
    P.part(F.torso, poly([[.8, -23], [4.4, -21.6], [3, -12.5], [1.6, -12.5]]), 'lining', { noLine: true });
    P.part(F.torso, poly([[-5.9, -1.6], [6.1, -1.6], [6.2, -5.4], [-5.8, -5.4]]), 'lining', { k: .5 });
    P.part(F.torso, ellipse(5.6, -3.4, 1.8, 1.6), 'lining', { k: .4 });
    // head
    const H = F.head;
    P.part(H, poly([[-2.4, 2], [2.4, 2], [2.2, -4], [-2.2, -4]]), 'skin', { noLine: true });
    P.part(H, blob([[-9, -6], [-9.6, -13], [-6.6, -19.6], [0, -22], [5, -20], [2, -17], [-3, -14], [-5, -8], [-7, -3]]), 'hair');
    P.part(H, blob([[-6.4, -5], [-7.8, -11], [-6.4, -17.4], [-1, -20.3], [5, -18.4], [7.2, -13.6], [7.6, -10.2], [8.4, -8.6], [7.1, -7.4], [6.7, -5], [4, -2.6], [0, -2.1]]), 'skin', { k: .8 });
    P.part(H, blob([[-2.6, -11.2], [-.4, -12], [0, -8.8], [-2, -8]]), 'skin', { k: .4 });
    P.part(H, blob([[-6, -12], [-4, -19.6], [1, -21.6], [6, -19.6], [8, -15.6], [7.8, -12.6], [6.3, -14.2], [5.5, -11.6], [4, -14.6], [2.5, -12.4], [1, -15], [-1, -13], [-3, -15.6], [-4.6, -11]]), 'hair');
    P.part(H, blob([[-3, -15], [-1.2, -14], [-1.6, -6], [-3.2, -7.5]]), 'hair', { k: .6 });
    P.stamp(GANGRIM_EYE, H, 3.6, -11.4); P.stamp(GANGRIM_MOUTH, H, 5.4, -5.6);
    P.part(H, poly([[-5.2, -19], [-4.6, -29.2], [4.6, -29.2], [5.2, -19]]), 'gat', { k: 1.2 });
    P.part(H, poly([[-5.3, -19], [5.3, -19], [5.2, -21.3], [-5.2, -21.3]]), 'brim', { noShade: true });
    P.part(H, ellipse(0, -19, 15.5, 2.1), 'brim', { k: .6 });
    chains(P, this, o, 'front');
    // front arm & dagger
    sleeve(F.upF, F.foF, false);
    P.part(F.wpn, dagger.blade, 'blade'); P.part(F.wpn, dagger.guard, 'lining', { noShade: true });
    if (o.glow) P.line(F.wpn, [[.3, 3], [.1, 12.5]], '#b4fff2', 1);
    fist(P, F.foF, R, 'skin');
  },
};
const dagger = {
  blade: blob([[-1.4, 1.8], [1.3, 1.8], [1.3, 8], [.2, 15], [-1, 9]], .45),
  guard: blob([[-2.8, .3], [2.8, .3], [2.4, 1.9], [-2.4, 1.9]], .3),
};

// ---------------------------------------------------------------- 설화 SEOLHWA — 구미호 무녀검사
const SEOL_EYE: Stamp = { rows: ['kkkkk.', 'kwvvk.', 'kvvlk.', '.kkk..', '....p.'], pal: { k: '#1a0f24', w: '#ffffff', v: '#8457ee', l: '#cdb6ff', p: '#ff9fb6' } };
const SEOL_MOUTH: Stamp = { rows: ['m'], pal: { m: '#c25f6c' } };
export const SEOLHWA: CharDef = {
  id: 'seolhwa', name: '설화', en: 'SEOLHWA',
  rig: { thigh: 16, shin: 16, torso: 20, neck: 3, upper: 11, fore: 10, shB: 3, ankle: 2.5 },
  outline: '#130818',
  mats: {
    skin: M('#fbe4d6', '#e1b1a2', '#fff6ef', '#93625c', true),
    hair: M('#251c38', '#150f23', '#5a4b86', '#08050f', true),
    jeo: M('#f6f2f5', '#c9c0d8', '#ffffff', '#6b6182', true),
    collar: M('#d6cde8', '#ad9fcc', '#efe8ff', '#5a4c7a'),
    chima: M('#d12a40', '#8c1a2d', '#ff6272', '#43091a', true),
    hem: M('#e9b44c', '#b07e22', '#ffe08a', '#4a3008'),
    ribbon: M('#ff3d58', '#b01e36', '#ff8c9c', '#480818', true),
    ear: M('#fbf8ff', '#d5cbe8', '#ffffff', '#6a5a8a'), earIn: M('#ff9fbb', '#e07093', '#ffc8d8', '#7a2a48'),
    tail: M('#f6f2ff', '#bba8ea', '#ffffff', '#5e4c96', true), tailTip: M('#b48aff', '#7a50e0', '#e0ceff', '#2e1870', true),
    socks: M('#f4f0f6', '#cfc6dc', '#ffffff', '#5e5672'), shoes: M('#3a1c32', '#22101e', '#6a3858', '#0c040a', true),
    blade: M('#e6ecff', '#a6b2d8', '#ffffff', '#3a4262', true), grip: M('#c2283a', '#86182a', '#ff5a6a', '#3a0812'), guard: M('#f2c04e', '#b88626', '#fff0a0', '#4a3008', true),
    sd1: M('#e63b4e', '#e63b4e', '#e63b4e', '#5a0c18'), sd2: M('#f6c53e', '#f6c53e', '#f6c53e', '#5a4008'), sd3: M('#3a7ae0', '#3a7ae0', '#3a7ae0', '#0c2458'),
    sd4: M('#3ac08a', '#3ac08a', '#3ac08a', '#0c4a30'), sd5: M('#ff8ab8', '#ff8ab8', '#ff8ab8', '#5a1838'),
  },
  anchors: { top: ['head', -3.5, -20.5], tie: ['head', -5.5, -19], hipBack: ['torso', -5.5, -2] },
  chains: [
    { anchor: 'hipBack', n: 9, seg: .12, w: [5.5, 2], bulge: 4, mat: 'tail', tip: 'tailTip', style: 'ribbon', layer: 'back', grav: 3, rest: .35 },
    { anchor: 'top', n: 9, seg: .1, w: [4.6, 1.4], bulge: 1.5, mat: 'hair', style: 'ribbon', layer: 'back', grav: -5, rest: .85 },
    { anchor: 'tie', n: 5, seg: .08, w: [2.4, 1.6], mat: 'ribbon', style: 'ribbon', layer: 'back', grav: -3, rest: .45 },
  ],
  draw(P, S, p, o) {
    const F = S.F, R = this.rig;
    const arm = (up: DOMMatrix, fo: DOMMatrix, back: boolean) => {
      P.part(up, capsule(R.upper, 5.6, 5.2), 'jeo', { back });
      P.part(fo, capsule(R.fore - 1, 5.2, 4.6), 'jeo', { back, k: .7 });
      if (!back) ['sd1', 'sd2', 'sd3', 'sd4', 'sd5'].forEach((m, i) => P.part(fo, poly([[-2.7, 1 + i * 1.6], [2.7, 1 + i * 1.6], [2.6, 2.6 + i * 1.6], [-2.6, 2.6 + i * 1.6]]), m, { noShade: true, noLine: true }));
      P.part(fo, poly([[-2.5, R.fore - 2.6], [2.5, R.fore - 2.6], [2.4, R.fore - 1], [-2.4, R.fore - 1]]), 'jeo', { back, noShade: true });
    };
    arm(F.upB, F.foB, true);
    fist(P, F.foB, R, 'skin', .9, true);
    leg(P, S, 'B', R, 'socks', [5.8, 4.6, 3.8], 'shoes', 14);
    chains(P, this, o, 'back');
    P.part(F.thB, blob([[-7, -6], [4, -6], [4.6, 9], [3.6, 23.5], [-5, 25.5], [-10, 23], [-8.6, 8]]), 'chima', { back: true, k: 1.2 });
    P.part(F.torso, blob([[-6.5, 2], [6.5, 2], [7, 10], [5, 17], [-6, 17], [-8, 10]]), 'chima', { k: 1.4 });
    leg(P, S, 'F', R, 'socks', [5.8, 4.6, 3.8], 'shoes', 14);
    P.part(F.thF, blob([[-4, -6], [6, -6], [8, 9], [9.2, 23], [2, 25], [-4.4, 24], [-5.2, 8]]), 'chima', { k: 1.3 });
    P.part(F.thF, poly([[-4.4, 22.2], [9.1, 21.4], [9.3, 23.2], [-4.2, 24.8]]), 'hem', { noShade: true, noLine: true });
    P.part(F.torso, blob([[-6, -5], [-5.6, -10.5], [6.4, -10.5], [6.6, -5], [6.5, 2.5], [-6.5, 2.5]]), 'chima', { k: 1.2 });
    // jeogori
    P.part(F.torso, blob([[-5.2, -8.4], [-5.4, -14], [-5, -18.5], [-2.6, -21], [2.4, -21.4], [5.4, -18.5], [6.2, -13.5], [6, -8.4], [.4, -7.4]]), 'jeo', { k: 1.1 });
    P.part(F.torso, poly([[.6, -21.2], [3.2, -20.8], [4.8, -14.8], [3.4, -14.2]]), 'collar', { noShade: true });
    P.part(F.torso, blob([[3.4, -15], [6.6, -16], [6.8, -13], [4, -12.4]]), 'ribbon', { k: .5 });
    P.part(F.torso, poly([[4.4, -13], [5.8, -13.2], [7, -4.4], [5.6, -4]]), 'ribbon', { k: .5 });
    // head
    const H = F.head;
    P.part(H, blob([[-5, -18], [-6.8, -27.5], [-1, -20.4]]), 'ear', { back: true });
    P.part(H, poly([[-2.2, 2], [2.2, 2], [2, -4], [-2, -4]]), 'skin', { noLine: true });
    P.part(H, blob([[-8, -4], [-10, -12], [-7.6, -19.6], [0, -22], [6, -19], [3, -16], [-2, -13], [-3, -3], [-4.2, 7], [-7.4, 8.6]]), 'hair', { k: 1.2 });
    P.part(H, blob([[-6.2, -5], [-7.6, -11], [-6.2, -17], [-1, -20], [5, -18], [7, -13.6], [7.4, -10.6], [7.9, -9.1], [6.8, -8], [6.2, -5.2], [3.6, -2.8], [0, -2.2]]), 'skin', { k: .7 });
    P.part(H, blob([[-3, -15], [-.8, -13], [-1.2, -3], [-2.6, 1], [-3.8, -5]]), 'hair', { k: .6 });
    P.part(H, blob([[-5.6, -12], [-4, -19.6], [1.5, -21.6], [6.5, -19], [8.2, -14.6], [7.8, -11.6], [6.6, -13], [5.6, -10.6], [4.6, -14], [3, -12.4], [1.6, -14.8], [-.4, -12.8], [-2.2, -15.4], [-3.8, -11.6]]), 'hair');
    P.part(H, blob([[1.4, -19.6], [4.6, -29], [7.4, -19.2]]), 'ear', { k: .5 });
    P.part(H, blob([[3, -20.2], [4.6, -26.2], [6, -20.2]]), 'earIn', { noShade: true, noLine: true });
    P.line(H, [[-7.6, -17], [-1, -21.2]], '#f2c04e', 1.2);
    P.stamp(SEOL_EYE, H, 2.6, -14.4); P.stamp(SEOL_MOUTH, H, 5.6, -5.4);
    // front arm & sword
    arm(F.upF, F.foF, false);
    P.part(F.wpn, sword.blade, 'blade'); P.part(F.wpn, sword.grip, 'grip', { noShade: true }); P.part(F.wpn, sword.guard, 'guard', { k: .4 });
    if (o.glow) P.line(F.wpn, [[.9, 2], [1.3, 17]], '#d8c4ff', 1);
    fist(P, F.foF, R, 'skin', .9);
  },
};
const sword = {
  blade: blob([[-1.2, .6], [1.2, .6], [1.9, 9], [1.7, 17], [.6, 21.5], [-.6, 17.5], [-.9, 9]], .45),
  grip: poly([[-1.1, -6], [1.1, -6], [1.1, -.8], [-1.1, -.8]]),
  guard: ellipse(0, -.2, 2.9, 1.2),
};

// ---------------------------------------------------------------- 태호 TAEHO — 백호장군
const TAEHO_EYE: Stamp = { rows: ['kkkk..', 'kkkkk.', '.kyk..', '..k...'], pal: { k: '#120a06', y: '#ffd04a' } };
const TAEHO_MOUTH: Stamp = { rows: ['mmm'], pal: { m: '#3a2018' } };
export const TAEHO: CharDef = {
  id: 'taeho', name: '태호', en: 'TAEHO',
  rig: { thigh: 19, shin: 19, torso: 26, neck: 3, upper: 14, fore: 13, shB: 5, ankle: 3 },
  outline: '#0c0705',
  mats: {
    skin: M('#e0a578', '#ad714c', '#f8c79c', '#55291a', true),
    hair: M('#1f1712', '#110c09', '#43322a', '#050302', true),
    armor: M('#283c76', '#18244c', '#4060ac', '#0a1130', true),
    fur: M('#f4f0e6', '#c8bfae', '#ffffff', '#62584c', true),
    sash: M('#c92b34', '#871a22', '#ff5a62', '#3a080c', true),
    pants: M('#6e1f24', '#471319', '#93302f', '#20060a'),
    boots: M('#22160f', '#130b07', '#45322a', '#050302', true),
    leather: M('#6a4430', '#452a1c', '#8e623e', '#1e0e06'),
    band: M('#2a1e18', '#18100c', '#4a3a30', '#060302'),
    pole: M('#64251a', '#3c150e', '#93402a', '#1a0604', true),
    blade: M('#e8eef6', '#a2afc4', '#ffffff', '#364050', true),
    gold: M('#ffc84a', '#c08a1e', '#fff09a', '#4a2e04', true),
    tassel: M('#d8333a', '#8e1a22', '#ff6a70', '#3a0808'),
  },
  extra: ['#1e1b20'],
  anchors: { cape: ['torso', -7, -24] },
  chains: [{ anchor: 'cape', n: 8, seg: .14, w: [8, 4.5], bulge: 1.5, mat: 'fur', tip: 'band', style: 'stripe', layer: 'back', grav: -5, rest: 1.2 }],
  draw(P, S, p, o) {
    const F = S.F, R = this.rig;
    const arm = (up: DOMMatrix, fo: DOMMatrix, back: boolean) => {
      P.part(up, capsule(R.upper, 8.2, 7), 'armor', { back });
      P.part(fo, capsule(R.fore, 6.6, 5.8), 'skin', { back });
      P.part(fo, blob([[-3.8, 4], [3.8, 4], [3.6, 11.6], [-3.6, 11.6]], .3), 'armor', { back, k: .6 });
      P.line(fo, [[-3.6, 6], [3.6, 6]], back ? '#8a6418' : '#ffc84a', 1);
    };
    arm(F.upB, F.foB, true);
    fist(P, F.foB, R, 'skin', 1.3, true);
    leg(P, S, 'B', R, 'pants', [8.8, 7.4, 5.8], 'boots', 9);
    chains(P, this, o, 'back');
    const plates = (fr: DOMMatrix, back: boolean, front: boolean) => {
      const pts: Pt[] = front ? [[-5, -4], [6.2, -4], [7.6, 10], [7.2, 20.5], [-4, 21.4], [-5.2, 10]] : [[-7.4, -4], [4.6, -4], [5.2, 10], [4.2, 21.4], [-6.2, 22.4], [-9.4, 10]];
      P.part(fr, blob(pts, .35), 'armor', { back, k: 1.2 });
      if (!back) for (let y = 3; y < 20; y += 5.5) for (let x = -3; x <= 5; x += 2.8) P.flat(fr, ellipse(x, y, .65, .65), '#ffc84a');
    };
    plates(F.thB, true, false);
    P.part(F.torso, blob([[-8, -2], [8, -2], [7, 12], [-8, 12]], .3), 'armor', { k: 1.3 });
    leg(P, S, 'F', R, 'pants', [8.8, 7.4, 5.8], 'boots', 9);
    P.line(F.snF, [[-3.8, 9.2], [3.8, 8.8]], '#ffc84a', 1.2);
    plates(F.thF, false, true);
    // torso: 두정갑
    P.part(F.torso, blob([[-8, 2], [-7.4, -8], [-8, -17], [-8.6, -23], [-5, -27], [3, -27.6], [8, -23.6], [8.8, -16], [7.6, -8], [8, 2]]), 'armor', { k: 1.6 });
    for (let y = -6; y > -24; y -= 5) for (let x = -5.5; x <= 6.5; x += 3) P.flat(F.torso, ellipse(x, y, .65, .65), '#ffc84a');
    P.line(F.torso, [[2.4, -26], [3.4, 1]], '#18244c', 1.2);
    P.part(F.torso, poly([[-8.2, -.6], [8.2, -.6], [8.4, -5], [-8, -5]]), 'sash', { k: .6 });
    P.part(F.torso, poly([[5.4, -3], [8, -3], [9.6, 7.5], [7, 8]]), 'sash', { k: .6 });
    // fur mantle
    P.part(F.torso, blob([[-10.4, -18], [-9.4, -25], [-4, -29.6], [4, -30.2], [9.6, -26.2], [10.6, -20.6], [7, -17], [1, -19.6], [-4, -17.2]]), 'fur', { k: 1 });
    for (const s of [[[-6.4, -27], [-5.2, -23]], [[-1.4, -29.3], [-.6, -25.4]], [[3.6, -29.2], [4.2, -25.6]], [[7.6, -25.4], [7, -21.6]]] as Pt[][]) P.line(F.torso, s, '#1e1b20', 1.3);
    // head
    const H = F.head;
    P.part(H, poly([[-3, 2], [3, 2], [2.8, -4], [-2.8, -4]]), 'skin', { noLine: true });
    P.part(H, blob([[-9.4, -6], [-9.8, -14], [-7, -21], [-1, -23.8], [5, -22], [2, -19], [-4, -17], [-6, -9]]), 'hair');
    P.part(H, ellipse(-1.2, -26, 3.4, 3.7), 'hair', { k: .6 });
    P.line(H, [[-6.4, -26.6], [4.2, -25.4]], '#ffc84a', 1.3);
    P.part(H, blob([[-7, -5], [-8.5, -12], [-7, -19], [-1, -22.6], [5.6, -20.6], [8, -15], [8.4, -11.6], [9.3, -10], [8, -8.8], [8, -5.6], [5.4, -2], [-1, -1.6]]), 'skin', { k: .9 });
    P.part(H, blob([[-3, -6], [-1, -2], [4.6, -1.3], [8.3, -4.6], [7.6, -6.7], [5, -4.9], [2, -6], [-1, -8.2]]), 'hair', { k: .5 });
    P.part(H, blob([[-2.6, -12], [0, -13], [.6, -9.5], [-2, -8.5]]), 'skin', { k: .4 });
    P.part(H, blob([[-6, -15], [-3, -22], [3, -23.6], [7.4, -20.6], [8.2, -17], [5, -18], [1, -17.2], [-3, -16]]), 'hair');
    P.part(H, poly([[-8.7, -15.6], [8.7, -17.2], [8.9, -15.1], [-8.6, -13.6]]), 'band', { noShade: true });
    P.flat(H, ellipse(7.6, -16, .9, .9), '#ffc84a');
    P.stamp(TAEHO_EYE, H, 3.6, -14.2); P.stamp(TAEHO_MOUTH, H, 4.6, -5.2);
    // front arm & glaive
    arm(F.upF, F.foF, false);
    const W = F.wpn;
    P.part(W, poly([[-1.3, -17], [1.3, -17], [1.3, 31], [-1.3, 31]]), 'pole', { k: .6 });
    for (const y of [-15, 0, 29]) P.part(W, poly([[-1.9, y - 1], [1.9, y - 1], [1.9, y + 1], [-1.9, y + 1]]), 'gold', { noShade: true });
    P.part(W, blob([[-1.5, 30], [2, 29.4], [6.6, 33.6], [8.4, 40.4], [6.6, 46.8], [1.8, 50.4], [.4, 47.2], [3, 42.2], [2.2, 36.4], [-1.5, 33.4]], .45), 'blade', { k: .8 });
    P.part(W, poly([[-1.2, 31.4], [-4.8, 30.2], [-1.2, 34.4]]), 'blade', { k: .4 });
    P.part(W, blob([[-1.6, 27.6], [-4.4, 29], [-5.6, 33.6], [-3.4, 33], [-2, 30]], .4), 'tassel', { k: .4 });
    if (o.glow) P.line(W, [[3.6, 32.6], [6.4, 39.6], [5, 45.6]], '#fff09a', 1);
    fist(P, F.foF, R, 'skin', 1.3);
  },
};

// ---------------------------------------------------------------- 탈귀 TALGWI — 망자 창병
const MASK_S: Stamp = { rows: ['k.k..', '.v...', 'r...r', '.kkk.'], pal: { k: '#2a1a14', v: '#c890ff', r: '#e2604e' } };
const MASK_FACE: Stamp = { rows: ['.kkkk..', 'k.vv.k.', '.......', 'rr...rr', 'rr...rr', '.k...k.', '..kkk..'], pal: { k: '#2a1a14', v: '#c890ff', r: '#e2604e' } };
export const TALGWI: CharDef = {
  id: 'grunt', name: '탈귀', en: 'TALGWI',
  rig: { thigh: 17, shin: 16, torso: 21, neck: 3, upper: 12, fore: 11, shB: 3.5, ankle: 2.5 },
  outline: '#08080d',
  mats: {
    mask: M('#f1e5c9', '#c8b690', '#fffaf0', '#5e4e38', true),
    hood: M('#1a1b24', '#0e0f16', '#33364a', '#050508'),
    hat: M('#1c1d27', '#0f1017', '#3a3e54', '#050508', true),
    red: M('#d63a3a', '#8e1e22', '#ff7070', '#3a0808'),
    armor: M('#404a63', '#2b3146', '#5c6886', '#10131d', true),
    pants: M('#2a2e3c', '#1b1e28', '#3c4256', '#0a0b10'),
    wrap: M('#ddd6c6', '#aca390', '#f6f0e2', '#4a4436'),
    boots: M('#17171d', '#0c0c10', '#30303a', '#040406'),
    skin: M('#b9ab98', '#8c7e6c', '#d6caba', '#3a3228'),
    wood: M('#6e4c2e', '#47301c', '#936a44', '#1c1008', true),
    steel: M('#d0d8e6', '#929eb4', '#ffffff', '#323a48', true),
  },
  anchors: {}, chains: [],
  draw(P, S, p, o) {
    const F = S.F, R = this.rig;
    const arm = (up: DOMMatrix, fo: DOMMatrix, back: boolean) => {
      P.part(up, capsule(R.upper, 5.6, 5), 'armor', { back }); P.part(fo, capsule(R.fore, 4.6, 4), 'armor', { back, k: .7 });
    };
    arm(F.upB, F.foB, true); fist(P, F.foB, R, 'skin', 1, true);
    const legW = (side: 'F' | 'B') => {
      leg(P, S, side, R, 'pants', [6.4, 5.2, 4], 'boots', 13);
      P.part(S.F[('sn' + side) as 'snF'], blob([[-2.9, 2], [2.9, 2], [2.6, 12.5], [-2.6, 12.5]], .3), 'wrap', { back: side === 'B', k: .6 });
    };
    legW('B');
    P.part(F.thB, blob([[-6, -4], [3.6, -4], [4, 14], [-6.6, 15.5]], .35), 'armor', { back: true });
    P.part(F.torso, blob([[-6, 2], [6, 2], [5.4, 10], [-6.4, 10]], .3), 'armor', { k: 1.3 });
    legW('F');
    P.part(F.thF, blob([[-4, -4], [5.4, -4], [6.4, 14.5], [-4.2, 15]], .35), 'armor', { k: 1.2 });
    P.part(F.torso, blob([[-6, 1.5], [-5.6, -8], [-6.2, -15], [-5.6, -20], [-2.6, -22.6], [2.6, -22.8], [6, -20], [6.6, -14], [5.8, -7], [6.2, 1.5]], .45), 'armor', { k: 1.4 });
    for (const y of [-8, -12, -16]) P.line(F.torso, [[-5.4, y], [6, y - .4]], '#2b3146', 1);
    P.part(F.torso, poly([[-6.2, -1.4], [6.4, -1.4], [6.4, -4.6], [-6, -4.6]]), 'red', { noShade: true });
    const H = F.head;
    P.part(H, blob([[-8.6, -4], [-9.4, -13], [-6.4, -19.4], [0, -21], [3, -17], [-2, -10], [-3, -2], [-6, 1]]), 'hood');
    P.part(H, blob([[-6, -5], [-7.4, -11], [-6, -17.2], [-1, -20], [5, -18.2], [7.2, -13.6], [7.8, -10], [7.2, -6], [4.6, -2.6], [0, -2]]), 'mask', { k: .9 });
    if (P.scale < .8) P.stamp(MASK_S, H, 1.5, -12.5); else P.stamp(MASK_FACE, H, .4, -14.4);
    P.part(H, blob([[-5.6, -17.6], [-5, -24.6], [0, -27.6], [5, -24.6], [5.6, -17.6]]), 'hat', { k: .8 });
    P.part(H, ellipse(0, -17.6, 10.6, 1.8), 'hat', { k: .5 });
    P.part(H, ellipse(0, -28.4, 1.6, 1.4), 'red', { noShade: true });
    P.line(H, [[0, -28.4], [-4 - p.stream, -31], [-7 - p.stream, -30.5]], '#d63a3a', 1.6);
    arm(F.upF, F.foF, false);
    const W = F.wpn;
    P.part(W, poly([[-1, -26], [1, -26], [1, 25], [-1, 25]]), 'wood', { k: .5 });
    P.part(W, blob([[-2.4, 21.4], [2.4, 21.4], [3.2, 25.4], [-3.2, 25.4]], .4), 'red', { k: .4 });
    P.part(W, blob([[-2.2, 25], [2.2, 25], [.5, 34], [-.5, 34]], .3), 'steel', { k: .6 });
    fist(P, F.foF, R, 'skin');
  },
};

// ---------------------------------------------------------------- 도깨비 DOKKAEBI
const DOK_EYE_S: Stamp = { rows: ['kkk', 'kyk'], pal: { k: '#1a0606', y: '#ffe45a' } };
const DOK_MOUTH_S: Stamp = { rows: ['kkkk', 'kwkw'], pal: { k: '#2a0606', w: '#fbf6e8' } };
const DOK_EYE: Stamp = { rows: ['kkkkk', 'kyyyk', 'kyykk', '.kkk.'], pal: { k: '#1a0606', y: '#ffe45a' } };
const DOK_MOUTH: Stamp = { rows: ['kkkkkkk', 'kwkkkwk', '.kkkkk.', '..w...'], pal: { k: '#2a0606', w: '#fbf6e8' } };
export const DOKKAEBI: CharDef = {
  id: 'dokkaebi', name: '도깨비', en: 'DOKKAEBI',
  rig: { thigh: 19, shin: 18, torso: 28, neck: 3, upper: 15, fore: 14, shB: 6, ankle: 3 },
  outline: '#0b0404',
  mats: {
    skin: M('#c4473c', '#8a2d27', '#ec735f', '#3a0b09', true),
    hair: M('#1d2b21', '#101810', '#3c5444', '#050a06', true),
    horn: M('#efe6cc', '#b7aa88', '#fffdf2', '#584c34', true),
    tiger: M('#eab23a', '#b07c1c', '#ffda72', '#4a2e06', true),
    rope: M('#9a7a4a', '#6a5230', '#c4a06a', '#2a1e0c'),
    wood: M('#6c4226', '#43280f', '#905e38', '#1c0e04', true),
    gold: M('#ffc84a', '#c08a1e', '#fff09a', '#4a2e04'),
  },
  extra: ['#1a1410', '#c8ccd6'],
  anchors: {}, chains: [],
  draw(P, S, p, o) {
    const F = S.F, R = this.rig;
    const arm = (up: DOMMatrix, fo: DOMMatrix, back: boolean) => {
      P.part(up, capsule(R.upper, 9.4, 8), 'skin', { back, k: 1.1 }); P.part(fo, capsule(R.fore, 8.4, 7.2), 'skin', { back, k: 1 });
      P.part(fo, blob([[-4.4, 7], [4.4, 7], [4.2, 11], [-4.2, 11]], .3), 'gold', { back, k: .5 });
    };
    arm(F.upB, F.foB, true); fist(P, F.foB, R, 'skin', 1.6, true);
    const legD = (side: 'F' | 'B') => {
      const back = side === 'B';
      P.part(S.F[('th' + side) as 'thF'], capsule(R.thigh, 10.4, 8.6), 'skin', { back, k: 1.2 });
      P.part(S.F[('sn' + side) as 'snF'], capsule(R.shin, 8.2, 6.6), 'skin', { back });
      P.part(S.F[('ft' + side) as 'ftF'], blob([[-4.2, -3.4], [3, -4], [9, -1.2], [9.6, 2], [-4.2, 3]], .45), 'skin', { back });
    };
    legD('B'); legD('F');
    P.part(F.torso, blob([[-9.5, 2], [-9, -8], [-10.2, -18], [-10.6, -25], [-6, -30], [4, -30.6], [10.6, -26], [11.6, -18], [9.6, -9], [9.4, 2]]), 'skin', { k: 1.8 });
    P.line(F.torso, [[0, -20], [5, -17.6], [10, -20]], '#8a2d27', 1.1);
    for (const y of [-12, -7.5]) P.line(F.torso, [[3, y], [7.6, y]], '#8a2d27', 1);
    P.part(F.torso, blob([[-10, -2], [10, -2], [11, 10], [4, 15], [-6, 15], [-12, 10]], .35), 'tiger', { k: 1.2 });
    for (let i = 0; i < 5; i++) P.line(F.torso, [[-8 + i * 4.2, -1], [-9 + i * 4.2 - p.skirt * .3, 7]], '#1a1410', 1.3);
    P.part(F.torso, poly([[-10, -.6], [10, -.6], [10, -3.8], [-10, -3.8]]), 'rope', { noShade: true });
    const H = F.head;
    P.part(H, blob([[-6.6, -21], [-9.4, -31], [-10.6, -33.6], [-7.6, -26.4], [-3, -22]], .4), 'horn', { back: true });
    P.part(H, blob([[-9.8, -2], [-13, -10], [-10, -12], [-13, -18], [-7, -19], [-8, -25], [-2, -22], [0, -27], [3, -22], [8, -24], [7, -18], [-2, -16], [-5, -8], [-6, 0]], .4), 'hair');
    P.part(H, blob([[-8, -4], [-10, -13], [-8, -21], [-1, -25], [7, -22.6], [10, -17], [10.6, -12], [12.2, -10], [10.6, -8], [10.6, -4], [7, -.4], [-1, 0]]), 'skin', { k: 1 });
    P.part(H, blob([[1, -21.6], [4, -34], [6.6, -36.4], [6.2, -30], [5.6, -21]], .4), 'horn', { k: .6 });
    P.line(H, [[1.6, -16.6], [9.6, -15]], '#1d2b21', 2);
    if (P.scale < .8) { P.stamp(DOK_EYE_S, H, 3.4, -14); P.stamp(DOK_MOUTH_S, H, 3.4, -6.4); } else { P.stamp(DOK_EYE, H, 4.4, -15); P.stamp(DOK_MOUTH, H, 3.6, -7.4); }
    arm(F.upF, F.foF, false);
    const W = F.wpn;
    P.part(W, poly([[-1.8, -4], [1.8, -4], [2, 6], [-2, 6]]), 'wood', { k: .4 });
    P.part(W, blob([[-3, 5], [3, 5], [4.6, 18], [3.6, 24], [-3.6, 24], [-4.6, 18]], .5), 'wood', { k: .9 });
    for (const [x, y] of [[-2.6, 9], [2.6, 12], [-2.8, 16], [2.8, 19], [0, 22.4]]) P.flat(W, ellipse(x, y, .9, .9), '#c8ccd6');
    fist(P, F.foF, R, 'skin', 1.6);
  },
};

export const CHARS: Record<string, CharDef> = { gangrim: GANGRIM, seolhwa: SEOLHWA, taeho: TAEHO, grunt: TALGWI, dokkaebi: DOKKAEBI };

/** Chain points in sprite space for static renders (sheets, cut-ins, title screen). */
export function staticChains(d: CharDef, A: Record<string, Pt2>, phase = 0): Pt2[][] {
  return d.chains.map(s => {
    const a = A[s.anchor]; if (!a) return [];
    const out = [{ x: a.x, y: a.y }], segPx = s.seg / PX;
    for (let i = 1; i < s.n; i++) {
      const ang = s.rest + Math.sin(i * .8 + phase) * .12 + (s.grav > 0 ? -i * .1 : i * .05);
      const pr = out[i - 1]; out.push({ x: pr.x - Math.cos(ang) * segPx, y: pr.y + Math.sin(ang) * segPx });
    }
    return out;
  });
}
