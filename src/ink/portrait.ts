// Still and gently animated portraits of the heroes for cards and the ultimate cut-in.
import { InkHero, HeroId, BOX } from './heroes';
import type { Pose } from './rig';
import { useSprite, drawSprite } from './sprites';

const cache: Partial<Record<HeroId, InkHero>> = {};
function poseOf(h: InkHero, name: string, t: number): Pose {
  if (name === 'idle') return h.def.idle(t);
  const m = name.match(/^(g\d|up|a\d)([wsf])$/);
  if (m) return h.def.atk[m[1]][m[2] as 'w' | 's' | 'f'];
  return h.poseFor(name);
}
/** Draw a hero filling `out` (feet at the bottom, centred). */
export function drawHero(out: HTMLCanvasElement, id: HeroId, pose: string, t = 0, settle = false) {
  if (useSprite(id)) return drawSprite(out, id, pose === 'idle' ? 'idle' : 'atk1', t);
  const h = (cache[id] ||= new InkHero(id));
  const tall = 150; // ink units shown from the feet up
  const ck = out.height / tall; h.setScale(ck); h.face = 1;
  if (settle) h.snap(poseOf(h, pose, t)); else h.update(poseOf(h, pose, t), 12, 1 / 30);
  const cv = h.render(), g = out.getContext('2d')!;
  g.clearRect(0, 0, out.width, out.height);
  g.drawImage(cv, out.width / 2 - BOX.x * ck, out.height - 10 * ck - BOX.top * ck);
  return out;
}
export function portrait(id: HeroId, pose: string, w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  // a separate actor so the in-game hero's cloth is not disturbed
  const a = new InkHero(id), ck = h / 150; a.setScale(ck); a.face = 1; a.snap(poseOf(a, pose, 0));
  c.getContext('2d')!.drawImage(a.render(), w / 2 - BOX.x * ck, h - 10 * ck - BOX.top * ck);
  return c;
}
