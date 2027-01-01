// Renders the link-preview pictures (1200x630): the general one (wayu.jpg) and one per 쉼 유형, each with the painting
// that type's own answers make (src/scroll.ts), and public/home/scroll.jpg, two paintings joined, for the title page.
// Usage: start the dev server on port 5176 (npx vite --config wayu/vite.config.ts --port 5176), then
//   node wayu/tools/og-render.cjs      (needs Playwright; '[3,4]' for some of them)
// and then node wayu/tools/previews.mjs and site.mjs to rewrite the pages.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PUB = path.join(__dirname, '../public/'), DATA = path.join(__dirname, 'og-data/');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => { if (!/fetch/.test(e.message)) console.log('PAGEERROR', e.message); });
  await p.goto(`http://localhost:${process.env.PORT || 5176}/about/`); await p.waitForTimeout(800);
  const one = id => p.evaluate(async id => {
    const { TYPES } = await import('/src/types.ts'), { single, joined, answersOf } = await import('/src/scroll.ts'), { sceneLine } = await import('/src/quiz.ts');
    const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), t = TYPES[id];
    const words = ['와유臥遊누워서 노니는 산수나의 쉼 유형너는 어떻게 쉬는 사람이야?답할 때마다 산수화가 그려져요내 옆에 네 그림을 이어 줘·.“”', t ? t.name + t.no + t.but + t.seal + ',…' : ''].join('');
    for (const f of ['110px "Nanum Brush Script"', '700 44px "Gowun Batang"', '40px "Gowun Batang"']) await document.fonts.load(f, words);
    const bg = (x) => { g.fillStyle = '#ebe3d1'; g.fillRect(0, 0, x, H); }, ink = '#1b1820', seal = '#b3262b', F = px => `${px}px "Nanum Brush Script", serif`, B = (px, w = '') => `${w}${px}px "Gowun Batang", serif`;
    const put = (s, x, y, font, col) => { g.font = font; g.fillStyle = col; g.fillText(s, x, y); };
    const stamp = (chars, x, y, s) => { g.fillStyle = seal; g.fillRect(x, y, s * 1.2, s * 1.2 * chars.length + s * .3); g.fillStyle = '#f2ead6'; g.font = B(s, '700 '); g.textAlign = 'center'; [...chars].forEach((ch, i) => g.fillText(ch, x + s * .6, y + s * 1.08 + i * s * 1.2)); g.textAlign = 'left'; };
    const pair = () => joined([1, 1, 1, 3, 1, 1, 3, 0], TYPES[4], { a: [3, 0, 2, 0, 0, 3, 0, 3], t: TYPES[2] });
    if (id === -2) { const j = await pair(), o = document.createElement('canvas'); o.width = 1184; o.height = 800; o.getContext('2d').drawImage(j, 0, 0, 1184, 800); return [o.toDataURL('image/jpeg', .84), null]; }
    if (!t) {
      const j = await pair(), w = 756, h = Math.round(w * j.height / j.width), x = W - w - 34, y = (H - h) / 2; bg(W);
      g.save(); g.shadowColor = 'rgba(60,44,24,.35)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = '#f6efdf'; g.fillRect(x - 10, y - 10, w + 20, h + 20); g.restore(); g.drawImage(j, x, y, w, h);
      put('와유', 54, 232, F(160), ink); stamp('臥遊', 262, 100, 32); put('누워서 노니는 산수', 62, 290, B(29), '#4a4552');
      put('너는 어떻게', 58, 420, F(62), ink); put('쉬는 사람이야?', 58, 480, F(62), ink); put('답할 때마다', 62, 530, B(22), '#4a4552'); put('산수화가 그려져요', 62, 560, B(22), '#4a4552');
      return [c.toDataURL('image/jpeg', .85), null];
    }
    // the painting fills the right side, its whole height; the words are on the paper beside it
    const pw = H * .8, a = await single(answersOf(t), t); bg(W); g.drawImage(a, W - pw, 0, pw, H);
    const gr = g.createLinearGradient(W - pw, 0, W - pw + 46, 0); gr.addColorStop(0, '#ebe3d1'); gr.addColorStop(1, 'rgba(235,227,209,0)'); g.fillStyle = gr; g.fillRect(W - pw, 0, 46, H);
    const L = 152, R = W - pw - L - 14; stamp(t.seal, 54, 60, 50); put('나의 쉼 유형', L + 2, 88, B(28), '#6d6676');
    let fs = 150; const lines = [t.name]; g.font = F(fs);
    while (Math.max(...lines.map(l => g.measureText(l).width)) > R && fs > 64) { fs -= 4; g.font = F(fs); }
    let y = 114; for (const l of lines) { y += fs * .92; put(l, L, y, F(fs), ink); }
    const fit = (s, y, px, w, col) => { let k = px; g.font = B(k, w); while (g.measureText(s).width > R - 6 && k > 20) g.font = B(--k, w); put(s, L + 2, y, B(k, w), col); };
    y = 346; fit(t.no + ',', y, 40, '', '#4a4552');
    // what it really means, in one line or (a long one) two
    g.font = B(46, '700 '); let row = '', rows = []; for (const w of t.but.split(' ')) { const n = row ? row + ' ' + w : w; if (row && g.measureText(n).width > R) { rows.push(row); row = w; } else row = n; } rows.push(row);
    if (rows.length > 1) { const ws = t.but.split(' '); let bd = 1e9; for (let k = 1; k < ws.length; k++) { const p = [ws.slice(0, k).join(' '), ws.slice(k).join(' ')], m = Math.max(...p.map(x => g.measureText(x).width)); if (m < bd) { bd = m; rows = p; } } }
    for (const r of rows) put(r, L + 2, y += 56, B(46, '700 '), seal);
    put('너는?', L, 530, F(84), ink); fit('답할 때마다 산수화가 그려져요. 내 옆에 네 그림을 이어 줘', 576, 25, '', '#4a4552');
    return [c.toDataURL('image/jpeg', .85), { name: t.name, seal: t.seal, no: t.no, but: t.but, scene: sceneLine(t) }];
  }, id);
  for (const id of JSON.parse(process.argv[2] || '[-2,-1,0,1,2,3,4,5,6,7,8,9,10,11]')) {
    const [jpg, info] = await one(id), name = id === -2 ? 'home/scroll' : id < 0 ? 'og/wayu' : 'og/t' + id;
    fs.writeFileSync(PUB + name + '.jpg', Buffer.from(jpg.split(',')[1], 'base64')); if (info) fs.writeFileSync(`${DATA}t${id}.json`, JSON.stringify(info));
  }
  console.log('done'); await b.close();
})();
