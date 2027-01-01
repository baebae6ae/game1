// Films short upright clips (900x1600, 30 frames a second, scaled to 1080x1920 when joined) inside the game for reels, shorts and the like. Time is stepped
// by hand, one drawn frame per 1/30 s, so a slow machine still gives a smooth picture. Needs the dev server on port 5176.
//   node wayu/tools/clip.cjs <clip> <shot> <outdir> [still]     writes <outdir>/<clip>-<shot>-0001.jpg ... and the footsteps' times
// What to film is in clip-plan.cjs; words and sound come from clip-extras.cjs, and clip-join.cjs puts it all together.
const { chromium } = require('playwright'), fs = require('fs');
const [,, clip, shotN, out, still] = process.argv;
const { CLIPS } = require('./clip-plan.cjs');
const C = CLIPS[clip], S = C.shots[+shotN], FPS = 30, N = Math.round(S.secs * FPS);
(async () => {
  const k = still ? .5 : 1, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 720 * k, height: 1280 * k }, deviceScaleFactor: 1.25, locale: 'ko-KR' });
  await c.route(/playgama|googlesynd|cloudflareinsights|api\.wayuwalk/, r => r.abort());
  await c.addInitScript(() => {
    localStorage.setItem('wayu.v2', JSON.stringify({ seen: true, together: false, askedName: true, moved: true, quality: 'high', sound: false }));
    const real = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); let held = false, t = 0, q = [];
    performance.now = () => held ? t : real();
    window.requestAnimationFrame = f => { if (!held) return raf(x => held ? void q.push(f) : f(x)); q.push(f); return q.length; };
    window.__hold = () => { t = real(); held = true; }; window.__step = ms => { t += ms; const a = q; q = []; a.forEach(f => f(t)); };
  });
  const p = await c.newPage(); p.on('pageerror', e => { if (!/fetch/i.test(e.message)) console.log('ERR', e.message); });
  await p.goto('http://localhost:5176/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__wayu, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  await p.evaluate(([C, S]) => {
    const w = __wayu, W = w.walker; document.getElementById('startBtn').click(); document.getElementById('app').classList.add('bare');
    w.setFlow(0); w.setSeason(C.season); w.setWeather(S.clear ? 'clear' : C.weather); w.setHour(S.hour);
    const [where, a, b, off = 0, side = 0] = S.walk || S.sit, pv = w.pavs.find(q => q.name === where) || { x: -40, z: 84, r: 0, y: 0, hut: true };
    if (S.walk) { const yaw = b; W.s.pos.set(pv.x - Math.sin(yaw) * a, 0, pv.z - Math.cos(yaw) * a); W.s.pos.y = w.floorY(W.s.pos.x, W.s.pos.z); W.s.yaw = yaw; W.s.mode = 'walk'; w.cam.yaw = w.cam.tYaw = yaw + Math.PI; w.cam.lastTouch = 1e9;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); }
    else { W.s.pos.set(pv.x + Math.sin(b) * off - Math.cos(b) * side, 0, pv.z + Math.cos(b) * off + Math.sin(b) * side); W.s.pos.y = pv.hut ? w.floorY(pv.x, pv.z) + .84 /* the hut's wooden step */ : w.floorY(W.s.pos.x, W.s.pos.z); W.s.yaw = b; W.s.mode = 'sit'; W.sit(a); w.pastime(a); }
    window.__steps = []; window.__f = 0; window.__rec = false; const up = W.update.bind(W); W.update = (...x) => { const r = up(...x); if (r.stepped && window.__rec) window.__steps.push([window.__f / 30, r.surface]); return r; };
    const plume = [], mix = (x, y, u) => x + (y - x) * u, draw = w.post.render.bind(w.post), base = { x: 0, y: 0, z: 0, yaw: 0, set: false };
    w.scene.traverse(o => { if (o.isSprite && o.userData.ph !== undefined) plume.push(o); });
    w.post.render = (sc, cam) => {
      for (const o of plume) o.visible = false;   // seen from close by in daylight the tea smoke is only a dark bar
      const u = window.__u || 0, e = u * u * (3 - 2 * u), s = W.s; if (S.sit ? !base.set : true) Object.assign(base, { x: s.pos.x, y: S.walk && base.set ? mix(base.y, s.pos.y, .12) : s.pos.y, z: s.pos.z, yaw: S.walk ? S.walk[2] : s.yaw, set: true });
      // offsets from the walker as they face: right, up, forward (behind them is less than 0)
      const at = ([r, h, d]) => { const sn = Math.sin(base.yaw), cs = Math.cos(base.yaw); return [base.x + sn * d - cs * r, base.y + h, base.z + cs * d + sn * r]; };
      const A = at(S.cam[0]), B = at(S.cam[1]), L = at(S.look); cam.position.set(mix(A[0], B[0], e), mix(A[1], B[1], e), mix(A[2], B[2], e)); cam.lookAt(L[0], L[1], L[2]); cam.updateMatrixWorld(); draw(sc, cam);
    };
  }, [C, S]);
  await p.waitForTimeout(400); await p.evaluate(() => __hold());
  const warm = 150; for (let i = 0; i < warm; i += 10) await p.evaluate(() => { const g = __wayu.post.render, n = () => {}; __wayu.post.render = n; for (let j = 0; j < 10; j++) __step(1000 / 30); __wayu.post.render = g; });   // rain, smoke and light settle unseen
  const want = still ? [0, .5, 1].map(u => Math.round(u * (N - 1))) : null, t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const shoot = !want || want.includes(i);
    const d = await p.evaluate(([i, N, S, shoot]) => { const u = i / (N - 1); window.__u = u; window.__f = i; window.__rec = true; if (S.to) __wayu.setHour(S.hour + (S.to - S.hour) * u); const g = __wayu.post.render; if (!shoot) __wayu.post.render = () => {}; __step(1000 / 30); __wayu.post.render = g; return shoot ? document.getElementById('gl').toDataURL('image/jpeg', .94) : ''; }, [i, N, S, shoot]);
    if (shoot) fs.writeFileSync(`${out}/${clip}-${shotN}-${String(i + 1).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  fs.writeFileSync(`${out}/${clip}-${shotN}.json`, JSON.stringify({ secs: S.secs, steps: await p.evaluate(() => __steps) }));
  console.log(clip, shotN, N, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's'); await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
