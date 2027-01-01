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
  await p.goto(`http://localhost:${process.env.PORT || 5176}/?s=moon` /* (a scene where the walk starts at once, on the spot) */, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__wayu, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  await p.evaluate(async ([C, S]) => {
    const w = __wayu, W = w.walker, { figure, pose } = await import('/src/walker.ts'); document.getElementById('startBtn').click(); document.getElementById('app').classList.add('bare');
    w.setFlow(0); w.setSeason(S.season || C.season); w.setWeather(S.clear ? 'clear' : S.weather || C.weather); w.setHour(S.hour);
    if (S.as || C.look !== undefined) W.setLook(S.as || C.look);
    const key = (e, c) => dispatchEvent(new KeyboardEvent(e, { code: c })); window.__events = [];
    if (S.boat) { const [x, z, yaw] = S.boat; W.boat.position.x = x; W.boat.position.z = z; W.boat.rotation.y = yaw - Math.PI / 2; W.s.mode = 'walk'; W.board(); W.s.yaw = yaw; if (S.row) key('keydown', 'KeyW'); }
    // standing face to the camera, then (at S.go seconds) off they run
    else if (S.stand) { const [x, z, yaw] = S.stand; W.s.mode = 'walk'; W.s.pos.set(x, w.floorY(x, z), z); W.s.yaw = S.away ? yaw : yaw + Math.PI; w.cam.yaw = w.cam.tYaw = yaw + Math.PI; w.cam.lastTouch = 1e9; window.__events = [[S.go, () => { key('keydown', 'KeyW'); if (!S.stroll) key('keydown', 'ShiftLeft'); }]]; }
    else {
    const [where, a, b, off = 0, side = 0] = S.walk || S.sit, pv = Array.isArray(where) ? { x: where[0], z: where[1] } : (where === 'field' && (await import('/src/terrain.ts')).FIELD) || w.pavs.find(q => q.name === where) || { x: -40, z: 84, r: 0, y: 0, hut: true };
    if (S.walk) { const yaw = b; W.s.pos.set(pv.x - Math.sin(yaw) * a, 0, pv.z - Math.cos(yaw) * a); W.s.pos.y = w.floorY(W.s.pos.x, W.s.pos.z); W.s.yaw = yaw; W.s.mode = 'walk'; w.cam.yaw = w.cam.tYaw = yaw + Math.PI; w.cam.lastTouch = 1e9;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); }
    else { W.s.pos.set(pv.x + Math.sin(b) * off - Math.cos(b) * side, 0, pv.z + Math.cos(b) * off + Math.sin(b) * side); W.s.pos.y = pv.hut ? w.floorY(pv.x, pv.z) + .84 /* the hut's wooden step */ : w.floorY(W.s.pos.x, W.s.pos.z); W.s.yaw = b; W.s.mode = 'sit'; W.sit(a); w.pastime(a); } }
    // someone sitting beside them (metres to the right, turned by, clothes, pastime)
    let friend = null; if (S.friend) { const [r, turn, look, act] = S.friend, y = W.s.yaw, f = figure(look), x = W.s.pos.x - Math.cos(y) * r, z = W.s.pos.z + Math.sin(y) * r; w.scene.add(f.root);
      friend = { f, st: { pos: W.s.pos.clone().set(x, W.s.pos.y, z), yaw: y + turn, mode: 'sit', act, vel: 0, phase: 0, sitK: 1, napK: 0, eatT: 0, emote: null, emoteT: 0 } }; }
    // a crowd standing round them: [metres to the right, metres ahead, turned by, type, 'sit' | wave or bow at this second]
    const crowd = (S.crowd || []).map(([rt, fw, turn, ty, emote, at]) => { const y = W.s.yaw, f = figure({ robe: 0, sash: 0, ty }, true), x = W.s.pos.x - Math.cos(y) * rt + Math.sin(y) * fw, z = W.s.pos.z + Math.sin(y) * rt + Math.cos(y) * fw; w.scene.add(f.root);
      return { f, emote, at, st: { pos: W.s.pos.clone().set(x, w.floorY(x, z), z), yaw: y + turn, mode: emote === 'sit' ? 'sit' : 'walk', act: 'look', vel: 0, phase: 0, sitK: emote === 'sit' ? 1 : 0, napK: 0, eatT: 0, emote: null, emoteT: 0 } }; });
    for (const [at, emote] of S.emotes || []) __events.push([at, () => { W.s.emote = emote; W.s.emoteT = 3; }]);
    let toYaw = null; for (const [at, by] of S.turns || []) __events.push([at, () => { toYaw = S.stand[2] + by; }]); if (S.stand) __events.push([S.go, () => { toYaw = null; }]);
    __events.sort((a, b) => a[0] - b[0]);
    let clock = 0; window.__steps = []; window.__f = 0; window.__rec = false; const up = W.update.bind(W); W.update = (...x) => { const r = up(...x); if (toYaw !== null) W.s.yaw += (toYaw - W.s.yaw) * (1 - Math.exp(-x[0] * 4)); if (friend) pose(friend.f, friend.st, x[0], (clock += x[0]) + 7); for (const [i, c] of crowd.entries()) { if (c.emote && window.__rec && window.__f === Math.round(c.at * 30)) { c.st.emote = c.emote; c.st.emoteT = 3; } pose(c.f, c.st, x[0], clock + i * 1.7); } if (crowd.length) clock += x[0]; if (S.boat) W.s.yaw = W.s.boatYaw; if (r.stepped && window.__rec) window.__steps.push([window.__f / 30, r.surface]); return r; };
    const plume = [], mix = (x, y, u) => x + (y - x) * u, draw = w.post.render.bind(w.post), base = { x: 0, y: 0, z: 0, yaw: 0, set: false };
    w.scene.traverse(o => { if (o.isSprite && o.userData.ph !== undefined) plume.push(o); });
    w.post.render = (sc, cam) => {
      for (const o of plume) o.visible = false;   // seen from close by in daylight the tea smoke is only a dark bar
      const u = window.__u || 0, e = u * u * (3 - 2 * u), s = W.s; if (S.sit || S.stand ? !base.set : true) Object.assign(base, { x: s.pos.x, y: S.walk && base.set ? mix(base.y, s.pos.y, .12) : s.pos.y, z: s.pos.z, yaw: S.walk ? S.walk[2] : S.stand ? S.stand[2] : S.boat ? S.boat[2] : s.yaw, set: true });
      // offsets from the walker as they face: right, up, forward (behind them is less than 0)
      const at = ([r, h, d]) => { const sn = Math.sin(base.yaw), cs = Math.cos(base.yaw); return [base.x + sn * d - cs * r, base.y + h, base.z + cs * d + sn * r]; };
      const A = at(S.cam[0]), B = at(S.cam[1]), L = at(S.look); cam.position.set(mix(A[0], B[0], e), mix(A[1], B[1], e), mix(A[2], B[2], e)); cam.lookAt(L[0], L[1], L[2]); cam.updateMatrixWorld(); draw(sc, cam);
    };
  }, [C, S]);
  await p.waitForTimeout(400); await p.evaluate(() => __hold());
  const warm = 150; for (let i = 0; i < warm; i += 10) await p.evaluate(() => { const g = __wayu.post.render, n = () => {}; __wayu.post.render = n; for (let j = 0; j < 10; j++) __step(1000 / 30); __wayu.post.render = g; });   // rain, smoke and light settle unseen
  const hourAt = t => { const h = S.hours; if (!h) return S.hour + (S.to - S.hour) * (t * FPS / (N - 1)); let i = 1; while (i < h.length - 1 && t > h[i][0]) i++; const [a, x] = h[i - 1], [b, y] = h[i], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * u * u * (3 - 2 * u); };
  const want = still ? (S.stills || [0, .5, 1]).map(u => Math.round(u * (N - 1))) : null, t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const shoot = !want || want.includes(i);
    const d = await p.evaluate(([i, N, hour, shoot]) => { const u = i / (N - 1); window.__u = u; window.__f = i; window.__rec = true; if (hour !== null) __wayu.setHour(hour); while (__events.length && i / 30 >= __events[0][0]) __events.shift()[1](); const g = __wayu.post.render; if (!shoot) __wayu.post.render = () => {}; __step(1000 / 30); __wayu.post.render = g; return shoot ? document.getElementById('gl').toDataURL('image/jpeg', .94) : ''; }, [i, N, S.to || S.hours ? hourAt(i / FPS) : null, shoot]);
    if (shoot) fs.writeFileSync(`${out}/${clip}-${shotN}-${String(i + 1).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  fs.writeFileSync(`${out}/${clip}-${shotN}.json`, JSON.stringify({ secs: S.secs, steps: await p.evaluate(() => __steps) }));
  console.log(clip, shotN, N, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's'); await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
