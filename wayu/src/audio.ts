// All sound is synthesised: wind in the pines, the river and the waterfall (louder as you near them), birds by day,
// insects at night, rain, footsteps, crane calls, and a sparse 대금 melody over a soft drone if you want music.
let AC: AudioContext | null = null, master: GainNode, amb: GainNode, mus: GainNode, sfxBus: GainNode;
let noiseBuf: AudioBuffer;
const beds: Record<string, { g: GainNode; f?: BiquadFilterNode }> = {};
let on = true, musicOn = true, failed = false;

function makeNoise(ctx: AudioContext) {
  // pink-ish noise, 4 s loop
  const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .18; }
  return b;
}
function bed(name: string, type: BiquadFilterType, f: number, q: number, extra?: (src: AudioNode) => AudioNode) {
  const src = AC!.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.loopStart = Math.random(); src.playbackRate.value = .8 + Math.random() * .4;
  const flt = AC!.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
  const g = AC!.createGain(); g.gain.value = 0;
  src.connect(flt); (extra ? extra(flt) : flt).connect(g); g.connect(amb); src.start();
  beds[name] = { g, f: flt };
}
/** Start the sound. Never throws: if the browser's audio is stuck (mobile Safari can leave it broken after a page
 *  is killed in the background, until the browser restarts) the walk simply goes on in silence. Returns false then. */
export function initAudio() {
  if (AC) { wake(); return true; }
  if (failed) return false;
  const C = (window.AudioContext || (window as any).webkitAudioContext); if (!C) { failed = true; return false; }
  let ctx: AudioContext | null = null;
  try {
    ctx = new C() as AudioContext; AC = ctx; noiseBuf = makeNoise(ctx);
    master = ctx.createGain(); master.gain.value = on ? .9 : 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(master);
    amb = ctx.createGain(); amb.connect(comp); mus = ctx.createGain(); mus.gain.value = musicOn ? .5 : 0; mus.connect(comp); sfxBus = ctx.createGain(); sfxBus.connect(comp);
    // a long, soft reverb for music and calls echoing off the cliffs
    const rv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 3.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    rv.buffer = ir; const rvg = ctx.createGain(); rvg.gain.value = .35; rv.connect(rvg); rvg.connect(comp); mus.connect(rv); sfxBus.connect(rv);
    bed('wind', 'lowpass', 500, .7);
    bed('gust', 'bandpass', 900, .6);
    bed('river', 'bandpass', 1100, .5);
    bed('riverLow', 'lowpass', 300, .5);
    bed('fall', 'lowpass', 1600, .4);
    bed('rain', 'highpass', 1400, .3);
    bed('rainLow', 'bandpass', 500, .4);
    schedule(); wake();
    return true;
  } catch (e) {
    console.warn('와유: sound is unavailable', e);
    AC = null; failed = true; for (const k of Object.keys(beds)) delete beds[k];
    try { ctx?.close(); } catch { /* already gone */ }
    return false;
  }
}
/** mobile browsers suspend (or 'interrupt') audio when the page goes to the background; ask for it back */
function wake() { try { if (AC && AC.state !== 'running') AC.resume().catch(() => { /* will retry on the next touch */ }); } catch { /* ignore */ } }
for (const ev of ['visibilitychange', 'pageshow', 'pointerdown', 'keydown']) addEventListener(ev, () => { if (!document.hidden) wake(); }, { passive: true } as any);
export const audioOk = () => !!AC && !failed;
export function setSound(v: boolean) { on = v; try { if (AC) master.gain.setTargetAtTime(v ? .9 : 0, AC.currentTime, .2); } catch { /* audio unavailable */ } }
export function setMusic(v: boolean) { musicOn = v; try { if (AC) mus.gain.setTargetAtTime(v ? .5 : 0, AC.currentTime, .8); } catch { /* audio unavailable */ } }
export const soundOn = () => on, musicIsOn = () => musicOn;

