import * as THREE from 'three';
import { RANKS } from './data';
import { reduceMotion, rnd, TAU, lerp } from '../core/util';

const $ = (id: string) => document.getElementById(id)!;

export type DmgNum = { x: number; y: number; n: number; t: number; big: boolean; c: string; dx: number };

/** DOM HUD (bars, combo, banners) + the 2D overlay canvas (damage numbers, telegraphs, letterbox, speed lines). */
export class Hud {
  private comboEl = $('combo'); private comboN = $('comboN'); private comboR = $('comboR');
  private waveEl = $('wave'); private flashEl = $('flash'); private vig = $('vig');
  private hpBar = $('hpBar'); private gBar = $('gBar'); private gBox = $('gBox'); private hpTxt = $('hpTxt'); private gTxt = $('gTxt'); private hpName = $('hpName');
  private cut = $('cutin'); private cutT = $('cutT');
  private fx: CanvasRenderingContext2D;
  private waveTO = 0; private last = '';
  dmg: DmgNum[] = []; letter = 0; flash = 0;
  constructor(private stage: HTMLElement, private fxc: HTMLCanvasElement) { this.fx = fxc.getContext('2d')!; }

  banner(t: string) { this.waveEl.textContent = t; this.waveEl.classList.add('on'); clearTimeout(this.waveTO); this.waveTO = window.setTimeout(() => this.waveEl.classList.remove('on'), 1400); }
  combo(n: number) {
    if (n <= 0) { this.comboEl.classList.remove('on'); return; }
    this.comboN.textContent = String(n); this.comboEl.classList.add('on');
    this.comboEl.classList.remove('pop'); void this.comboEl.offsetWidth; this.comboEl.classList.add('pop');
    let r = ''; for (const [k, t] of RANKS) if (n >= k) { r = t; break; } this.comboR.textContent = r;
  }
  setAccent(c: string, name: string) {
    document.documentElement.style.setProperty('--acc', c); this.hpName.textContent = name;
    this.vig.style.background = `radial-gradient(ellipse at center,transparent 45%,${c}59 100%)`; this.last = '';
  }
  vignette(on: boolean) { this.vig.classList.toggle('on', on); }
  cutin(title: string, src: HTMLCanvasElement) {
    this.cutT.textContent = title; const cv = $('cutCv') as HTMLCanvasElement; cv.width = src.width; cv.height = src.height; cv.getContext('2d')!.drawImage(src, 0, 0);
    this.cut.classList.remove('out'); this.cut.classList.add('on');
  }
  cutOut() { this.cut.classList.add('out'); }
  cutEnd() { this.cut.classList.remove('on', 'out'); }
  number(x: number, y: number, n: number, big: boolean, c?: string) { this.dmg.push({ x, y, n: Math.round(n), t: 0, big, c: c || (big ? '#ffd28a' : '#ffffff'), dx: rnd(-.4, .4) }); }
  bars(hp: number, hpMax: number, gauge: number) {
    const s = Math.round(hp) + '|' + Math.floor(gauge) + '|' + hpMax; if (s === this.last) return; this.last = s;
    this.hpBar.style.transform = `scaleX(${hp / hpMax})`; this.gBar.style.transform = `scaleX(${gauge / 100})`;
    this.hpTxt.textContent = Math.round(hp) + ' / ' + hpMax; this.gTxt.textContent = gauge >= 100 ? '필살 가능 [I]' : Math.floor(gauge) + '%';
    this.gBox.classList.toggle('full', gauge >= 100);
  }
  tick(rdt: number) { this.flashEl.style.opacity = this.flash.toFixed(3); this.flash = Math.max(0, this.flash - rdt * 3.2); }

  overlay(rdt: number, camera: THREE.Camera, o: { speed: boolean; letterbox: boolean; marks: { x: number; y: number; k: number }[] }) {
    const fxc = this.fxc, fx = this.fx, W = fxc.width, H = fxc.height, dpr = W / Math.max(1, this.stage.clientWidth);
    const V = new THREE.Vector3();
    const toScreen = (x: number, y: number, z = 0) => { V.set(x, y, z).project(camera); return { x: (V.x * .5 + .5) * W, y: (-V.y * .5 + .5) * H, ok: V.z < 1 }; };
    fx.clearRect(0, 0, W, H);
    if (o.speed && !reduceMotion) {
      fx.save(); fx.globalAlpha = .35; fx.strokeStyle = '#f0f4ff'; const cx = W / 2, cy = H / 2;
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * TAU, r0 = Math.max(W, H) * rnd(.32, .5), r1 = r0 + rnd(60, 200) * dpr; fx.lineWidth = rnd(1, 3) * dpr;
        fx.beginPath(); fx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); fx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); fx.stroke();
      }
      fx.restore();
    }
    fx.textAlign = 'center'; fx.textBaseline = 'middle';
    for (const m of o.marks) {
      const s = toScreen(m.x, m.y); if (!s.ok) continue;
      fx.font = `700 ${Math.round((22 + m.k * 10) * dpr)}px Silkscreen, monospace`; fx.fillStyle = m.k > .6 ? '#ff5468' : '#ffb0b8'; fx.strokeStyle = '#1a0610'; fx.lineWidth = 4 * dpr;
      fx.strokeText('!', s.x, s.y); fx.fillText('!', s.x, s.y);
    }
    for (let i = this.dmg.length - 1; i >= 0; i--) {
      const d = this.dmg[i]; d.t += rdt; if (d.t > .8) { this.dmg.splice(i, 1); continue; }
      const s = toScreen(d.x + d.dx, d.y + d.t * 1.2, .5); if (!s.ok) continue; const k = d.t < .08 ? 1.6 - d.t / .08 * .6 : 1;
      fx.globalAlpha = d.t > .55 ? 1 - (d.t - .55) / .25 : 1; fx.font = `700 ${Math.round((d.big ? 30 : 18) * k * dpr)}px Silkscreen, monospace`;
      fx.lineWidth = 4 * dpr; fx.strokeStyle = '#0a1024'; fx.strokeText(String(d.n), s.x, s.y); fx.fillStyle = d.c; fx.fillText(String(d.n), s.x, s.y); fx.globalAlpha = 1;
    }
    this.letter = lerp(this.letter, o.letterbox ? 1 : 0, 1 - Math.exp(-10 * rdt));
    if (this.letter > .01) { const h = H * .11 * this.letter; fx.fillStyle = '#000'; fx.fillRect(0, 0, W, h); fx.fillRect(0, H - h, W, h); }
  }
}
