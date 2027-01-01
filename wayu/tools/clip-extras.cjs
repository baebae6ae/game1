// The words and the sound for the clips that clip.cjs films. Needs the dev server on port 5176.
//   node wayu/tools/clip-extras.cjs <clip> <framesdir> [words]     writes <clip>-line.png, <clip>-end.png and <clip>.wav there
// The sound is the game's own (src/audio.ts), recorded as it plays, with the walker's steps where they fall in the film.
const { chromium } = require('playwright'), fs = require('fs');
const [,, clip, dir] = process.argv, LINE = {
  rain: ['퇴근하고', '누워서 걷는 곳'], snow: ['아무것도', '안 해도 되는 게임'], sun: ['새해 해돋이', '못 본 사람?'] };
const AIR = { rain: { wind: .6, river: .3, fall: 0, rain: 1, night: 0, birds: 0, insects: 0 }, snow: { wind: .55, river: 0, fall: 0, rain: 0, night: 0, birds: .25, insects: 0 }, sun: { wind: .5, river: 0, fall: 0, rain: 0, night: 0, birds: .9, insects: 0 } };
const shots = []; for (let i = 0; fs.existsSync(`${dir}/${clip}-${i}.json`); i++) shots.push(JSON.parse(fs.readFileSync(`${dir}/${clip}-${i}.json`)));
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.route(/playgama|googlesynd|cloudflareinsights/, r => r.abort()); await p.goto('http://localhost:5176/about/'); await p.waitForTimeout(500);
  const draw = (body, name) => p.evaluate(async h => { document.head.querySelectorAll('style,link[rel=stylesheet]:not([href*=fonts])').forEach(e => e.remove()); document.documentElement.style.cssText = document.body.style.cssText = 'margin:0;background:transparent;max-width:none;padding:0'; document.body.innerHTML = h; await document.fonts.ready; await Promise.all([...document.querySelectorAll('[style*=font]')].map(e => document.fonts.load(getComputedStyle(e).font, e.textContent))); return [...document.fonts].filter(f => f.status === 'loaded').length; }, body)
    .then(n => { if (!n) throw new Error('no web font loaded'); return p.screenshot({ path: `${dir}/${clip}-${name}.png`, omitBackground: true }); });
  const halo = 'text-shadow:0 0 14px #f4efe3,0 0 28px #f4efe3,0 0 50px #f4efe3,0 0 80px #f4efe3';
  // kept clear of the parts the apps cover: the top bar, the buttons on the right, the caption at the foot
  await draw(`<div style="position:absolute;left:0;right:0;top:270px;text-align:center;font:400 148px/1.0 'Nanum Brush Script';color:#1f1b18;${halo}">${LINE[clip].join('<br>')}</div>`, 'line');
  const paper = 'background:radial-gradient(closest-side,rgba(244,239,227,.96) 0 55%,rgba(244,239,227,0))';
  await draw(`<div style="position:absolute;left:90px;right:90px;top:120px;height:640px;${paper}"></div><div style="position:absolute;left:0;right:0;top:250px;text-align:center;color:#1f1b18;${halo}"><div style="font:400 230px/1 'Nanum Brush Script'">와유</div><div style="font:700 50px/1.5 'Gowun Batang';letter-spacing:.02em">wayuwalk.com</div><div style="font:400 38px/1.6 'Gowun Batang'">설치 없이 그냥 열면 돼요</div></div>`, 'end');
  if (shots.length && !process.argv.includes('words')) {
    const total = shots.reduce((a, s) => a + s.secs, 0), steps = []; let at = 0; for (const s of shots) { for (const [t, k] of s.steps) steps.push([at + t, k]); at += s.secs; }
    const pcm = await p.evaluate(async ([air, steps, total, snow]) => {
      let ctx, dest; const AC0 = window.AudioContext; window.AudioContext = class extends AC0 { constructor() { super({ sampleRate: 48000 }); ctx = this; dest = this.createScriptProcessor(4096, 2, 2); dest.connect(super.destination); } get destination() { return dest || super.destination; } };
      const a = await import('/src/audio.ts'); a.initAudio(); a.setMusic(true); a.setVolume(1); a.ambience(air);
      await new Promise(r => setTimeout(r, 4000)); const L = [], R = []; const t0 = ctx.currentTime;
      dest.onaudioprocess = e => { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); };
      for (const [t, k] of steps) setTimeout(() => a.sfx.step(k, snow), t * 1000);
      await new Promise(r => setTimeout(r, total * 1000 + 600)); void t0;
      const n = L.length * 4096, o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i >> 12][i & 4095])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i >> 12][i & 4095])) * 32767; }
      const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
    }, [AIR[clip], steps, total, clip !== 'rain']);
    const d = Buffer.from(pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
    fs.writeFileSync(`${dir}/${clip}.wav`, Buffer.concat([h, d]));
  }
  console.log(clip, 'extras done', shots.length, 'shots'); await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