/** set the ambient beds from what is around the walker (all 0..1) */
export function ambience(a: { wind: number; river: number; fall: number; rain: number; night: number; birds: number; insects: number }) {
  if (!AC || !beds.rainLow) return;
  try {
  if (!AC) return; const t = AC.currentTime, s = (n: string, v: number) => beds[n].g.gain.setTargetAtTime(v, t, .4);
  s('wind', .25 + a.wind * .5); s('gust', a.wind * a.wind * .35); beds.gust.f!.frequency.setTargetAtTime(600 + a.wind * 900, t, .5);
  s('river', a.river * .5); s('riverLow', a.river * .6); s('fall', a.fall * 1.1); s('rain', a.rain * .45); s('rainLow', a.rain * .35);
  state.birds = a.birds; state.insects = a.insects;
  } catch { /* audio unavailable: carry on in silence */ }
}
const state = { birds: 0, insects: 0 };

function env(g: GainNode, t: number, a: number, peak: number, d: number) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function chirp(t: number, f0: number, f1: number, dur: number, vol: number, pan: number) {
  const o = AC!.createOscillator(), g = AC!.createGain(), p = AC!.createStereoPanner(); p.pan.value = pan;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, .008, vol, dur); o.connect(g); g.connect(p); p.connect(amb); o.start(t); o.stop(t + dur + .05);
}
/** a few different songbirds */
function bird(t: number) {
  const pan = Math.random() * 1.6 - .8, v = .05 + Math.random() * .05, kind = Math.floor(Math.random() * 4);
  if (kind === 0) for (let i = 0; i < 3 + Math.random() * 4; i++) chirp(t + i * .11, 3400 + Math.random() * 400, 2600, .07, v, pan);
  else if (kind === 1) { chirp(t, 2200, 3600, .18, v, pan); chirp(t + .25, 3600, 2000, .25, v, pan); }
  else if (kind === 2) for (let i = 0; i < 5; i++) chirp(t + i * .07, 5200, 4400, .045, v * .7, pan);
  else { chirp(t, 1700, 1500, .3, v * 1.2, pan); chirp(t + .45, 1400, 1300, .4, v * 1.1, pan); }   // a distant cuckoo-like call
}
function cricket(t: number) {
  const pan = Math.random() * 1.6 - .8, f = 4200 + Math.random() * 900;
  for (let i = 0; i < 3; i++) { const o = AC!.createOscillator(), g = AC!.createGain(), am = AC!.createOscillator(), amg = AC!.createGain(), p = AC!.createStereoPanner(); p.pan.value = pan;
    o.frequency.value = f; am.frequency.value = 45; amg.gain.value = .5; am.connect(amg); amg.connect(g.gain);
    const s = t + i * .3; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.02, s + .02); g.gain.linearRampToValueAtTime(0, s + .16);
    o.connect(g); g.connect(p); p.connect(amb); o.start(s); am.start(s); o.stop(s + .2); am.stop(s + .2); }
}
// 대금: breathy sine with vibrato, a pentatonic (평조) scale
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21];
let deg = 4, nextNote = 0;
function daegeum(t: number, f: number, dur: number) {
  const o = AC!.createOscillator(), g = AC!.createGain(), vib = AC!.createOscillator(), vg = AC!.createGain(), lp = AC!.createBiquadFilter();
  o.type = 'triangle'; o.frequency.setValueAtTime(f * .985, t); o.frequency.linearRampToValueAtTime(f, t + .25);
  vib.frequency.value = 4.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .012, t + dur * .6); vib.connect(vg); vg.connect(o.frequency);
  lp.type = 'lowpass'; lp.frequency.value = f * 3;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .35); g.gain.setValueAtTime(.07, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(lp); lp.connect(g); g.connect(mus); o.start(t); vib.start(t); o.stop(t + dur + .1); vib.stop(t + dur + .1);
  // breath
  const n = AC!.createBufferSource(), ng = AC!.createGain(), bp = AC!.createBiquadFilter(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
  ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(.025, t + .1); ng.gain.linearRampToValueAtTime(.008, t + dur * .5); ng.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp); bp.connect(ng); ng.connect(mus); n.start(t, Math.random() * 3); n.stop(t + dur + .1);
}
function gayageum(t: number, f: number) {
  const o = AC!.createOscillator(), g = AC!.createGain(), o2 = AC!.createOscillator(), g2 = AC!.createGain();
  o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.01;
  env(g, t, .004, .08, 2.2); env(g2, t, .004, .025, .8);
  o.connect(g); o2.connect(g2); g.connect(mus); g2.connect(mus); o.start(t); o2.start(t); o.stop(t + 2.5); o2.stop(t + 1);
}
const BASE = 233.08;   // 황종 ≈ B♭3
let birdT = 0, bugT = 0, zither = false, zT = 0, zDeg = 3;
/** 거문고: a low plucked string with a little bend after the attack, struck with a bamboo stick */
function geomungo(t: number, f: number, v = 1) {
  const o = AC!.createOscillator(), g = AC!.createGain(), o2 = AC!.createOscillator(), g2 = AC!.createGain(), lp = AC!.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (Math.random() < .3 ? 1.06 : 1.01), t + .25); o.frequency.linearRampToValueAtTime(f, t + .7);
  o2.type = 'triangle'; o2.frequency.value = f * 2;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 1.2);
  env(g, t, .003, .09 * v, 2.6); env(g2, t, .003, .03 * v, .6);
  o.connect(lp); o2.connect(g2); lp.connect(g); g.connect(sfxBus); g2.connect(sfxBus); o.start(t); o2.start(t); o.stop(t + 3); o2.stop(t + 1);
  const n = AC!.createBufferSource(), ng = AC!.createGain(), bp = AC!.createBiquadFilter(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = 1800; env(ng, t, .001, .05 * v, .03); n.connect(bp); bp.connect(ng); ng.connect(sfxBus); n.start(t, Math.random() * 3); n.stop(t + .06);
}
export function setZither(v: boolean) { zither = v; }
function schedule() {
  setInterval(() => { try {
    if (!AC) return; const t = AC.currentTime;
    if (state.birds > .05 && t > birdT) { bird(t + .05); birdT = t + (2 + Math.random() * 6) / state.birds; }
    if (state.insects > .05 && t > bugT) { cricket(t + .05); bugT = t + (.6 + Math.random() * 1.6) / state.insects; }
    if (zither && t > zT) {
      zDeg = Math.max(0, Math.min(7, zDeg + [-2, -1, 0, 1, 1, 2, -1][Math.floor(Math.random() * 7)]));
      const f = BASE / 2 * Math.pow(2, SCALE[zDeg] / 12); geomungo(t + .05, f);
      if (Math.random() < .25) geomungo(t + .05, f / 2, .6);
      zT = t + [.45, .7, .7, 1.1, 1.6][Math.floor(Math.random() * 5)];
    }
    if (musicOn && !zither && t > nextNote) {
      deg = Math.max(0, Math.min(SCALE.length - 1, deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      const f = BASE * Math.pow(2, SCALE[deg] / 12), dur = 2.2 + Math.random() * 2.6;
      if (Math.random() < .8) daegeum(t + .1, f, dur);
      if (Math.random() < .5) gayageum(t + .1 + dur * .5, f / 2);
      nextNote = t + dur + 1.5 + Math.random() * 5;
    }
  } catch { /* audio unavailable */ } }, 120);
}

const sfxRaw = {
  step(surface: string, snow: boolean) {
    if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    n.buffer = noiseBuf; f.type = 'bandpass';
    f.frequency.value = surface === 'wood' ? 380 : surface === 'water' ? 1400 : snow ? 2200 : 900; f.Q.value = surface === 'wood' ? 3 : 1.2;
    env(g, t, .005, surface === 'wood' ? .3 : snow ? .16 : .12, surface === 'wood' ? .09 : .13);
    n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random() * 3); n.stop(t + .2);
    if (surface === 'wood') { const o = AC.createOscillator(), og = AC.createGain(); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + .08); env(og, t, .003, .15, .1); o.connect(og); og.connect(sfxBus); o.start(t); o.stop(t + .15); }
  },
  /** a crane's call: two bugled notes */
  crane() { if (!AC) return; const t = AC.currentTime; for (const [d, f] of [[0, 820], [.32, 760], [.9, 840]] as const) { const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'sine'; o.frequency.setValueAtTime(f, t + d); o.frequency.linearRampToValueAtTime(f * 1.12, t + d + .08); o.frequency.linearRampToValueAtTime(f * .95, t + d + .26); o2.frequency.value = f * 2; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; env(g, t + d, .02, .06, .28); o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t + d); o2.start(t + d); o.stop(t + d + .4); o2.stop(t + d + .4); } },
  /** wings beating as birds take off */
  flutter() { if (!AC) return; const t = AC.currentTime; for (let i = 0; i < 10; i++) { const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 600; env(g, t + i * .09, .01, .12 * (1 - i / 12), .07); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t + i * .09, Math.random() * 3); n.stop(t + i * .09 + .1); } },
  /** a deer's short high call */
  deer() { if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(1300, t); o.frequency.linearRampToValueAtTime(1900, t + .12); o.frequency.linearRampToValueAtTime(1100, t + .3); env(g, t, .02, .05, .3); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + .4); },
  /** found one of the ten: a plucked chord and a soft chime */
  found() { if (!AC) return; const t = AC.currentTime; [0, 5, 9, 12].forEach((s, i) => gayageum(t + i * .12, BASE * Math.pow(2, s / 12))); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = BASE * 8; env(g, t + .5, .002, .04, 2.5); o.connect(g); g.connect(sfxBus); o.start(t + .5); o.stop(t + 3.2); },
  splash() { if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1200; env(g, t, .01, .2, .5); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random()); n.stop(t + .6); },
  oar() { if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1400, t + .4); env(g, t, .15, .12, .5); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random()); n.stop(t + .8); },
  /** a few soft bites */
  munch() { if (!AC) return; const t = AC.currentTime; for (let i = 0; i < 5; i++) { const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), d = .25 + i * .38 + Math.random() * .08; n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 500; f.Q.value = 1.5; env(g, t + d, .01, .12, .12); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t + d, Math.random() * 3); n.stop(t + d + .2); } },
  /** tea poured from a pot */
  pour() { if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(); n.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1500, t + 1.6); lfo.frequency.value = 23; lg.gain.value = 300; lfo.connect(lg); lg.connect(f.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .1); g.gain.setValueAtTime(.18, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 1.8); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t); lfo.start(t); n.stop(t + 1.9); lfo.stop(t + 1.9); },
  /** a page of hanji turned */
  page() { if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .12); g.gain.linearRampToValueAtTime(0, t + .45); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random() * 3); n.stop(t + .5); },
  /** a brush stroke on paper */
  brush() { if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = .8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .05); g.gain.linearRampToValueAtTime(0, t + .35); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random() * 3); n.stop(t + .4); },
  shutter() { if (!AC) return; const t = AC.currentTime; for (const d of [0, .07]) { const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 2000; env(g, t + d, .002, .15, .05); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t + d); n.stop(t + d + .08); } },
};

/** every sound effect, guarded: a broken audio context must never stop the walk */
export const sfx = Object.fromEntries(Object.entries(sfxRaw).map(([k, f]) => [k, (...args: any[]) => { try { (f as any)(...args); } catch { /* silent */ } }])) as typeof sfxRaw;
