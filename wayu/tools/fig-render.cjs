// Renders the little figures that sit in the painted scrolls (src/scroll.ts): one strip per 쉼 유형, four poses side by
// side (거문고, 차, 먼산바라기, 낮잠), on a clear ground with a brush outline around them. Written to public/fig/<n>.webp.
// Usage: start the dev server on port 5176 (npx vite --config wayu/vite.config.ts --port 5176), then
//   node wayu/tools/fig-render.cjs        (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../public/fig/'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => { if (!/fetch/.test(e.message)) console.log('PAGEERROR', e.message); });
  await p.goto('http://localhost:5176/about/'); await p.waitForTimeout(800);
  const out = await p.evaluate(async () => {
    const w = await import('/src/walker.ts'), THREE = await import('/@id/three');
    const S = 640, F = 300, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(S, S); r.setClearColor(0, 0);
    const cam = new THREE.PerspectiveCamera(20, 1, .1, 50), res = [];
    for (let ty = 0; ty < 12; ty++) {
      const strip = document.createElement('canvas'); strip.width = F * 4; strip.height = F; const g = strip.getContext('2d');
      ['zither', 'tea', 'look', 'nap'].forEach((act, i) => {
        const sc = new THREE.Scene(), f = w.figure({ robe: 0, sash: 0, ty }); sc.add(f.root);
        sc.add(new THREE.HemisphereLight(0xffffff, 0xb0a898, 2.1)); const d = new THREE.DirectionalLight(0xffffff, 1.9); d.position.set(-2, 4, 3); sc.add(d);
        const st = { pos: new THREE.Vector3(), yaw: act === 'nap' ? 1.15 : act === 'zither' ? .3 : .45, mode: 'sit', act, vel: 0, phase: 0, sitK: 1, napK: act === 'nap' ? 1 : 0, eatT: 0, emote: null, emoteT: 0 };
        for (let k = 0; k < 90; k++) w.pose(f, st, 1 / 30, k / 30);
        f.staff.visible = false; cam.position.set(0, 1.35, 5.2); cam.lookAt(0, .5, 0); r.render(sc, cam);
        // the brush outline: the figure's silhouette in ink, pushed out all round, under the figure itself
        const sil = document.createElement('canvas'); sil.width = sil.height = S; const q = sil.getContext('2d'); q.drawImage(r.domElement, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#1b1820'; q.fillRect(0, 0, S, S);
        g.save(); g.beginPath(); g.rect(i * F, 0, F, F); g.clip();
        for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2, R = 3.6 + Math.sin(t * 3 + ty) * 1.1; g.drawImage(sil, i * F + Math.cos(t) * R, Math.sin(t) * R, F, F); }
        g.filter = 'saturate(.8) contrast(1.04)'; g.drawImage(r.domElement, i * F, 0, F, F); g.restore();
      });
      res.push(strip.toDataURL('image/webp', .86));
    }
    return res;
  });
  out.forEach((d, i) => fs.writeFileSync(`${OUT}${i}.webp`, Buffer.from(d.split(',')[1], 'base64')));
  console.log(out.map(d => Math.round(d.length * .75 / 1024) + 'k').join(' '));
  await b.close();
})();
