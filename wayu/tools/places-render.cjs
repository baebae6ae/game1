// Takes the pictures of the place guide (public/places/<id>.jpg, 960x600) and of the seasons on the title page
// (public/home/<season>.jpg) inside the site, with the walker in each.
// Usage: start the dev server on port 5176 (npx vite --config wayu/vite.config.ts --port 5176), then
//   node wayu/tools/places-render.cjs ['["bridge","spring"]'] [outdir]     (needs Playwright; PORT for another port)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const OUT = process.argv[3] || path.join(__dirname, '../public/');
// season, hour, weather; on: the place looked at (a pavilion's name or [x, z]); from: metres to it and the bearing walked
// from (none: from the middle of the highland); cam: metres behind, above and to the side of the walker, and how high it looks
const P = {
  bridge: ['autumn', 9.5, 'clear', 'bridge', 9.5, 1.25, [6.2, 3, 1.6, .5]], ferry: ['summer', 7.6, 'mist', 'ferry', 0, null, [6, 2.4, 1.8, 1.1]],
  lakeside: ['autumn', 18.4, 'clear', '호숫가 정자', 10, null, [5.5, 2.4, 1.8, 1.7]], hut: ['winter', 12, 'clear', 'hut', 11, .5, [5.5, 2.4, 2, 1.5]],
  west: ['autumn', 18, 'clear', '서쪽 벼랑 정자', 10, null, [5.5, 2.4, -1.8, 1.7]], grove: ['summer', 15, 'clear', 'grove', 17, null, [5.5, 2.2, 1.6, 1.7]],
  flower: ['spring', 12, 'clear', '꽃동산 정자', 11, null, [5.5, 2.4, -1.8, 1.9]], north: ['summer', 8, 'mist', '북쪽 벼랑 정자', 10, null, [5.5, 2.4, 1.8, 1.7]],
  falls: ['spring', 9, 'clear', '폭포 정자', 11, null, [5.5, 2.6, 1.8, 2]], pine: ['winter', 11, 'snow', '천년송', 7, null, [6, 2.2, 1.8, 2.2]],
  hill: ['spring', 14, 'rain', '언덕 정자', 11, null, [5.5, 2.4, -1.8, 1.9]], field: ['summer', 12, 'clear', 'field', 6, null, [5.5, 2.4, 1.6, 1.1]],
  east: ['summer', 6.5, 'clear', '동쪽 벼랑 정자', 10, null, [5.5, 2.4, 1.8, 1.7]],
  silver: ['autumn', 16.3, 'clear', '억새 정자', 24, .25, [5.5, 2.4, 1.8, 2]], tea: ['spring', 9, 'clear', '차밭 정자', 26, 1.2, [6, 3, -1.8, 1.9]],
  mirror: ['spring', 9.5, 'clear', [186, -92], 31, -1.2, [5, 2.6, 1.8, 1.2]], towers: ['autumn', 17.2, 'clear', [118, -182], 13, null, [5.5, 2.4, -1.8, 1.2]], moon: ['summer', 20, 'clear', '달맞이 정자', 12, .9, [5.5, 2.4, 1.8, 2]],
  spring: 2, summer: 9, autumn: 8, winter: 11,   // the 쉼 유형 that stands for the season
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const id of JSON.parse(process.argv[2] || 'null') || Object.keys(P)) {
    const c = await b.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1.5, locale: 'ko-KR' }); await c.route(/playgama|googlesynd|cloudflareinsights|api\.wayuwalk/, r => r.abort());
    await c.addInitScript(() => localStorage.setItem('wayu.v2', JSON.stringify({ seen: true, together: false, askedName: true, moved: true, quality: 'high', sound: false })));
    const p = await c.newPage(); p.on('pageerror', e => { if (!/fetch/i.test(e.message)) console.log('ERR', id, e.message.slice(0, 200)); });
    await p.goto(`http://localhost:${process.env.PORT || 5176}/`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__wayu, null, { timeout: 60000 }); await p.waitForTimeout(600);
    const pic = await p.evaluate(async P => {
      const w = __wayu, W = w.walker, T = await import('/src/terrain.ts'); w.setFlow(0); document.getElementById('startBtn').click();
      if (Array.isArray(P)) {
        const [season, hour, weather, on, far, bear, cam] = P; w.setSeason(season); w.setWeather(weather); w.setHour(hour);
        const at = Array.isArray(on) ? { x: on[0], z: on[1] } : on === 'bridge' ? { x: T.rx(T.BRIDGE.z), z: T.BRIDGE.z } : on === 'ferry' ? T.LAKE : on === 'hut' ? T.HUT : on === 'grove' ? T.GROVE : on === 'field' ? T.FIELD : w.pavs.find(q => q.name === on) || w.PLACES.find(q => q.name === on);
        const bt = T.SPOT.boat, a = on === 'ferry' ? Math.atan2(bt.x - 3 - at.x, bt.z - 3 - at.z) : bear ?? Math.atan2(-at.x, 10 - at.z), x0 = on === 'ferry' ? bt.x - 3 : at.x + Math.sin(a) * far, z0 = on === 'ferry' ? bt.z - 3 : at.z + Math.cos(a) * far;
        // the nearest dry ground to there
        let x = x0, z = z0; for (let i = 0; i < 400; i++) { const r = Math.floor(i / 16) * .4, k = i % 16 / 16 * Math.PI * 2; x = x0 + Math.sin(k) * r; z = z0 + Math.cos(k) * r; if (T.walkable(x, z) && W.free(x, z) && w.floorY(x, z) > T.WATER_Y + .25) break; }
        W.stand(); W.s.mode = 'walk'; W.s.pos.set(x, w.floorY(x, z), z); W.s.yaw = a + Math.PI; w.cam.lastTouch = 1e9;
        const draw = w.post.render.bind(w.post); w.post.render = (sc, k) => { const [d, h, s, up] = cam, sn = Math.sin(a), cs = Math.cos(a), cx = x + sn * d + cs * s, cz = z + cs * d - sn * s, y = W.s.pos.y; k.clearViewOffset();
          k.position.set(cx, Math.max(y + h, w.floorY(cx, cz) + 1.4), cz); k.lookAt(x - sn * 6, y + up, z - cs * 6); k.updateMatrixWorld(); draw(sc, k); };
      } else { w.preview(P); if (P === 11) w.setHour(12); }   // (at noon the snow is white)
      { const d = w.post.render; w.post.render = () => {}; await new Promise(r => setTimeout(r, 6000)); w.post.render = d; await new Promise(r => setTimeout(r, 1500)); }   // the camera and the weather settle unseen
      const c = document.createElement('canvas'); c.width = 960; c.height = 600; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      return await new Promise(ok => { const r = w.post.render; w.post.render = (...q) => { r(...q); g.drawImage(w.renderer.domElement, 0, 0, 960, 600); w.post.render = () => {}; ok(c.toDataURL('image/jpeg', .84)); }; });
    }, P[id]);
    const f = path.join(OUT, Array.isArray(P[id]) ? 'places' : 'home', id + '.jpg'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(pic.split(',')[1], 'base64')); await c.close();
  }
  await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
