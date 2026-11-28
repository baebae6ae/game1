// Synthesized sound kit and a small 국악-style music engine (장구, 대금, 가야금, 꽹과리) — no audio files.
// Everything starts after the first user gesture.
let AC: AudioContext | null = null, master: GainNode, sfxBus: GainNode, musBus: GainNode, noiseBuf: AudioBuffer;
export let muted = false;
export function setMuted(m: boolean) { muted = m; if (AC) master.gain.setTargetAtTime(m ? 0 : .34, AC.currentTime, .05); }
export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || (window as any).webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : .34; master.connect(AC.destination);
    sfxBus = AC.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musBus = AC.createGain(); musBus.gain.value = .5; musBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (wanted) music.play(wanted);
  } catch { AC = null; }
}
function noise(t0: number, dur: number, f0: number, f1: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', bus = sfxBus) {
  const s = AC!.createBufferSource(); s.buffer = noiseBuf; s.loopStart = Math.random() * .5; const f = AC!.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = AC!.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t0, Math.random() * .5); s.stop(t0 + dur + .02);
}
function tone(t0: number, dur: number, f0: number, f1: number, gain: number, type: OscillatorType = 'sine', bus = sfxBus, attack = 0) {
  const o = AC!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = AC!.createGain(); if (attack) { g.gain.setValueAtTime(.001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); } else g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(.001, t0 + dur); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dur + .02);
}
const on = () => AC && !muted;
const now = () => AC!.currentTime;

export const sfx = {
  swing(p = 1) { if (!on()) return; noise(now(), .11, 1800 * p, 5200 * p, 1.2, .5); },
  /** A swing in each hero's voice: 강림 a thin quick hiss, 태호 a heavy low sweep, 설화 a ringing blade. */
  slash(id: string, heavy = false) {
    if (!on()) return; const t = now();
    if (id === 'taeho') { noise(t, heavy ? .32 : .24, 500, 2600, .9, .7); tone(t, .22, 120, 60, .35, 'triangle'); }
    else if (id === 'seolhwa') { noise(t, .14, 2200, 6000, 1.4, .45); tone(t + .02, .3, 1760, 1700, .07); tone(t + .02, .3, 2637, 2600, .04); }
    else { noise(t, .08, 3200, 8000, 1.8, .42); tone(t, .05, 5200, 3000, .05, 'square'); }
    if (heavy) noise(t, .3, 300, 1800, .7, .4);
  },
  hit(h = false) { if (!on()) return; const t = now(); noise(t, h ? .22 : .12, h ? 2600 : 4200, 300, .8, h ? .9 : .6, 'lowpass'); tone(t, h ? .25 : .14, h ? 160 : 220, 40, h ? .9 : .6, 'triangle'); if (h) noise(t, .35, 800, 120, .6, .35, 'lowpass'); },
  blink() { if (!on()) return; const t = now(); tone(t, .14, 2400, 300, .18); noise(t, .12, 6000, 1500, 2, .25); },
  perfect() { if (!on()) return; const t = now(); tone(t, .9, 1320, 1320, .2); tone(t + .04, .9, 1980, 1980, .12); tone(t, .4, 660, 330, .15, 'triangle'); },
  level(n: number) { if (!on()) return; const t = now(), f = 420 * (1 + n * .4); tone(t, .2, f, f * 2, .14, 'triangle'); noise(t, .12, 2500, 6000, 3, .1); },
  boom() { if (!on()) return; const t = now(); noise(t, .9, 1800, 60, .5, 1, 'lowpass'); tone(t, .8, 90, 28, 1); },
  charge() { if (!on()) return; const t = now(); tone(t, .6, 200, 1600, .15, 'sawtooth'); noise(t, .6, 400, 4000, 3, .2); },
  roar() { if (!on()) return; const t = now(); tone(t, .7, 140, 60, .6, 'sawtooth'); noise(t, .7, 900, 200, 1.5, .6); },
  fox() { if (!on()) return; const t = now(); tone(t, .25, 700, 1400, .15, 'triangle'); noise(t, .2, 3000, 6000, 4, .15); },
  hurt() { if (!on()) return; const t = now(); tone(t, .2, 300, 90, .4, 'square'); noise(t, .15, 1200, 200, .7, .3, 'lowpass'); },
  /** metal shell turning a blade */
  clank() { if (!on()) return; const t = now(); for (const f of [1870, 2810, 4120]) tone(t, .35, f, f * .98, .09, 'square'); noise(t, .06, 7000, 3000, 3, .3); },
  sizzle() { if (!on()) return; const t = now(); noise(t, .6, 5000, 2500, .6, .25, 'highpass'); },
  /** gong: counter-attacks and boss entrances */
  gong() { if (!on()) return; const t = now(); for (const [f, g] of [[110, .5], [221, .25], [331, .15], [497, .08]]) tone(t, 2.4, f, f * .985, g, 'sine'); noise(t, .2, 800, 300, 1, .3, 'lowpass'); },
  arrow() { if (!on()) return; const t = now(); tone(t, .08, 900, 300, .2, 'triangle'); noise(t + .02, .25, 4000, 1500, 2, .12); },
  explode() { if (!on()) return; const t = now(); noise(t, .6, 2400, 80, .6, .9, 'lowpass'); tone(t, .5, 120, 35, .7); },
  pounce() { if (!on()) return; const t = now(); tone(t, .5, 220, 90, .4, 'sawtooth'); noise(t, .45, 1400, 300, 1.2, .45); },
  swap() { if (!on()) return; const t = now(); tone(t, .18, 600, 1800, .12, 'triangle'); noise(t, .2, 2000, 7000, 2, .18); },
  wipe() { if (!on()) return; const t = now(); noise(t, .45, 600, 3000, .8, .22); },
  seal() { if (!on()) return; const t = now(); tone(t, .5, 400, 150, .3, 'square'); tone(t + .1, .4, 300, 120, .2, 'square'); },
};

