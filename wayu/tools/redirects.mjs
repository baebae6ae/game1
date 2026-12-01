// The old home of 와유 on GitHub Pages (…/game1/wayu/) becomes a signpost to wayuwalk.com: every address under it
// forwards to the same place on the new domain, keeping ?m=…&t=…&n=… so old invitation links still work.
// The type pages keep their link previews (pointing at the new domain's pictures).
// Run after the game has been published elsewhere: it replaces dist/wayu with these small pages.
import { rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
const SITE = 'https://wayuwalk.com/';
const dist = new URL('../../dist/wayu/', import.meta.url).pathname;
const src = new URL('../public/', import.meta.url).pathname;
const page = (to, head = '') => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>와유 · wayuwalk.com</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${to}">${head}
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash);</script>
</head><body style="background:#ebe3d1;font-family:serif;padding:2em">와유는 <a href="${to}">${to}</a> 로 옮겼어요.</body></html>
`;
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const homeHead = existsSync(`${src}../index.html`) ? (readFileSync(`${src}../index.html`, 'utf8').match(/<meta property="og:[\s\S]*?twitter:card[^>]*>/) || [''])[0] : '';
writeFileSync(`${dist}index.html`, page(SITE, '\n' + homeHead));
for (let i = 0; i < 12; i++) {
  const p = `${src}t/${i}/index.html`; if (!existsSync(p)) continue;
  const head = (readFileSync(p, 'utf8').match(/<meta property="og:[\s\S]*?twitter:card[^>]*>/) || [''])[0];
  mkdirSync(`${dist}t/${i}`, { recursive: true });
  writeFileSync(`${dist}t/${i}/index.html`, page(SITE, '\n' + head));
}
console.log('dist/wayu is now a signpost to', SITE);
