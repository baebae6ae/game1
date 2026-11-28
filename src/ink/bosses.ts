// Chapter bosses as ink paintings. Both are four-legged beasts drawn in body space (facing right, feet on y = 0).
// 불가사리 「철식」: an iron-eating beast of melted temple bells — bear body, elephant trunk, needle fur, a molten core.
// 장산범 「백면」: a great white long-haired beast with a pale human mask for a face.
import { V, Chain, TAU, lerp, limbPath, fillShape, ribbon, smoothPoly } from './draw';
import type { Tone } from './foes';

export type BossKind = 'cheolsik' | 'baekmyeon';
export class InkBoss {
  t = 0; ph = 0; act = 'idle'; k = 0; rear = 0; crouch = 0; stretch = 0; mouth = 0; broken = false; hot = 0; alpha = 1;
  tail = new Chain(7, 9, -1.2, .06, 200); mane = new Chain(6, 8, -1.3, .05, 150); mane2 = new Chain(6, 7, -1.1, .05, 160);
  constructor(public kind: BossKind) { this.tail.reset(-80, -60); this.mane.reset(60, -90); this.mane2.reset(50, -80); }
  get scale() { return this.kind === 'cheolsik' ? 1.05 : 1.2; }
  /** act: idle|walk|wind|charge|rear|slam|inhale|pounce|hurt|mist|howl */
  update(act: string, dt: number, speed: number) {
    this.t += dt; this.act = act;
    if (act === 'walk' || act === 'charge') this.ph += dt * (act === 'charge' ? 16 : 7);
    const ease = (v: number, tg: number, r: number) => lerp(v, tg, 1 - Math.exp(-r * dt));
    this.rear = ease(this.rear, act === 'rear' ? 1 : act === 'slam' ? -.25 : act === 'howl' ? .5 : 0, act === 'slam' ? 30 : 8);
    this.crouch = ease(this.crouch, act === 'wind' ? 1 : act === 'charge' ? .4 : act === 'pounce' ? -.3 : 0, 10);
    this.stretch = ease(this.stretch, act === 'pounce' ? 1 : act === 'charge' ? .5 : 0, 14);
    this.mouth = ease(this.mouth, act === 'inhale' || act === 'howl' ? 1 : act === 'wind' ? .4 : 0, 10);
    const wind = -speed * 6;
    if (this.kind === 'cheolsik') this.tail.step(-80, -62 + this.rear * 10, wind - 80, dt);
    else { this.tail.step(-76, -58, wind - 120 + Math.sin(this.t * 2) * 200, dt); this.mane.step(56, -92, wind - 160, dt); this.mane2.step(44, -84, wind - 140, dt); }
  }
  draw(g: CanvasRenderingContext2D, C: Tone) {
    g.save(); g.globalAlpha *= this.alpha;
    if (this.kind === 'cheolsik') this.drawCheolsik(g, C); else this.drawBaek(g, C);
    g.restore();
  }
  private legs(g: CanvasRenderingContext2D, col: string, hips: [number, number, number][], w: number[], reach: number) {
    g.fillStyle = col;
    for (const [hx, off, sideY] of hips) {
      const sw = Math.sin(this.ph + off), lift = Math.max(0, Math.cos(this.ph + off)) * 6 * (this.act === 'walk' || this.act === 'charge' ? 1 : 0);
      const st = this.stretch * (hx > 0 ? 22 : -18);
      const hip: V = [hx, sideY - this.crouch * 10], knee: V = [hx + sw * reach * .6 + st * .6, sideY * .45 - lift - this.crouch * 4], foot: V = [hx + sw * reach + st, -lift];
      fillShape(g, () => limbPath(g, [hip, knee, foot], w)); fillShape(g, () => { g.ellipse(foot[0] + 3, foot[1] - 2, w[4] * .8, 3.4, 0, 0, TAU); });
    }
  }
  private drawCheolsik(g: CanvasRenderingContext2D, C: Tone) {
    const t = this.t;
    // tail
    g.fillStyle = C.ink; fillShape(g, () => ribbon(g, this.tail.p, 9, 3));
    this.legs(g, C.far, [[-44, Math.PI, -44], [52, 0, -44]], [20, 17, 13, 13, 12], 12);
    g.save(); g.translate(-55, -38); g.rotate(-this.rear * .38); g.translate(55, 38);
    g.translate(this.stretch * 6, this.crouch * 8);
    // needle fur along the spine
    g.fillStyle = C.ink;
    for (let i = 0; i < 16; i++) { const u = i / 15, x = lerp(-72, 52, u), y = -82 - Math.sin(u * Math.PI) * 34, a = -1.9 + u * .5 + Math.sin(t * 3 + i) * .05; fillShape(g, () => { g.moveTo(x - 4, y + 3); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.lineTo(x + 4, y + 3); g.closePath(); }); }
    // body
    const body: V[] = [[-80, -46], [-74, -82], [-42, -110], [0, -120], [42, -112], [70, -90], [84, -62], [64, -40], [20, -34], [-30, -34], [-64, -38]];
    fillShape(g, () => smoothPoly(g, body));
    // iron plates riveted across the hide
    for (let i = 0; i < 6; i++) {
      const x = -60 + i * 24, top = -100 - Math.sin((i + .5) / 6 * Math.PI) * 18;
      g.strokeStyle = '#5d6676'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 4, top); g.quadraticCurveTo(x + 10, (top - 38) / 2, x + 2, -40); g.stroke();
      g.strokeStyle = 'rgba(190,200,214,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 5, top + 2); g.quadraticCurveTo(x + 8, (top - 38) / 2, x, -42); g.stroke();
      g.fillStyle = 'rgba(190,200,214,.8)'; for (const yy of [top + 10, -70, -50]) { g.beginPath(); g.arc(x + 4, yy, 1.1, 0, TAU); g.fill(); }
    }
    if (this.broken || this.hot > 0) {
      // shell cracked: the molten core shows through
      const a = this.broken ? .75 + Math.sin(t * 8) * .2 : this.hot;
      const gr = g.createRadialGradient(30, -72, 2, 30, -72, 46); gr.addColorStop(0, `rgba(255,236,170,${a})`); gr.addColorStop(.4, `rgba(255,120,40,${a * .8})`); gr.addColorStop(1, 'rgba(214,58,40,0)');
      g.fillStyle = gr; fillShape(g, () => smoothPoly(g, body));
      if (this.broken) { g.strokeStyle = `rgba(255,140,50,${a})`; g.lineWidth = 1.6; for (const [x0, y0, x1, y1, x2, y2] of [[10, -110, 22, -86, 14, -64], [40, -104, 34, -80, 50, -60], [-20, -112, -8, -90, -16, -70], [60, -86, 46, -72, 62, -50]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } }
    }
    // head: blocky skull, trunk, tusks, a small hot eye
    const hy = this.mouth * 4;
    g.fillStyle = C.ink; fillShape(g, () => smoothPoly(g, [[68, -98], [96, -102], [112, -88], [118, -70], [106, -58 + hy], [84, -54], [68, -66]]));
    const curl = this.act === 'inhale' ? 0 : 1, sway = Math.sin(t * 2.2) * 3;
    fillShape(g, () => ribbon(g, [[112, -76], [124 + this.mouth * 10, -64 + curl * 4], [128 + this.mouth * 14 + sway, -46 + curl * 10], [122 + sway + this.mouth * 16, -34 + curl * 8]], 11, 5));
    g.fillStyle = '#ddd2bc'; fillShape(g, () => { g.moveTo(102, -58 + hy); g.quadraticCurveTo(118, -54 + hy, 126, -44 + hy); g.quadraticCurveTo(114, -50 + hy, 100, -54 + hy); g.closePath(); });
    if (this.mouth > .2) { g.fillStyle = `rgba(255,120,40,${this.mouth * .8})`; fillShape(g, () => { g.ellipse(108, -56 + hy, 6 * this.mouth, 3 * this.mouth, 0, 0, TAU); }); }
    g.save(); g.shadowColor = '#ff8a3a'; g.shadowBlur = 8; g.fillStyle = this.act === 'wind' ? '#fff0c0' : '#ff9a4a'; g.beginPath(); g.ellipse(98, -84, 2.4, 1.3, -.2, 0, TAU); g.fill(); g.restore();
    g.restore();
    this.legs(g, C.near, [[-58, 0, -42], [40, Math.PI, -42]], [22, 19, 14, 14, 13], 12);
  }
  private drawBaek(g: CanvasRenderingContext2D, C: Tone) {
    const t = this.t, hit = C.ink !== '#2b2731', ink = '#1b1820';
    const furFill = (y0: number, y1: number) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, hit ? '#f0dccf' : '#f6f2ea'); gr.addColorStop(.7, hit ? '#d9bfb0' : '#ded7cb'); gr.addColorStop(1, hit ? '#b99a8a' : '#b9b1a4'); return gr; };
    const shape = (fn: () => void, y0 = -110, y1 = 0, lw = 1.2) => { g.beginPath(); fn(); g.fillStyle = furFill(y0, y1); g.fill(); g.strokeStyle = 'rgba(27,24,32,.85)'; g.lineWidth = lw; g.stroke(); };
    // long tail, far legs
    shape(() => ribbon(g, this.tail.p, 14, 5), -90, -20);
    this.paws(g, [[-46, Math.PI, -44, true], [44, 0, -46, false]], .82);
    g.save(); g.translate(-50, -38); g.rotate(-this.rear * .3); g.translate(50, 38);
    g.translate(this.stretch * 8, this.crouch * 10);
    // back mane streaming behind the shoulders
    shape(() => ribbon(g, this.mane2.p, 16, 3), -120, -40);
    // muscular cat body: hunched shoulders, low spine, heavy haunch
    const body: V[] = [[-84, -50], [-74, -80], [-46, -92], [-10, -84], [24, -98], [56, -104], [80, -88], [86, -64], [72, -44], [40, -36], [0, -40], [-40, -36], [-72, -40]];
    shape(() => smoothPoly(g, body), -105, -30, 1.4);
    // shaggy fur hanging from the belly and a ridge of hair along the back
    g.strokeStyle = 'rgba(27,24,32,.7)'; g.lineWidth = .8; g.lineCap = 'round';
    for (let x = -70; x <= 66; x += 7) { const y = -38 - Math.sin((x + 70) / 136 * Math.PI) * 3, l = 8 + Math.sin(x * 1.7) * 4, w = Math.sin(t * 4 + x) * 2;
      g.beginPath(); g.moveTo(x - 3, y - 2); g.quadraticCurveTo(x - 1 + w, y + l * .6, x + 1 + w * 1.4, y + l); g.quadraticCurveTo(x + 1, y + l * .5, x + 4, y - 2); g.fillStyle = hit ? '#d9bfb0' : '#cfc8bb'; g.fill(); g.stroke(); }
    g.strokeStyle = 'rgba(27,24,32,.4)'; g.lineWidth = .9;
    for (let i = 0; i < 26; i++) { const u = i / 25, x = lerp(-72, 70, u), y = lerp(-80, -98, u) + Math.sin(u * 9) * 4, w = Math.sin(t * 3 + i) * 2.5; g.beginPath(); g.moveTo(x + 6, y + 6); g.quadraticCurveTo(x, y + w, x - 12, y + 2 + w); g.stroke(); }
    // faint ink tiger stripes — it is a 범 after all
    g.strokeStyle = 'rgba(40,36,48,.28)'; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const x = -60 + i * 18, top = lerp(-86, -100, i / 6); g.lineWidth = 3.2 - i * .2; g.beginPath(); g.moveTo(x, top + 4); g.quadraticCurveTo(x - 6, top + 22, x + 2, top + 40); g.stroke(); }
    // ink wash shading on the haunch and shoulder
    for (const [x, y, r] of [[-56, -62, 22], [52, -70, 20]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,56,70,.22)'); gr.addColorStop(1, 'rgba(60,56,70,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    // head: a wild white mane around a pale, too-human mask
    const hx = 92, hy = -72 - this.rear * 8;
    shape(() => ribbon(g, this.mane.p, 22, 4), -130, -40);
    // pointed cat ears above the mane
    for (const [ex, lean] of [[hx - 6, -.3], [hx + 12, .2]] as [number, number][]) shape(() => { g.moveTo(ex - 6, hy - 22); g.lineTo(ex + lean * 10, hy - 40); g.lineTo(ex + 6, hy - 24); g.closePath(); }, hy - 40, hy - 20);
    shape(() => smoothPoly(g, [[hx - 18, hy - 18], [hx - 2, hy - 30], [hx + 16, hy - 26], [hx + 26, hy - 10], [hx + 24, hy + 10], [hx + 12, hy + 24], [hx - 6, hy + 22], [hx - 20, hy + 6]]), hy - 30, hy + 24, 1.3);
    g.save(); g.translate(hx + 9, hy + 1); g.rotate(.18);
    g.beginPath(); g.ellipse(0, 0, 11, 16, 0, 0, TAU); g.fillStyle = hit ? '#f6e4da' : '#fbf8f1'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.1; g.stroke();
    // slanted hollow eyes with a red spark
    g.fillStyle = ink;
    for (const ex of [-4.6, 4.8]) { g.beginPath(); g.moveTo(ex - 3.6, -4); g.quadraticCurveTo(ex, -7.6, ex + 3.6, -5.4); g.quadraticCurveTo(ex, -1.8, ex - 3.6, -4); g.fill(); }
    g.save(); g.shadowColor = '#ff2a2a'; g.shadowBlur = 6; g.fillStyle = '#ff4a3a'; for (const ex of [-4.2, 5.2]) { g.beginPath(); g.arc(ex, -4.6, .9, 0, TAU); g.fill(); } g.restore();
    // a too-wide smile; it opens into teeth
    const m = this.mouth;
    g.beginPath(); g.moveTo(-6.5, 5); g.quadraticCurveTo(0, 9 + m * 7, 6.5, 5); g.quadraticCurveTo(0, 7 + m * 2, -6.5, 5); g.fillStyle = ink; g.fill();
    if (m > .2) { g.fillStyle = '#f6f2ea'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 2.4 - 1, 6.2 + m); g.lineTo(i * 2.4, 8 + m * 3); g.lineTo(i * 2.4 + 1, 6.2 + m); g.fill(); } }
    // hair falling over the forehead
    g.strokeStyle = 'rgba(27,24,32,.55)'; g.lineWidth = .7; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 3, -16); g.quadraticCurveTo(i * 3.4 + 1, -11, i * 3.2 - 1 + Math.sin(t * 3 + i), -7); g.stroke(); }
    g.restore();
    // long hair hanging down either side of the mask, swaying
    const sway = Math.sin(t * 2.4) * 2;
    for (const [x0, l] of [[hx - 2, 40], [hx + 20, 34]] as [number, number][]) shape(() => ribbon(g, [[x0, hy - 18], [x0 + 1 + sway * .4, hy + 4], [x0 + sway, hy + l * .7], [x0 - 2 + sway * 1.4, hy + l]], 7, 1.5), hy - 18, hy + 40, 1);
    g.restore();
    this.paws(g, [[-58, 0, -42, true], [34, Math.PI, -44, false]], 1);
  }
  /** Big-cat legs: the hind ones bend backward at the hock; dark claws. */
  private paws(g: CanvasRenderingContext2D, hips: [number, number, number, boolean][], k: number) {
    for (const [hx, off, sy, hind] of hips) {
      const moving = this.act === 'walk' ? 1 : 0, sw = Math.sin(this.ph + off), lift = Math.max(0, Math.cos(this.ph + off)) * 8 * moving, st = this.stretch * (hx > 0 ? 30 : -26);
      const hip: V = [hx, sy - this.crouch * 12], knee: V = [hx + (hind ? -10 : 6) + sw * 8 + st * .6, sy * .5 - lift - this.crouch * 6], foot: V = [hx + sw * 13 + st, -lift];
      const gr = g.createLinearGradient(0, sy, 0, 0); gr.addColorStop(0, k < 1 ? '#d6cfc2' : '#ece7dd'); gr.addColorStop(1, k < 1 ? '#a8a092' : '#bdb5a8');
      g.beginPath(); limbPath(g, [hip, knee, foot], hind ? [22, 14, 9, 8, 8] : [18, 14, 10, 9, 8.5]); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(27,24,32,.8)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#1b1820'; for (let c = -1; c <= 1; c++) fillShape(g, () => { g.moveTo(foot[0] + 5 + c * 2.6, foot[1] - 1.2); g.lineTo(foot[0] + 10.5 + c * 2.6, foot[1] + .6); g.lineTo(foot[0] + 5.6 + c * 2.6, foot[1] + .9); g.closePath(); });
    }
  }

}
