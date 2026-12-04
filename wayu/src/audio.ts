// All sound is synthesised, and kept quiet. Nothing in nature holds still, so neither does anything here:
// wind is a deep murmur that swells and falls on its own uneven breath, with leaves rustling in the gusts;
// a stream is hundreds of tiny bubbles rather than a hiss; rain is single drops; birds sing in real phrases
// (a tit's two notes, a bush warbler's whistle and trill, a bulbul's chatter, a far cuckoo, a dove) with distant
// ones softer and more echoing; crickets are few and spread out. Over it, if wanted, a sparse 대금 and 가야금.
let AC: AudioContext | null = null, master: GainNode, amb: GainNode, mus: GainNode, sfxBus: GainNode, verbIn: GainNode;
let noiseBuf: AudioBuffer, brownBuf: AudioBuffer;
let on = true, musicOn = true, failed = false, volume = .6;

/** stereo noise, a different random stream in each ear so it sounds wide rather than in the middle of the head */
function makeNoise(ctx: AudioContext, kind: 'pink' | 'brown', secs = 6) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .18; }
      else { br = (br + .02 * w) / 1.02; d[i] = br * 3.2; }
    }
    // cross-fade the ends so the loop has no click
    const f = Math.floor(ctx.sampleRate * .05); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
  }
  return b;
}
type Layer = { g: GainNode; f: BiquadFilterNode; f2?: BiquadFilterNode };
const L: Record<string, Layer> = {};
function layer(name: string, buf: AudioBuffer, type: BiquadFilterType, freq: number, q: number, second?: [BiquadFilterType, number]) {
  const ctx = AC!, src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = .92 + Math.random() * .16;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  let last: AudioNode = f, f2: BiquadFilterNode | undefined;
  if (second) { f2 = ctx.createBiquadFilter(); f2.type = second[0]; f2.frequency.value = second[1]; f.connect(f2); last = f2; }
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f); last.connect(g); g.connect(amb); src.start(0, Math.random() * buf.duration);
  L[name] = { g, f, f2 };
}

/** Start the sound. Never throws: if the browser's audio is stuck (mobile Safari can leave it broken after a page
 *  is killed in the background, until the browser restarts) the walk simply goes on in silence. Returns false then. */
export function initAudio() {
  if (AC) { wake(); return true; }
  if (failed) return false;
  const C = (window.AudioContext || (window as any).webkitAudioContext); if (!C) { failed = true; return false; }
  let ctx: AudioContext | null = null;
  try {
    ctx = new C() as AudioContext; AC = ctx;
    noiseBuf = makeNoise(ctx, 'pink'); brownBuf = makeNoise(ctx, 'brown');
    master = ctx.createGain(); master.gain.value = on ? volume : 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 2.5; comp.knee.value = 12; comp.connect(master);
    amb = ctx.createGain(); amb.gain.value = 5.5; amb.connect(comp);
    mus = ctx.createGain(); mus.gain.value = musicOn ? .32 : 0; mus.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = .6; sfxBus.connect(comp);
    // a soft, airy reverb: distant birds, calls and music echo a little off the hills
    const rv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; d[i] = lp * Math.pow(1 - i / len, 3.5); } }
    rv.buffer = ir; verbIn = ctx.createGain(); verbIn.gain.value = .3; verbIn.connect(rv); rv.connect(comp);
    mus.connect(verbIn); sfxBus.connect(verbIn);
    // the steady parts of the landscape; their levels drift by themselves (see breathe())
    layer('wind', brownBuf, 'lowpass', 380, .5);
    layer('leaves', noiseBuf, 'bandpass', 3200, .5, ['highshelf', 6000]);
    layer('stream', noiseBuf, 'bandpass', 900, .6);
    layer('fall', brownBuf, 'lowpass', 900, .4);
    layer('fallHi', noiseBuf, 'bandpass', 2200, .4);
    layer('rain', noiseBuf, 'highpass', 2600, .4, ['lowpass', 8000]);
    schedule(); wake();
    return true;
  } catch (e) {
    console.warn('와유: sound is unavailable', e);
    AC = null; failed = true; for (const k of Object.keys(L)) delete L[k];
    try { ctx?.close(); } catch { /* already gone */ }
    return false;
  }
}
/** mobile browsers suspend (or 'interrupt') audio when the page goes to the background; ask for it back */
function wake() { try { if (AC && AC.state !== 'running') AC.resume().catch(() => { /* will retry on the next touch */ }); } catch { /* ignore */ } }
for (const ev of ['visibilitychange', 'pageshow', 'pointerdown', 'keydown']) addEventListener(ev, () => { if (!document.hidden) wake(); }, { passive: true } as any);
export const audioOk = () => !!AC && !failed;

