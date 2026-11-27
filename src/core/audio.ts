// Small synthesized sound kit (no audio files needed). Starts after the first user gesture.
let AC: AudioContext | null = null, master: GainNode, noiseBuf: AudioBuffer;
export let muted = false;
export function setMuted(m: boolean) { muted = m; }
export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || (window as any).webkitAudioContext)();
    master = AC.createGain(); master.gain.value = .32; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { AC = null; }
}
function noise(t0: number, dur: number, f0: number, f1: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
  const s = AC!.createBufferSource(); s.buffer = noiseBuf; const f = AC!.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = AC!.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + .02);
}
function tone(t0: number, dur: number, f0: number, f1: number, gain: number, type: OscillatorType = 'sine') {
  const o = AC!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = AC!.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur); o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .02);
}
const on = () => AC && !muted;
const now = () => AC!.currentTime;
export const sfx = {
  swing(p = 1) { if (!on()) return; noise(now(), .11, 1800 * p, 5200 * p, 1.2, .5); },
  hit(h = false) { if (!on()) return; const t = now(); noise(t, h ? .22 : .12, h ? 2600 : 4200, 300, .8, h ? .9 : .6, 'lowpass'); tone(t, h ? .25 : .14, h ? 160 : 220, 40, h ? .9 : .6, 'triangle'); if (h) noise(t, .35, 800, 120, .6, .35, 'lowpass'); },
  blink() { if (!on()) return; const t = now(); tone(t, .14, 2400, 300, .18); noise(t, .12, 6000, 1500, 2, .25); },
  perfect() { if (!on()) return; const t = now(); tone(t, .9, 1320, 1320, .2); tone(t + .04, .9, 1980, 1980, .12); tone(t, .4, 660, 330, .15, 'triangle'); },
  boom() { if (!on()) return; const t = now(); noise(t, .9, 1800, 60, .5, 1, 'lowpass'); tone(t, .8, 90, 28, 1); },
  charge() { if (!on()) return; const t = now(); tone(t, .6, 200, 1600, .15, 'sawtooth'); noise(t, .6, 400, 4000, 3, .2); },
  roar() { if (!on()) return; const t = now(); tone(t, .7, 140, 60, .6, 'sawtooth'); noise(t, .7, 900, 200, 1.5, .6); },
  fox() { if (!on()) return; const t = now(); tone(t, .25, 700, 1400, .15, 'triangle'); noise(t, .2, 3000, 6000, 4, .15); },
  hurt() { if (!on()) return; const t = now(); tone(t, .2, 300, 90, .4, 'square'); noise(t, .15, 1200, 200, .7, .3, 'lowpass'); },
};
