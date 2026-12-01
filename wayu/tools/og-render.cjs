// Renders the link-preview pictures (1200x630) from the running game: the general one (-1) and one per 산수 유형.
// Usage: start the dev server on port 5176 (npx vite --config wayu/vite.config.ts --port 5176), then
//   node wayu/tools/og-render.cjs '[-1,0,1,2,3,4,5,6,7,8,9,10,11]'   (needs Playwright; slow on a software renderer)
// and then node wayu/tools/previews.mjs to rewrite the preview pages.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '../public/og/'), DATA = path.join(__dirname, 'og-data/');
(async () => {
  const ids = JSON.parse(process.argv[2]);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const id of ids) {
    const ctx = await b.newContext({ viewport: { width: 1200, height: 630 } }), p = await ctx.newPage();
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await ctx.addInitScript(() => localStorage.setItem('wayu.v2', JSON.stringify({ seen: true, season: 'spring', weather: 'clear', hour: 9, flow: 0, line: 1, music: false, sound: false, together: false, quality: 'high' })));
    await p.goto('http://localhost:5176/'); await p.waitForTimeout(5000);
    await p.evaluate(i => window.__wayu.preview(i), id);
    await p.waitForTimeout(id < 0 ? 12000 : 30000);
    const shot = (await p.screenshot({ type: 'png' })).toString('base64');
    const info = await p.evaluate(i => i >= 0 ? { name: window.__wayu.types[i].name, seal: window.__wayu.types[i].seal, line: window.__wayu.types[i].line, scene: window.__wayu.sceneLine(window.__wayu.types[i]) } : null, id);
    const jpg = await p.evaluate(async ([b64, info]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const all = '와유臥遊누워서 노니는 산수너는 어떤 풍경이야?수묵화 속을 함께 거니는 산책나의 산수 유형 알아보고 함께 거닐기' + (info ? info.name + info.line + info.scene + info.seal : '');
      for (const f of ['210px "Nanum Brush Script"', '700 44px "Gowun Batang"', '40px "Gowun Batang"']) await document.fonts.load(f, all);
      await document.fonts.ready;
      const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      g.drawImage(img, 0, 0, W, H);
      // a wash of paper on the left for the words
      const gr = g.createLinearGradient(0, 0, W * .62, 0); gr.addColorStop(0, 'rgba(235,227,209,.95)'); gr.addColorStop(.7, 'rgba(235,227,209,.75)'); gr.addColorStop(1, 'rgba(235,227,209,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const ink = '#1b1820', seal = '#b3262b';
      const stamp = (chars, x, y, s) => { g.fillStyle = seal; g.fillRect(x, y, s * 1.2, s * 1.2 * chars.length + s * .3); g.fillStyle = '#f2ead6'; g.font = `700 ${s}px "Gowun Batang", serif`; g.textAlign = 'center'; [...chars].forEach((ch, i) => g.fillText(ch, x + s * .6, y + s * 1.08 + i * s * 1.2)); g.textAlign = 'left'; };
      if (!info) {
        g.fillStyle = ink; g.font = '210px "Nanum Brush Script", serif'; g.fillText('와유', 70, 300);
        stamp('臥遊', 330, 110, 44);
        g.fillStyle = '#4a4552'; g.font = '40px "Gowun Batang", serif'; g.fillText('누워서 노니는 산수', 80, 380);
        g.fillStyle = ink; g.font = '58px "Nanum Brush Script", serif'; g.fillText('너는 어떤 풍경이야?', 78, 480);
        g.fillStyle = '#6d6676'; g.font = '26px "Gowun Batang", serif'; g.fillText('수묵화 속을 함께 거니는 산책', 82, 540);
      } else {
        stamp(info.seal, 70, 70, 52);
        g.fillStyle = '#6d6676'; g.font = '30px "Gowun Batang", serif'; g.fillText('나의 산수 유형', 160, 105);
        g.fillStyle = ink; let fs = 96; g.font = `${fs}px "Nanum Brush Script", serif`; while (g.measureText(info.name).width > 600 && fs > 60) { fs -= 4; g.font = `${fs}px "Nanum Brush Script", serif`; }
        g.fillText(info.name, 160, 200);
        g.fillStyle = '#4a4552'; g.font = '34px "Gowun Batang", serif'; g.fillText(info.line, 164, 262); g.fillText(info.scene, 164, 312);
        g.fillStyle = seal; g.font = '64px "Nanum Brush Script", serif'; g.fillText('너는 어떤 풍경이야?', 160, 450);
        g.fillStyle = '#6d6676'; g.font = '26px "Gowun Batang", serif'; g.fillText('와유 臥遊 · 나의 산수 유형 알아보고 함께 거닐기', 164, 540);
      }
      return c.toDataURL('image/jpeg', .84);
    }, [shot, info]);
    const name = id < 0 ? 'wayu' : 't' + id;
    fs.writeFileSync(OUT + name + '.jpg', Buffer.from(jpg.split(',')[1], 'base64'));
    if (info) fs.writeFileSync(DATA + name + '.json', JSON.stringify(info));
    console.log('wrote', name, info ? info.name : '');
    await ctx.close();
  }
  await b.close();
})();