export function setSound(v: boolean) { on = v; try { if (AC) master.gain.setTargetAtTime(v ? volume : 0, AC.currentTime, .2); } catch { /* audio unavailable */ } }
export function setMusic(v: boolean) { musicOn = v; try { if (AC) mus.gain.setTargetAtTime(v ? .32 : 0, AC.currentTime, .8); } catch { /* audio unavailable */ } }
/** overall loudness, 0..1 */
export function setVolume(v: number) { volume = Math.max(0, Math.min(1, v)); try { if (AC && on) master.gain.setTargetAtTime(volume, AC.currentTime, .1); } catch { /* audio unavailable */ } }
export const soundOn = () => on, musicIsOn = () => musicOn, getVolume = () => volume;

/** what the place around the walker sounds like (all 0..1); applied gently by breathe() */
const want = { wind: .3, river: 0, fall: 0, rain: 0, birds: 0, insects: 0 };
export function ambience(a: { wind: number; river: number; fall: number; rain: number; night: number; birds: number; insects: number }) {
  want.wind = a.wind; want.river = a.river; want.fall = a.fall; want.rain = a.rain; want.birds = a.birds; want.insects = a.insects;
}

// ------------------------------------------------------------ slow, uneven modulation (nothing stays still)
/** a value that wanders between lo and hi, picking a new goal every so often and drifting toward it */
function wander(lo: number, hi: number, every: [number, number]) {
  let v = (lo + hi) / 2, goal = v, next = 0;
  return (t: number, dt: number) => { if (t > next) { goal = lo + Math.random() * (hi - lo); next = t + every[0] + Math.random() * (every[1] - every[0]); } v += (goal - v) * Math.min(1, dt * 1.4); return v; };
}
const gustW = wander(.25, 1, [1.5, 6]), windTone = wander(220, 620, [2, 7]), rustle = wander(.4, 1, [.2, .8]), streamW = wander(.7, 1.1, [1, 3]), fallW = wander(.85, 1.05, [.5, 2]);
let lastBreath = 0;
function breathe(t: number) {
  const dt = Math.min(.5, t - lastBreath); lastBreath = t;
  const set = (n: string, v: number, tau = .5) => L[n].g.gain.setTargetAtTime(v, t, tau);
  const gust = gustW(t, dt), w = want.wind;
  set('wind', (.018 + w * .05) * (.35 + gust * .65), .9);
  L.wind.f.frequency.setTargetAtTime(windTone(t, dt) * (.7 + w * .5) * (.8 + gust * .4), t, 1.2);
  set('leaves', w * w * gust * gust * .016 * rustle(t, dt), .25);
  set('stream', want.river * .02 * streamW(t, dt), .6);
  const fw = fallW(t, dt); set('fall', want.fall * .12 * fw, .4); set('fallHi', want.fall * .035 * fw, .3);
  set('rain', want.rain * .03, 1.5);
}

