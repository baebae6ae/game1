// Writes the link-preview pages: public/t/<n>/index.html for each 산수 유형. A chat app reads the page's og: tags
// (title, description, picture) without running it; a person opening a friend's invitation (?m=…&t=…&n=…) is forwarded
// straight to the game with it. Opened without an invitation, the page simply links to the type in the reading pages. The pictures in public/og/ are rendered from the game itself.
// SITE must be the address the game is served at (change it when moving to your own domain).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const SITE = 'https://wayuwalk.com/';
const root = new URL('../public/', import.meta.url).pathname;
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
for (let i = 0; i < 12; i++) {
  const f = new URL(`./og-data/t${i}.json`, import.meta.url).pathname; if (!existsSync(f)) { console.warn('missing', f); continue; }
  const t = JSON.parse(readFileSync(f, 'utf8'));
  const title = `나는 「${t.name}」래. 너는 어떤 풍경이야?`, desc = `${t.line} · ${t.scene}. 와유에서 나의 산수 유형을 알아보고 함께 거닐어요.`;
  mkdirSync(`${root}t/${i}`, { recursive: true });
  writeFileSync(`${root}t/${i}/index.html`, `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<title>${esc(title)} · 와유</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="와유 臥遊">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}og/t${i}.jpg?v=2">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="${SITE}t/${i}/">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
<link rel="canonical" href="${SITE}types/">
<script>if (/[?&]m=/.test(location.search)) location.replace('../../' + location.search);</script>
</head><body style="background:#ebe3d1;font:17px/1.8 serif;max-width:640px;margin:40px auto;padding:0 18px">
<h1>${esc(t.name)}</h1><p>${esc(t.line)} · ${esc(t.scene)}</p>
<p><a href="../../types/#t${i}">이 유형 자세히 읽기</a> · <a href="../../">와유에서 내 유형 알아보기</a></p>
</body></html>
`);
}
console.log('wrote', 12, 'preview pages for', SITE);
