// Hand-picked pixel-art sprites (generated images cut out with sprite-gen) as an alternative look for the heroes.
// A SpriteHero draws one still frame per action into a canvas laid out exactly like an InkHero's, so the game,
// afterimages and portraits use either kind the same way.
import data from '../sprites/sprites.json';
import gangrimUrl from '../sprites/gangrim.webp';
import taehoUrl from '../sprites/taeho.webp';
import seolhwaUrl from '../sprites/seolhwa.webp';
import cutGangrim from '../sprites/cutin_gangrim.webp';
import cutTaeho from '../sprites/cutin_taeho.webp';
import cutSeolhwa from '../sprites/cutin_seolhwa.webp';
import { BOX, HERO_DEFS, HeroId } from './heroes';
import type { Pose } from './rig';

type Fr = { x: number; y: number; w: number; h: number; ax: number; ay: number };
type Sheet = { iuPerPx: number; frames: Record<string, Fr> };
const SHEETS = data as unknown as Record<HeroId, Sheet>;
const URLS: Record<HeroId, string> = { gangrim: gangrimUrl, taeho: taehoUrl, seolhwa: seolhwaUrl };
const imgs: Partial<Record<HeroId, HTMLImageElement>> = {};
const ready: Partial<Record<HeroId, boolean>> = {};
const listeners: (() => void)[] = [];
for (const id of Object.keys(URLS) as HeroId[]) {
  const im = new Image(); im.decoding = 'async'; im.src = URLS[id];
  im.onload = () => { ready[id] = true; listeners.forEach(f => f()); }; imgs[id] = im;
}
export const onSpritesReady = (f: () => void) => listeners.push(f);
export const spriteReady = (id: string) => !!ready[id as HeroId];

// which look the heroes use: 'dot' (sprites) or 'ink' (rigged silhouettes); remembered per browser
let art: 'dot' | 'ink' = (() => { try { return (localStorage.getItem('janyeong.art') as any) || 'dot'; } catch { return 'dot'; } })();
export const artMode = () => art;
export function setArt(m: 'dot' | 'ink') { art = m; try { localStorage.setItem('janyeong.art', m); } catch { /* storage unavailable */ } }
export const useSprite = (id: string) => art === 'dot' && spriteReady(id);

// missing states fall back to the closest drawing
const FALLBACK: Record<string, string[]> = { fall: ['jump'], special: ['idle'], atk4: ['atk2', 'atk1'], hurt: ['idle'], dash: ['run1'], jump: ['run1'], atk3: ['atk1'], atk2: ['atk1'], run2: ['run1'], run1: ['idle'] };
function frameOf(sh: Sheet, name: string): Fr {
  if (sh.frames[name]) return sh.frames[name];
  for (const f of FALLBACK[name] || []) if (sh.frames[f]) return sh.frames[f];
  return sh.frames.idle;
}

export class SpriteHero {
  cv = document.createElement('canvas'); g: CanvasRenderingContext2D; ck = 1;
  face = 1; t = 0; frame = 'idle'; lean = 0; push = 0; squash = 0;
  def: typeof HERO_DEFS[HeroId];
  constructor(public id: HeroId) { this.g = this.cv.getContext('2d')!; this.def = HERO_DEFS[id]; }
  setScale(ck: number) {
    if (Math.abs(ck - this.ck) < .001 && this.cv.width) return; this.ck = ck;
    this.cv.width = Math.ceil(BOX.x * 2 * ck); this.cv.height = Math.ceil((BOX.top + BOX.bot) * ck);
  }
  update(_p: Pose, _rate: number, dt: number) { this.t += dt; }
  render(tint?: string) {
    const g = this.g, W = this.cv.width, H = this.cv.height, sh = SHEETS[this.id], im = imgs[this.id]!, f = frameOf(sh, this.frame);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    const s = sh.iuPerPx * this.ck;                    // device px per sprite px
    const breathe = this.frame === 'idle' ? Math.sin(this.t * 2.4) * .012 : 0;
    g.translate(BOX.x * this.ck + this.push * this.ck * this.face, BOX.top * this.ck);
    g.scale(this.face, 1); g.rotate(this.lean);
    g.scale(1 + this.squash * .08, 1 - this.squash * .06 + breathe);
    g.imageSmoothingEnabled = s < 1;                    // crisp pixels when enlarged
    g.drawImage(im, f.x, f.y, f.w, f.h, -f.ax * s, -f.ay * s, f.w * s, f.h * s);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    return this.cv;
  }
}
/** A sprite frame drawn to fill a canvas (select cards, cut-ins). */
export function drawSprite(out: HTMLCanvasElement, id: HeroId, frame: string, t = 0, big = 1) {
  const sh = SHEETS[id], im = imgs[id]; const g = out.getContext('2d')!; g.clearRect(0, 0, out.width, out.height);
  if (!im || !ready[id]) return out;
  const f = frameOf(sh, frame), s = Math.min(out.height * .8 / sh.frames.idle.h, out.width * .95 / f.w) * big;
  const bob = frame === 'idle' ? Math.sin(t * 2.4) * .012 : 0;
  g.save(); g.translate(out.width / 2, out.height * .94); g.scale(1, 1 + bob); g.imageSmoothingEnabled = s < 1;
  g.drawImage(im, f.x, f.y, f.w, f.h, -f.ax * s, -f.ay * s, f.w * s, f.h * s); g.restore();
  return out;
}

// ultimate cut-in portraits
const CUT: Record<HeroId, HTMLImageElement> = { gangrim: new Image(), taeho: new Image(), seolhwa: new Image() };
CUT.gangrim.src = cutGangrim; CUT.taeho.src = cutTaeho; CUT.seolhwa.src = cutSeolhwa;
/** The hero's cut-in portrait as a canvas, or null until it has loaded. */
export function cutinPortrait(id: string): HTMLCanvasElement | null {
  const im = CUT[id as HeroId]; if (!im || !im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d')!.drawImage(im, 0, 0); return c;
}