// ------------------------------------------------------------ small events: bubbles, drops, birds, crickets
function pan(ctx: AudioContext, p: number, to: AudioNode) { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; }
function env(g: GainNode, t: number, a: number, peak: number, d: number) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
/** one bubble in a stream: a tiny sine that rises in pitch as it bursts */
function bubble(t: number) {
  const ctx = AC!, r = Math.random(), f0 = 380 + r * r * 1500, dur = .012 + Math.random() * .045;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.4 + Math.random() * .9), t + dur);
  env(g, t, .002, .006 + Math.random() * .012, dur); o.connect(g); g.connect(pan(ctx, Math.random() * 1.6 - .8, amb)); o.start(t); o.stop(t + dur + .02);
}
/** one raindrop on leaves or ground */
function drop(t: number) {
  const ctx = AC!, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 4500; f.Q.value = 1.2 + Math.random() * 2;
  env(g, t, .001, .01 + Math.random() * .025, .01 + Math.random() * .02); n.connect(f); f.connect(g); g.connect(pan(ctx, Math.random() * 1.8 - .9, amb));
  n.start(t, Math.random() * 5); n.stop(t + .05);
}
/** a birdsong syllable: a pitch contour, a smooth swell and fade, an optional warble (fm), heard from near or far */
function syl(t: number, curve: number[], dur: number, vol: number, p: number, far: number, fm?: [number, number]) {
  const ctx = AC!, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.frequency.setValueCurveAtTime(new Float32Array(curve), t, dur);
  if (fm) { const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = fm[0]; mg.gain.value = fm[1]; m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + dur + .02); }
  const shape = new Float32Array(16); for (let i = 0; i < 16; i++) shape[i] = Math.pow(Math.sin(Math.PI * i / 15), 1.5) * vol;
  g.gain.value = 0; g.gain.setValueCurveAtTime(shape, t, dur);   // (no other event may share the curve's span)
  lp.type = 'lowpass'; lp.frequency.value = 9000 - far * 6000;
  const out = pan(ctx, p, amb); o.connect(g); g.connect(lp); lp.connect(out);
  const send = ctx.createGain(); send.gain.value = .2 + far * .8; lp.connect(send); send.connect(verbIn);
  o.start(t); o.stop(t + dur + .02);
}
/** a short song from one of a few kinds of bird; far ones are quieter, duller and more echoing */
function bird(t: number, kind: number) {
  const p = Math.random() * 1.8 - .9, far = Math.random(), v = (.016 + Math.random() * .012) * (1 - far * .6), j = (x: number) => x * (.94 + Math.random() * .12);
  if (kind === 0) {           // 박새: a bright two-note 'tsee-pi' a few times
    const a = j(5200), b = j(3700), n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) { syl(t + i * .32, [a, a * .95], .09, v, p, far); syl(t + i * .32 + .12, [b * 1.04, b], .11, v * .9, p, far); }
  } else if (kind === 1) {    // 휘파람새: a long swelling whistle, then a falling trill
    syl(t, [j(1250), j(1300), j(1500)], .75, v * 1.2, p, far, [5, 12]);
    const s = t + .95, f = j(3400); for (let i = 0; i < 7; i++) syl(s + i * .07, [f * (1 - i * .03), f * (1 - i * .03) * .86], .06, v * (1 - i * .08), p, far);
  } else if (kind === 2) {    // 직박구리: a few loud, warbled, slurred notes
    const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const f = j(2400); syl(t + i * .24, [f, f * 1.3, f * .95], .17, v * 1.1, p, far * .5, [55, 260]); }
  } else if (kind === 3) {    // 뻐꾸기: far off, two pure notes, repeated
    const f = j(680), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { syl(t + i * .95, [f, f * .99], .24, .012, p, .9); syl(t + i * .95 + .33, [f * .82, f * .8], .34, .011, p, .9); }
  } else {                    // 멧비둘기: low soft hoots, 'gu-gu, gu-gu'
    const f = j(430); [0, .45, 1.05, 1.5].forEach((d, i) => syl(t + d, [f * (i % 2 ? .96 : 1.04), f * .95], i % 2 ? .38 : .3, .013, p, .75, [6, 5]));
  }
}
/** a cricket: a few quick pulses near 4.5 kHz, somewhere off to one side */
function cricket(t: number) {
  const f = 4100 + Math.random() * 900, p = Math.random() * 1.8 - .9, v = .0035 + Math.random() * .004, pulses = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < pulses; i++) syl(t + i * .045, [f, f * .99], .03, v, p, .5);
}

// ------------------------------------------------------------ music: 대금 over 가야금, and the 거문고 when you play it
// 대금: a breathy flute, a sine with a little of its octave, sliding into each note, vibrato growing as it is held
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21];
let deg = 4, nextNote = 0;
function daegeum(t: number, f: number, dur: number) {
  const ctx = AC!, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .3); o2.frequency.setValueAtTime(f * 1.94, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + .3);
  vib.frequency.value = 4.2 + Math.random() * .8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .01, t + dur * .7); vib.connect(vg); vg.connect(o.frequency);
  lp.type = 'lowpass'; lp.frequency.value = f * 4;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .45); g.gain.setValueAtTime(.045, t + dur * .65); g.gain.linearRampToValueAtTime(0, t + dur);
  g2.gain.value = .22;
  o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(mus); o.start(t); o2.start(t); vib.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1); vib.stop(t + dur + .1);
  const n = ctx.createBufferSource(), ng = ctx.createGain(), bp = ctx.createBiquadFilter(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f * 2.5; bp.Q.value = 1.5;
  ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(.02, t + .12); ng.gain.linearRampToValueAtTime(.006, t + dur * .5); ng.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp); bp.connect(ng); ng.connect(mus); n.start(t, Math.random() * 3); n.stop(t + dur + .1);
}
function gayageum(t: number, f: number) {
  const o = AC!.createOscillator(), g = AC!.createGain(), o2 = AC!.createOscillator(), g2 = AC!.createGain();
  o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.01;
  env(g, t, .004, .08, 2.2); env(g2, t, .004, .025, .8);
  o.connect(g); o2.connect(g2); g.connect(mus); g2.connect(mus); o.start(t); o2.start(t); o.stop(t + 2.5); o2.stop(t + 1);
}
const BASE = 233.08;   // 황종 ≈ B♭3
let zither = false, zT = 0, zDeg = 3;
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