// ------------------------------------------------------------ music
export type Track = 'title' | 'battle' | 'boss' | 'calm';
const SCALE = [311.13, 349.23, 415.3, 466.16, 523.25];   // 평조 on E♭ (황 태 중 임 남)
const note = (deg: number) => SCALE[((deg % 5) + 5) % 5] * Math.pow(2, Math.floor(deg / 5));
const SPEC: Record<Track, { step: number; drums: number; kkwaeng: boolean; melody: number; pluck: number }> = {
  title: { step: .34, drums: .25, kkwaeng: false, melody: .9, pluck: .7 },
  calm: { step: .3, drums: .4, kkwaeng: false, melody: .8, pluck: .6 },
  battle: { step: .19, drums: 1, kkwaeng: false, melody: .55, pluck: .5 },
  boss: { step: .145, drums: 1.15, kkwaeng: true, melody: .5, pluck: .45 },
};
// 자진모리-like 12/8 cycle: 덩 · 기 덕 · 쿵 덩 · 기 덕 · 쿵
const JANGGU: Record<number, string> = { 0: 'deong', 2: 'gi', 3: 'deok', 5: 'kung', 6: 'deong', 8: 'gi', 9: 'deok', 11: 'kung' };
let wanted: Track | null = null, playing: Track | null = null, timer = 0, nextT = 0, step = 0, deg = 7, held = 0;
function drum(kind: string, t: number, k: number) {
  if (kind === 'deong') { tone(t, .32, 95, 52, .55 * k, 'sine', musBus); noise(t, .09, 2200, 900, 1.4, .3 * k, 'bandpass', musBus); }
  else if (kind === 'kung') tone(t, .26, 115, 58, .5 * k, 'sine', musBus);
  else if (kind === 'deok') noise(t, .07, 2600, 1400, 1.6, .32 * k, 'bandpass', musBus);
  else noise(t, .05, 3800, 2400, 2, .16 * k, 'bandpass', musBus);
}
function daegeum(t: number, f: number, dur: number, k: number) {
  // breathy bamboo flute: sine + a touch of triangle, slow attack, vibrato that opens up as the note holds
  const o = AC!.createOscillator(), o2 = AC!.createOscillator(), lfo = AC!.createOscillator(), lg = AC!.createGain(), g = AC!.createGain();
  o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .12); o2.frequency.value = f * 2;
  lfo.frequency.value = 5.4; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .018, t + dur * .7);
  lfo.connect(lg); lg.connect(o.frequency);
  const g2 = AC!.createGain(); g2.gain.value = .12; o2.connect(g2); g2.connect(g);
  g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.16 * k, t + .09); g.gain.setValueAtTime(.16 * k, t + dur * .75); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(musBus); for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + .05); }
  noise(t, Math.min(.25, dur), 3000, 2000, .8, .03 * k, 'highpass', musBus);
}
function gayageum(t: number, f: number, k: number) {
  // plucked silk string with the 농현 bend
  const o = AC!.createOscillator(), g = AC!.createGain(); o.type = 'triangle';
  o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.03, t + .12); o.frequency.linearRampToValueAtTime(f, t + .3);
  g.gain.setValueAtTime(.22 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 1);
}
function schedule() {
  if (!AC || !playing) return;
  const S = SPEC[playing];
  while (nextT < AC.currentTime + .3) {
    const t = nextT, p = step % 12, bar = Math.floor(step / 12);
    const d = JANGGU[p]; if (d && (S.drums >= 1 || p === 0 || (S.drums > .3 && p === 6))) drum(d, t, Math.min(1, S.drums));
    if (S.kkwaeng && p % 3 === 0) { noise(t, .09, 7000, 5000, 3, .1, 'bandpass', musBus); tone(t, .07, 1240, 1200, .03, 'square', musBus); }
    if (S.drums > 1 && p % 2 === 1 && Math.random() < .3) drum('gi', t, .6);
    // melody phrases: long held notes walking the scale, resting at the end of each 4-bar phrase
    if (held > 0) held--;
    else if (p % 3 === 0 && Math.random() < S.melody && bar % 4 !== 3) {
      deg += [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]; if (deg < 4) deg = 5; if (deg > 11) deg = 9;
      const len = Math.random() < .5 ? 3 : 6; held = len - 1; daegeum(t, note(deg), len * S.step * .98, 1);
    }
    if (p % 3 === 0 && Math.random() < S.pluck) gayageum(t, note(deg - 5 - (p === 0 ? 2 : 0)) / 2, .8);
    nextT += S.step; step++;
  }
}
export const music = {
  play(t: Track) {
    wanted = t; if (!AC || playing === t) return;
    playing = t; step = 0; nextT = AC.currentTime + .1; deg = 7; held = 0;
    musBus.gain.cancelScheduledValues(AC.currentTime); musBus.gain.setTargetAtTime(.5, AC.currentTime, .3);
    if (!timer) timer = window.setInterval(schedule, 60);
  },
  stop() { wanted = null; playing = null; if (AC) musBus.gain.setTargetAtTime(0, AC.currentTime, .3); },
};
