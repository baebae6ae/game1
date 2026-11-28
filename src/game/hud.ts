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
  private bossEl = $('boss'); private bossName = $('bossName'); private bossBar = $('bossBar'); private bossShell = $('bossShell'); private wipeEl = $('wipe');
  private teamEl = $('team'); private teamKey = ''; private styleTxt = ''; private rainOn = 0; private drops: { x: number; y: number; v: number; l: number }[] = [];
  private fx: CanvasRenderingContext2D;
  private waveTO = 0; private last = ''; private objKey = '';
  private objEl = $('obj'); private objMain = $('objMain'); private objBonus = $('objBonus');
  dmg: DmgNum[] = []; letter = 0; flash = 0;
  constructor(private stage: HTMLElement, private fxc: HTMLCanvasElement) { this.fx = fxc.getContext('2d')!; }

  banner(t: string) { this.waveEl.textContent = t; this.waveEl.classList.add('on'); clearTimeout(this.waveTO); this.waveTO = window.setTimeout(() => this.waveEl.classList.remove('on'), 1400); }
  /** Current mission line and the optional challenge (state: '' running, 'ok' met, 'fail' lost). */
  objective(main: string | null, bonus = '', state = '') {
    const k = `${main}|${bonus}|${state}`; if (k === this.objKey) return; this.objKey = k;
    this.objEl.classList.toggle('on', !!main); if (!main) return;
    this.objMain.textContent = main; this.objBonus.textContent = bonus; this.objBonus.className = state;
  }
  combo(n: number) {
    if (n <= 0) { this.comboEl.classList.remove('on'); return; }
    this.comboN.textContent = String(n); this.comboEl.classList.add('on');
    this.comboEl.classList.remove('pop'); void this.comboEl.offsetWidth; this.comboEl.classList.add('pop');
  }
  /** The three heroes' own health; benched heroes show that they are recovering. */
  team(list: { name: string; hp: number; max: number; active: boolean; ko: boolean; regen: boolean; accent: string }[]) {
    const key = list.map(t => `${t.name}${Math.round(t.hp / t.max * 50)}${t.active}${t.ko}${t.regen}`).join('|'); if (key === this.teamKey) return; this.teamKey = key;
    this.teamEl.innerHTML = list.map(t => `<div class="tm${t.active ? ' on' : ''}${t.ko ? ' ko' : ''}${t.regen ? ' rg' : ''}" style="--c:${t.accent}"><b>${t.name}</b><i><u style="transform:scaleX(${Math.max(0, t.hp / t.max).toFixed(3)})"></u></i><em>${t.ko ? '기절' : t.regen ? '회복' : ''}</em></div>`).join('');
  }
  /** Style rank under the combo counter. */
  style(v: number) { let r = ''; for (const [k, t] of RANKS) if (v >= k) { r = t; break; } if (r !== this.styleTxt) { this.styleTxt = r; this.comboR.textContent = r; this.comboR.dataset.r = r.split(' ')[0]; } }
  boss(name: string | null, hp: number, shell: number) { this.bossEl.classList.toggle('on', !!name); if (name) { this.bossName.textContent = name; this.bossHp(hp, shell); } }
  bossHp(hp: number, shell: number) { this.bossBar.style.transform = `scaleX(${Math.max(0, hp)})`; this.bossShell.style.transform = `scaleX(${Math.max(0, shell)})`; }
  /** An ink stroke sweeps across between areas. */
  wipe() { this.wipeEl.classList.remove('go'); void this.wipeEl.offsetWidth; this.wipeEl.classList.add('go'); }
  rain(_dt: number, on: boolean) { this.rainOn = on ? Math.min(1, this.rainOn + _dt) : Math.max(0, this.rainOn - _dt); }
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
  number(x: number, y: number, n: number, big: boolean, c?: string) { this.dmg.push({ x, y, n: Math.round(n), t: 0, big, c: c || (big ? '#b3262b' : '#1b1820'), dx: rnd(-.4, .4) }); }
  bars(hp: number, hpMax: number, gauge: number) {
    const s = Math.round(hp) + '|' + Math.floor(gauge) + '|' + hpMax; if (s === this.last) return; this.last = s;
    this.hpBar.style.transform = `scaleX(${hp / hpMax})`; this.gBar.style.transform = `scaleX(${gauge / 100})`;
    this.hpTxt.textContent = Math.round(hp) + ' / ' + hpMax; this.gTxt.textContent = gauge >= 100 ? '필살 가능 [F]' : Math.floor(gauge) + '%';
    this.gBox.classList.toggle('full', gauge >= 100);
  }
  tick(rdt: number) { this.flashEl.style.opacity = this.flash.toFixed(3); this.flash = Math.max(0, this.flash - rdt * 3.2); }

  overlay(rdt: number, toScreen: (x: number, y: number) => { x: number; y: number; ok: boolean }, o: { speed: boolean; letterbox: boolean; marks: { x: number; y: number; k: number }[]; says?: { x: number; y: number; text: string }[] }) {
    const fxc = this.fxc, fx = this.fx, W = fxc.width, H = fxc.height, dpr = W / Math.max(1, this.stage.clientWidth);
    fx.clearRect(0, 0, W, H);
    if (o.speed && !reduceMotion) {
      fx.save(); fx.globalAlpha = .3; fx.strokeStyle = '#1b1820'; const cx = W / 2, cy = H / 2;
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * TAU, r0 = Math.max(W, H) * rnd(.32, .5), r1 = r0 + rnd(60, 200) * dpr; fx.lineWidth = rnd(1, 3) * dpr;
        fx.beginPath(); fx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); fx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); fx.stroke();
      }
      fx.restore();
    }
    if (this.rainOn > 0) {
      // slanted ink rain
      while (this.drops.length < 140) this.drops.push({ x: Math.random() * W * 1.2, y: Math.random() * H, v: (900 + Math.random() * 500) * dpr, l: (14 + Math.random() * 20) * dpr });
      fx.save(); fx.strokeStyle = 'rgba(40,40,52,.32)'; fx.lineWidth = 1.1 * dpr; fx.globalAlpha = this.rainOn; fx.beginPath();
      for (const d of this.drops) { d.y += d.v * rdt; d.x -= d.v * .22 * rdt; if (d.y > H) { d.y = -d.l; d.x = Math.random() * W * 1.2; } fx.moveTo(d.x, d.y); fx.lineTo(d.x + d.l * .22, d.y - d.l); }
      fx.stroke(); fx.restore();
    }
    fx.textAlign = 'center'; fx.textBaseline = 'middle';
    for (const q of o.says || []) {
      const s = toScreen(q.x, q.y); if (!s.ok) continue;
      fx.font = `${Math.round(26 * dpr)}px "Nanum Brush Script", serif`; const w = fx.measureText(q.text).width + 22 * dpr;
      fx.fillStyle = 'rgba(235,227,209,.85)'; fx.beginPath(); fx.ellipse(s.x, s.y, w / 2, 17 * dpr, 0, 0, Math.PI * 2); fx.fill();
      fx.fillStyle = '#4a4552'; fx.fillText(q.text, s.x, s.y);
    }
    for (const m of o.marks) {
      const s = toScreen(m.x, m.y); if (!s.ok) continue;
      fx.font = `${Math.round((30 + m.k * 14) * dpr)}px "Nanum Brush Script", serif`; fx.fillStyle = m.k > .6 ? '#b3262b' : '#d46a5c'; fx.strokeStyle = '#ebe3d1'; fx.lineWidth = 4 * dpr;
      fx.strokeText('!', s.x, s.y); fx.fillText('!', s.x, s.y);
    }
    for (let i = this.dmg.length - 1; i >= 0; i--) {
      const d = this.dmg[i]; d.t += rdt; if (d.t > .8) { this.dmg.splice(i, 1); continue; }
      const s = toScreen(d.x + d.dx, d.y + d.t * 1.2); if (!s.ok) continue; const k = d.t < .08 ? 1.6 - d.t / .08 * .6 : 1;
      fx.globalAlpha = d.t > .55 ? 1 - (d.t - .55) / .25 : 1; fx.font = `700 ${Math.round((d.big ? 30 : 19) * k * dpr)}px "Gowun Batang", serif`;
      fx.lineWidth = 4 * dpr; fx.strokeStyle = 'rgba(235,227,209,.95)'; fx.strokeText(String(d.n), s.x, s.y); fx.fillStyle = d.c; fx.fillText(String(d.n), s.x, s.y); fx.globalAlpha = 1;
    }
    this.letter = lerp(this.letter, o.letterbox ? 1 : 0, 1 - Math.exp(-10 * rdt));
    if (this.letter > .01) { const h = H * .11 * this.letter; fx.fillStyle = '#16131b'; fx.fillRect(0, 0, W, h); fx.fillRect(0, H - h, W, h); }
  }
}
