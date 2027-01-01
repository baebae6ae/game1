// Renders the little figures that sit in the painted scrolls (src/scroll.ts): one strip per 쉼 유형, four poses side by
// side (거문고, 차, 먼산바라기, 낮잠), on a clear ground, painted the same way as on the highland (src/sumi.ts). Written to public/fig/<n>.webp.
// Usage: start the dev server on port 5176 (npx vite --config wayu/vite.config.ts --port 5176), then
//   node wayu/tools/fig-render.cjs        (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../public/fig/'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => { if (!/fetch/.test(e.message)) console.log('PAGEERROR', e.message); });
  await p.goto(`http://localhost:${process.env.PORT || 5176}/about/`); await p.waitForTimeout(800);
  const out = await p.evaluate(async () => {
    const w = await import('/src/walker.ts'), { drawFigures } = await import('/src/sumi.ts'), THREE = await import('/@id/three');
    const S = 720, F = 300, r = new THREE.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true }); r.setSize(S, S); r.setClearColor(0, 0);
    const far = new THREE.DataTexture(new Float32Array([1]), 1, 1, THREE.RedFormat, THREE.FloatType); far.needsUpdate = true;   // nothing stands in front of anyone
    const cam = new THREE.PerspectiveCamera(20, 1, .1, 50), res = []; cam.position.set(0, .95, 5); cam.lookAt(0, .58, 0); cam.updateMatrixWorld();
    const draw = () => drawFigures(r, cam, far, S, S, { night: 0, line: 1, fade: 0, fog: null, samples: 4 });
    for (let ty = 0; ty < 12; ty++) {
      const strip = document.createElement('canvas'); strip.width = F * 4; strip.height = F; const g = strip.getContext('2d');
      for (const [i, act] of ['zither', 'tea', 'look', 'nap'].entries()) {
        const sc = new THREE.Scene(), f = w.figure({ robe: 0, sash: 0, ty }, true); sc.add(f.root); f.air.clear();
        const st = { pos: new THREE.Vector3(), yaw: act === 'nap' ? 1.15 : act === 'zither' ? .3 : .45, mode: 'sit', act, vel: 0, phase: 0, sitK: 1, napK: act === 'nap' ? 1 : 0, eatT: 0, emote: null, emoteT: 0 };
        for (let k = 0; k < 90; k++) w.pose(f, st, 1 / 30, 2.2 + k / 30);
        r.setRenderTarget(null); r.clear(); draw(); if (!ty && !i) { await new Promise(q => setTimeout(q, 700)); r.clear(); draw(); }   // (the first time, its face is still being fetched)
        else { await new Promise(q => setTimeout(q, 60)); r.clear(); f.dirty = true; draw(); }
        g.drawImage(r.domElement, i * F, 0, F, F); sc.remove(f.root);
      }
      res.push(strip.toDataURL('image/webp', .88));
    }
    return res;
  });
  out.forEach((d, i) => fs.writeFileSync(`${OUT}${i}.webp`, Buffer.from(d.split(',')[1], 'base64')));
  console.log(out.map(d => Math.round(d.length * .75 / 1024) + 'k').join(' '));
  await b.close();
})();