/** the clock that drives everything above: breathing levels, bubbles, drops, birds, crickets, music */
let birdT = 0, bugT = 0, nextBubble = 0, nextDrop = 0, timer = 0;
function schedule() {
  if (timer) return;
  timer = window.setInterval(() => { try {
    if (!AC || AC.state !== 'running') return; const t = AC.currentTime, ahead = t + .15;
    breathe(t);
    // the stream: bubbles come in uneven clusters, more of them the closer the water
    if (want.river > .05) { if (nextBubble < t) nextBubble = t; while (nextBubble < ahead) { bubble(nextBubble); nextBubble += (Math.random() < .25 ? .004 : .02 + Math.random() * .06) / (.3 + want.river * 2.4); } }
    if (want.rain > .05) { if (nextDrop < t) nextDrop = t; while (nextDrop < ahead) { drop(nextDrop); nextDrop += (.008 + Math.random() * .05) / want.rain; } }
    if (want.birds > .05 && t > birdT) {
      // tits and warblers sing most, a bulbul now and then, cuckoo and dove from far off
      const r = Math.random(), kind = r < .32 ? 0 : r < .58 ? 1 : r < .75 ? 2 : r < .88 ? 3 : 4;
      bird(t + .05, kind); birdT = t + (3 + Math.random() * 9) / want.birds;
    }
    if (want.insects > .05 && t > bugT) { cricket(t + .05); if (Math.random() < .3) cricket(t + .2 + Math.random() * .3); bugT = t + (.35 + Math.random() * 1.2) / want.insects; }
    if (zither && t > zT) {
      zDeg = Math.max(0, Math.min(7, zDeg + [-2, -1, 0, 1, 1, 2, -1][Math.floor(Math.random() * 7)]));
      const f = BASE / 2 * Math.pow(2, SCALE[zDeg] / 12); geomungo(t + .05, f);
      if (Math.random() < .25) geomungo(t + .05, f / 2, .6);
      zT = t + [.45, .7, .7, 1.1, 1.6][Math.floor(Math.random() * 5)];
    }
    if (musicOn && !zither && t > nextNote) {
      deg = Math.max(0, Math.min(SCALE.length - 1, deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      const f = BASE * Math.pow(2, SCALE[deg] / 12), dur = 2.4 + Math.random() * 2.8;
      if (Math.random() < .8) daegeum(t + .1, f, dur);
      if (Math.random() < .5) gayageum(t + .1 + dur * .5, f / 2);
      nextNote = t + dur + 2 + Math.random() * 6;
    }
  } catch { /* audio unavailable */ } }, 100);
}

const sfxRaw = {
  step(surface: string, snow: boolean) {
    if (!AC) return; const t = AC.currentTime, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    n.buffer = noiseBuf; f.type = 'bandpass';
    f.frequency.value = surface === 'wood' ? 380 : surface === 'water' ? 1400 : snow ? 2200 : 900; f.Q.value = surface === 'wood' ? 3 : 1.2;
    env(g, t, .005, surface === 'wood' ? .16 : snow ? .09 : .06, surface === 'wood' ? .09 : .13);
    n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t, Math.random() * 3); n.stop(t + .2);
    if (surface === 'wood') { const o = AC.createOscillator(), og = AC.createGain(); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + .08); env(og, t, .003, .08, .1); o.connect(og); og.connect(sfxBus); o.start(t); o.stop(t + .15); }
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
  /** passing a 거문고 trace: one plucked string */
  pluck() { if (!AC) return; gayageum(AC.currentTime, BASE * [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3][Math.floor(Math.random() * 5)]); },
  /** a friend has come: a small wind bell under the eaves, two soft strikes */
  bell() { if (!AC) return; const t = AC.currentTime; for (const [d, f] of [[0, 1568], [.42, 2093]] as const) for (const [m, a] of [[1, .05], [2.76, .012], [5.4, .005]] as const) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f * m; env(g, t + d, .003, a, 2.4 / m); o.connect(g); g.connect(sfxBus); o.start(t + d); o.stop(t + d + 2.6); } },
  shutter() { if (!AC) return; const t = AC.currentTime; for (const d of [0, .07]) { const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 2000; env(g, t + d, .002, .15, .05); n.connect(f); f.connect(g); g.connect(sfxBus); n.start(t + d); n.stop(t + d + .08); } },
};

/** every sound effect, guarded: a broken audio context must never stop the walk */
export const sfx = Object.fromEntries(Object.entries(sfxRaw).map(([k, f]) => [k, (...args: any[]) => { try { (f as any)(...args); } catch { /* silent */ } }])) as typeof sfxRaw;
