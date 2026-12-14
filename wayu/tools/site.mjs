// Writes 와유's reading pages, all plain HTML beside the game so people (and search engines and ad reviewers) can read
// them: 소개, 즐기는 법, the twelve 산수 유형 (with how each suits the other eleven), a reading of every 시조 in the
// game, a few essays, the privacy policy, plus sitemap.xml, robots.txt and ads.txt.
// Every page shares one header menu and one footer. Ads (once approved) sit only at the end of a page's own content,
// never on the game's menu screens.
// Run: node wayu/tools/site.mjs   (it reads the types and poems straight from the game's source)
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { TYPE_MORE, PLACE_TEXT, POETS, SIJO_NOTES, STORIES, GUIDE } from './content.mjs';

const SITE = 'https://wayuwalk.com';
const CONTACT = 'contact@wayuwalk.com';
const TODAY = new Date().toISOString().slice(0, 10);
const root = new URL('../public/', import.meta.url).pathname;
const ads = JSON.parse(readFileSync(new URL('../ads.config.json', import.meta.url), 'utf8'));
const AD_CLIENT = /^ca-pub-\d+$/.test(ads.client || '') ? ads.client : '', AD_SLOT = ads.pageSlot || ads.titleSlot || '';

// ---- the game's own data (types, compatibility, poems), bundled for node
const tmp = new URL('./.data.mjs', import.meta.url).pathname;
buildSync({ stdin: { contents: "export * from '../src/types.ts'; export { SIJO } from '../src/poems.ts';", resolveDir: new URL('.', import.meta.url).pathname, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'error' });
const { TYPES, TRACE_KINDS, compat, SEASON_K, WEATHER_K, hourK, SIJO } = await import(tmp + '?' + Date.now());
rmSync(tmp);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ACT_K = { look: '풍경 바라보기', tea: '차 한 잔', zither: '거문고 타기', poem: '시 한 수 읊기', book: '책 읽기', nap: '낮잠' };
const sceneLine = t => `${SEASON_K[t.season]} ${hourK(t.hour)} · ${WEATHER_K[t.weather]} · ${t.place}`;
const stars = n => '●'.repeat(n + 1) + '○'.repeat(4 - n);
const SEASON_PAGES = [['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울'], ['any', '사철']];
const sijoPage = s => s.season || 'any';
const pages = [];   // for the sitemap

// ---- one page
const NAV = [['/', '와유'], ['/types/', '산수 유형'], ['/sijo/', '시조'], ['/story/', '이야기'], ['/guide/', '즐기는 법'], ['/about/', '소개']];
function page(path, title, desc, body, { ad = true, image = '/og/wayu.jpg', crumbs = [] } = {}) {
  const url = SITE + path;
  pages.push(path);
  const nav = NAV.map(([h, l]) => `<a href="${h}"${path.startsWith(h) && h !== '/' ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  const crumb = crumbs.length ? `<p class="crumbs">${crumbs.map(([h, l]) => h ? `<a href="${h}">${esc(l)}</a>` : esc(l)).join(' › ')}</p>` : '';
  const adHead = AD_CLIENT ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}" crossorigin="anonymous"></script>` : '';
  const adUnit = AD_CLIENT && AD_SLOT && ad ? `<aside class="ad"><small>광고</small><ins class="adsbygoogle" style="display:inline-block;width:320px;height:100px" data-ad-client="${AD_CLIENT}" data-ad-slot="${AD_SLOT}"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></aside>` : '';
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="와유 臥遊"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}${image}">
${AD_CLIENT ? `<meta name="google-adsense-account" content="${AD_CLIENT}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nanum+Brush+Script&family=Gowun+Batang:wght@400;700&display=swap">
${adHead}
<style>
:root{--paper:#ebe3d1;--paper2:#f3ecdc;--ink:#1b1820;--ink2:#4a4552;--mute:#6d6676;--line:rgba(27,24,32,.18);--seal:#b3262b}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.85 "Gowun Batang","Noto Serif KR",serif;word-break:keep-all;overflow-wrap:break-word}
a{color:var(--seal)}small,.mute{color:var(--mute)}
header{border-bottom:1px solid var(--line);background:var(--paper2);position:sticky;top:0;z-index:2}
header .in{max-width:760px;margin:0 auto;padding:8px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header .logo{font:400 30px/1 "Nanum Brush Script",serif;color:var(--ink);text-decoration:none;display:flex;align-items:center;gap:6px}
header .logo i{font-style:normal;font:700 11px/1.05 "Gowun Batang",serif;background:var(--seal);color:var(--paper);padding:3px;border-radius:2px}
header nav{display:flex;gap:4px 14px;flex-wrap:wrap;font-size:15px}
header nav a{color:var(--ink2);text-decoration:none;padding:2px 0}
header nav a[aria-current]{color:var(--seal);border-bottom:2px solid var(--seal)}
header nav a:first-child{display:none}
main{max-width:760px;margin:0 auto;padding:22px 18px 40px}
.crumbs{font-size:13px;color:var(--mute);margin:0 0 6px}
h1{font:400 50px/1.1 "Nanum Brush Script",serif;margin:.2em 0 .15em}
h2{font:400 32px/1.2 "Nanum Brush Script",serif;margin:1.5em 0 .3em;border-top:1px solid var(--line);padding-top:.5em}
h3{font-size:18px;margin:1.3em 0 .2em}
.lead{color:var(--ink2);font-size:18px}
.seal{display:inline-block;background:var(--seal);color:var(--paper);font:700 15px/1.05 "Gowun Batang",serif;padding:5px;border-radius:3px;vertical-align:middle}
.go{display:inline-block;font:400 26px/1 "Nanum Brush Script",serif;background:var(--seal);color:var(--paper);text-decoration:none;padding:9px 22px 7px;border-radius:4px 2px 6px 2px;margin:10px 8px 10px 0}
.go2{display:inline-block;font-size:15px;border:1px solid var(--line);background:var(--paper2);color:var(--ink);text-decoration:none;padding:7px 14px;border-radius:3px;margin:10px 0}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin:12px 0;padding:0;list-style:none}
.cards li{border:1px solid var(--line);border-radius:5px;background:rgba(255,255,255,.3);overflow:hidden}
.cards a{display:block;color:var(--ink);text-decoration:none;padding:0 0 10px}
.cards img{width:100%;height:auto;display:block;aspect-ratio:1200/630;object-fit:cover}
.cards b{display:block;font:400 25px/1.15 "Nanum Brush Script",serif;padding:8px 12px 0}
.cards span{display:block;font-size:14px;color:var(--ink2);padding:2px 12px 0;line-height:1.5}
figure.hero{margin:12px 0}figure.hero img{width:100%;height:auto;border-radius:5px;display:block}
table{width:100%;border-collapse:collapse;font-size:15px;margin:10px 0}
th,td{border-top:1px solid var(--line);padding:8px 6px;text-align:left;vertical-align:top;line-height:1.55}
th{font-weight:700;white-space:nowrap}
td .st{color:var(--seal);letter-spacing:.1em;font-size:12px;white-space:nowrap}
.poem{background:var(--paper2);border-left:3px solid var(--seal);padding:12px 16px;margin:10px 0;font-size:18px;line-height:2}
.poem p{margin:0}
dl.words{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:15px;margin:8px 0}
dl.words dt{font-weight:700}dl.words dd{margin:0;color:var(--ink2)}
.note{font-size:15px;color:var(--ink2);background:rgba(255,255,255,.3);border:1px dashed var(--line);border-radius:4px;padding:8px 12px}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:28px;font-size:15px}
.ad{margin:30px 0 0;text-align:center}.ad small{display:block;font-size:11px;letter-spacing:.2em}
footer{border-top:1px solid var(--line);background:var(--paper2);font-size:14px;color:var(--mute)}
footer .in{max-width:760px;margin:0 auto;padding:16px 18px;display:flex;flex-wrap:wrap;gap:6px 16px}
footer a{color:var(--ink2)}
@media (max-width:520px){h1{font-size:42px}body{font-size:16px}th{white-space:normal}}
</style></head><body>
<header><div class="in"><a class="logo" href="/">와유 <i>臥<br>遊</i></a><nav aria-label="사이트 메뉴">${nav}</nav></div></header>
<main>${crumb}
${body}
${adUnit}
</main>
<footer><div class="in"><span>와유 臥遊 · 누워서 노니는 산수</span><a href="/about/">소개</a><a href="/guide/">즐기는 법</a><a href="/privacy/">개인정보처리방침</a><a href="mailto:${CONTACT}">문의 ${CONTACT}</a><a href="#" id="consent">개인정보·쿠키 설정</a></div></footer>
<script>document.getElementById('consent').addEventListener('click', function (e) { e.preventDefault(); window.googlefc = window.googlefc || {}; googlefc.callbackQueue = googlefc.callbackQueue || []; googlefc.callbackQueue.push({ CONSENT_DATA_READY: function () { googlefc.showRevocationMessage(); } }); });</script>
</body></html>
`;
  const dir = root + path.replace(/^\//, '');
  mkdirSync(dir, { recursive: true }); writeFileSync(dir + 'index.html', html);
}
const P = paras => paras.map(t => `<p>${esc(t)}</p>`).join('\n');
const typeCard = t => `<li><a href="/types/${t.id}/"><img src="/og/t${t.id}.jpg" alt="${esc(t.name)}의 풍경" loading="lazy" width="1200" height="630"><b>${esc(t.name)}</b><span>${esc(t.line)}</span><span class="mute">${esc(sceneLine(t))}</span></a></li>`;

// ---- 산수 유형: one page for each, and an index
page('/types/', '나의 산수 유형 12가지 · 와유', '와유의 산수 유형 열두 가지를 소개해요. 좋아하는 계절과 시간, 장소, 남기는 흔적, 다른 유형과의 궁합까지 볼 수 있어요.', `
<h1>나의 산수 유형</h1>
<p class="lead">어느 계절, 어느 시간, 어떤 풍경 속에 있을 때 가장 마음이 편한가요? 와유의 산수 유형은 그 답으로 사람을 열두 가지 풍경에 비유해요.</p>
<p>와유에서 여덟 가지 가벼운 질문에 답하면 열두 유형 가운데 하나가 나와요. 유형마다 좋아하는 계절과 시간, 날씨, 머물고 싶은 장소가 있고, 차림새와 고원에 남기는 흔적도 달라요. 테스트는 정답이 있는 시험이 아니라 지금의 나를 한 폭의 산수화로 그려 보는 놀이예요.</p>
<p>결과를 벗에게 보내면 벗도 자기 유형을 알아볼 수 있어요. 두 유형이 만나면 서로 얼마나 잘 맞는지와 함께, 두 사람의 풍경을 섞은 "둘이 만나는 풍경"이 나와요. 아래에서 열두 유형을 하나씩 읽어 보세요.</p>
<a class="go" href="/">와유에서 내 유형 알아보기</a>
<ul class="cards">${TYPES.map(typeCard).join('')}</ul>
<h2>궁합은 어떻게 정해질까</h2>
<p>두 유형의 궁합은 네 가지를 견주어 정해요. 좋아하는 시간대가 같은지, 물가·높은 곳·꽃길 가운데 끌리는 풍경이 같은지, 한 사람은 고요하고 한 사람은 활기찬지, 좋아하는 계절이 같은지예요. 닮은 점이 많을수록 쉽게 통하고, 고요한 사람과 활기찬 사람은 서로의 균형이 되어 준다고 보았어요. 와유에서는 어떤 두 유형이든 "보통 이상"의 좋은 사이로 나와요. 다름은 부딪힘이 아니라 서로에게 새 풍경을 보여 주는 일이라고 생각하기 때문이에요.</p>
`, { crumbs: [['/', '와유'], [null, '산수 유형']] });

TYPES.forEach((t, i) => {
  const more = TYPE_MORE[i], kind = TRACE_KINDS[i], others = TYPES.filter(o => o.id !== t.id);
  const rows = others.map(o => { const c = compat(t, o); return { o, c }; }).sort((a, b) => b.c.tier - a.c.tier);
  const best = rows.slice(0, 3).map(r => r.o);
  const poems = SIJO.map((s, k) => ({ s, k })).filter(({ s }) => s.season === t.season).slice(0, 2);
  const prev = TYPES[(i + 11) % 12], next = TYPES[(i + 1) % 12];
  page(`/types/${i}/`, `${t.name} · 나의 산수 유형 · 와유`, `${t.line}. ${sceneLine(t)}을 좋아하는 ${t.name}의 성격, 하루, 남기는 흔적, 다른 유형과의 궁합.`, `
<h1>${esc(t.name)} <span class="seal">${[...t.seal].join('<br>')}</span></h1>
<p class="lead">${esc(t.line)}</p>
<figure class="hero"><img src="/og/t${i}.jpg" alt="${esc(t.name)}의 풍경: ${esc(sceneLine(t))}" width="1200" height="630"></figure>
<h2>이런 사람이에요</h2>
<p>${esc(t.desc)}</p>
<p>이 유형을 나타내는 말은 ${t.keys.map(k => `<b>${esc(k)}</b>`).join(', ')}이에요.</p>
<h2>이 유형의 하루</h2>
<p>${esc(more.day)}</p>
<h2>좋아하는 풍경</h2>
<table><tr><th>계절과 시간</th><td>${esc(SEASON_K[t.season])} ${esc(hourK(t.hour))}</td></tr><tr><th>날씨</th><td>${esc(WEATHER_K[t.weather])}</td></tr><tr><th>머무는 곳</th><td>${esc(t.place)}</td></tr><tr><th>즐겨 하는 일</th><td>${esc(ACT_K[t.act])}</td></tr></table>
<p>${esc(PLACE_TEXT[t.place] || '')} 와유에서 이 유형이 나오면 바로 이 풍경 속에서 걸음을 시작해요.</p>
<h2>남기는 흔적: ${esc(kind.name)}</h2>
<p>와유에서는 이름 있는 장소에 앉아 쉬다 일어나면 그 자리에 자기 유형의 흔적이 남아요. ${esc(t.name)}은 <b>${esc(kind.name)}</b>을 남겨요. 링크로 이어진 벗은 고원에서 이 흔적을 발견하고, 누가 언제 무엇을 하다 갔는지 읽은 뒤 답례를 남길 수 있어요.</p>
<h2>벗과 함께라면</h2>
<p>${esc(more.friends)}</p>
<p>특히 잘 맞는 벗은 ${best.map(o => `<a href="/types/${o.id}/">${esc(o.name)}</a>`).join(', ')}이에요.</p>
<h2>다른 유형과의 궁합</h2>
<p>${esc(t.name)}과 다른 열한 유형이 만났을 때의 궁합과, 두 사람의 풍경을 섞은 "둘이 만나는 풍경"이에요.</p>
<table><tr><th>벗의 유형</th><th>궁합</th><th>둘이 만나는 풍경</th></tr>
${rows.map(({ o, c }) => `<tr><td><a href="/types/${o.id}/">${esc(o.name)}</a></td><td><b>${esc(c.title)}</b> <span class="st">${stars(c.tier)}</span><br><small>${esc(c.why)}</small></td><td>${esc(c.meet.name)}</td></tr>`).join('\n')}
</table>
${poems.length ? `<h2>어울리는 시조</h2>
<p>${esc(SEASON_K[t.season])}을 좋아하는 이 유형에게는 이런 옛 시조가 어울려요.</p>
${poems.map(({ s, k }) => `<div class="poem">${s.lines.map(l => `<p>${esc(l.replace(' / ', ' '))}</p>`).join('')}<small>— ${esc(s.by)}${s.title ? ` 「${esc(s.title)}」` : ''}</small></div><p><a href="/sijo/${sijoPage(s)}/#p${k}">풀이 읽기</a></p>`).join('\n')}` : ''}
<a class="go" href="/">와유에서 내 유형 알아보기</a>
<nav class="pn" aria-label="다른 유형"><a href="/types/${prev.id}/">← ${esc(prev.name)}</a><a href="/types/${next.id}/">${esc(next.name)} →</a></nav>
`, { image: `/og/t${i}.jpg`, crumbs: [['/', '와유'], ['/types/', '산수 유형'], [null, t.name]] });
});

// ---- 시조: an index and one page per season
const poemBlock = (s, k, seenPoets) => {
  const n = SIJO_NOTES[k], first = !seenPoets.has(s.by); seenPoets.add(s.by);
  const when = [s.season ? `${SEASON_K[s.season]}에` : '어느 계절에나', s.time === 'night' ? '밤에' : s.time === 'dawn' ? '새벽에' : '', s.water ? '물가에 앉으면' : ''].filter(Boolean).join(' ');
  return `<section id="p${k}">
<h2>${esc(s.by)}${s.title ? ` 「${esc(s.title)}」` : ''}: ${esc(s.lines[0].replace(' / ', ' '))}</h2>
<div class="poem">${s.lines.map(l => `<p>${esc(l.replace(' / ', ' '))}</p>`).join('')}</div>
<h3>쉬운 말로 풀면</h3>
<p>${esc(n.plain)}</p>
<h3>읽어 보기</h3>
<p>${esc(n.about)}</p>
${n.words.length ? `<h3>낱말 풀이</h3><dl class="words">${n.words.map(([w, d]) => `<dt>${esc(w)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>` : ''}
${first && POETS[s.by] ? `<p class="note"><b>${esc(s.by)}</b> · ${esc(POETS[s.by])}</p>` : ''}
<p class="mute"><small>와유에서는 ${esc(when)} "시 한 수"를 고르면 이 시조가 나올 수 있어요.</small></p>
</section>`;
};
page('/sijo/', '와유의 시조 해설 · 옛 시조 24수', '와유에서 정자에 앉아 읽는 옛 시조 24수를 계절별로 모아 원문과 쉬운 풀이, 낱말 풀이, 지은이와 함께 소개해요.', `
<h1>시조 해설</h1>
<p class="lead">와유에서 정자에 앉아 "시 한 수"를 고르면, 계절과 시간에 어울리는 옛 시조가 붓글씨로 한 자씩 써져요. 그 시조들을 모두 모아 풀이했어요.</p>
<h2>시조는 어떤 노래일까</h2>
<p>시조는 고려 말에 모습을 갖추어 조선 시대에 널리 불린 우리 고유의 짧은 노래예요. 보통 세 줄로 되어 있는데, 이를 초장·중장·종장이라고 불러요. 한 줄은 다시 두 마디로 나뉘고, 대개 서너 글자씩 끊어 읽으면 자연스러운 가락이 생겨요. 마지막 줄인 종장의 첫마디는 세 글자로 시작하는 경우가 많아서, 시조를 읽다 보면 "아희야", "두어라", "이 몸이" 같은 말에서 노래가 한 번 꺾이며 마무리돼요.</p>
<p>시조에는 자연을 벗 삼는 마음, 계절의 아름다움, 그리운 사람, 배움의 다짐 같은 이야기가 담겨 있어요. 와유에 나오는 시조는 모두 실제로 전해지는 작품이고, 읽기 쉽게 오늘날의 맞춤법에 가깝게 옮겼어요.</p>
<h2>계절별로 읽기</h2>
<ul class="cards">${SEASON_PAGES.map(([k, name]) => { const list = SIJO.map((s, i) => ({ s, i })).filter(({ s }) => sijoPage(s) === k); return `<li><a href="/sijo/${k}/"><b>${name}의 시조</b><span>${list.length}수 · ${[...new Set(list.map(({ s }) => s.by))].join(', ')}</span></a></li>`; }).join('')}</ul>
<h2>시조를 지은 사람들</h2>
<dl class="words">${Object.entries(POETS).map(([n, d]) => `<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
`, { crumbs: [['/', '와유'], [null, '시조']] });
SEASON_PAGES.forEach(([k, name], si) => {
  const list = SIJO.map((s, i) => ({ s, i })).filter(({ s }) => sijoPage(s) === k), seen = new Set();
  const intro = { spring: '봄의 시조에는 꽃과 달, 새벽 종달새, 무릉도원 같은 들뜬 마음이 담겨 있어요.', summer: '여름의 시조는 초당의 한가로움과 대나무, 맑은 물처럼 서늘한 것들을 노래해요.', autumn: '가을의 시조에는 빈 배와 달빛, 변하지 않는 바위처럼 차분하고 넉넉한 마음이 담겨 있어요.', winter: '겨울의 시조는 눈 덮인 산촌, 눈 속에 핀 매화, 푸른 소나무처럼 고요하고 굳센 것들을 노래해요.', any: '계절을 가리지 않고 어느 때나 어울리는 시조들이에요. 자연을 벗 삼아 욕심 없이 살고 싶은 마음이 담겨 있어요.' }[k];
  const prev = SEASON_PAGES[(si + 4) % 5], next = SEASON_PAGES[(si + 1) % 5];
  page(`/sijo/${k}/`, `${name}의 시조 ${list.length}수 · 와유 시조 해설`, `${name}에 어울리는 옛 시조 ${list.length}수의 원문과 쉬운 풀이, 낱말 풀이: ${[...new Set(list.map(({ s }) => s.by))].join(', ')}.`, `
<h1>${name}의 시조</h1>
<p class="lead">${esc(intro)}</p>
${list.map(({ s, i }) => poemBlock(s, i, seen)).join('\n')}
<nav class="pn" aria-label="다른 계절"><a href="/sijo/${prev[0]}/">← ${prev[1]}의 시조</a><a href="/sijo/${next[0]}/">${next[1]}의 시조 →</a></nav>
`, { crumbs: [['/', '와유'], ['/sijo/', '시조'], [null, `${name}의 시조`]] });
});

// ---- 이야기
page('/story/', '와유 이야기 · 산수화와 선비의 쉼', '와유(臥遊)라는 말의 유래, 산수화를 보는 법, 정자에서 노는 법, 계절 먹거리, 와유를 만든 이야기.', `
<h1>이야기</h1>
<p class="lead">와유를 더 깊이 즐기도록, 산수화와 옛사람들의 쉼에 대한 이야기를 모았어요.</p>
<ul class="cards">${STORIES.map(s => `<li><a href="/story/${s.slug}/"><b>${esc(s.title)}</b><span>${esc(s.lead)}</span></a></li>`).join('')}</ul>
`, { crumbs: [['/', '와유'], [null, '이야기']] });
STORIES.forEach((s, i) => {
  const prev = STORIES[(i + STORIES.length - 1) % STORIES.length], next = STORIES[(i + 1) % STORIES.length];
  page(`/story/${s.slug}/`, `${s.title} · 와유 이야기`, s.lead, `
<h1>${esc(s.title)}</h1>
<p class="lead">${esc(s.lead)}</p>
${s.body.map(([h, t]) => `<h2>${esc(h)}</h2>\n<p>${esc(t)}</p>`).join('\n')}
<a class="go" href="/">그림 속으로 들어가기</a>
<nav class="pn" aria-label="다른 이야기"><a href="/story/${prev.slug}/">← ${esc(prev.title)}</a><a href="/story/${next.slug}/">${esc(next.title)} →</a></nav>
`, { crumbs: [['/', '와유'], ['/story/', '이야기'], [null, s.title]] });
});

// ---- 즐기는 법
page('/guide/', '와유 즐기는 법 · 조작과 놀거리', '와유에서 걷고 둘러보는 법, 정자에 앉아 노는 법, 때와 날씨 바꾸기, 먹거리와 배, 그림 남기기, 산수 유형, 함께 거닐기와 흔적.', `
<h1>즐기는 법</h1>
<p class="lead">와유에는 해야 할 일이 없어요. 그래도 알아 두면 더 즐거운 것들을 정리했어요.</p>
${GUIDE.map(([h, t]) => `<h2>${esc(h)}</h2>\n<p>${esc(t)}</p>`).join('\n')}
<a class="go" href="/">그림 속으로 들어가기</a>
`, { crumbs: [['/', '와유'], [null, '즐기는 법']] });

// ---- 소개
page('/about/', '와유 소개 · 누워서 노니는 산수', '와유는 수묵 산수화 속 구름 위 고원을 천천히 거니는 웹 산책이에요. 만든 뜻, 거닐 곳, 산수 유형, 함께 거닐기, 문의처.', `
<h1>와유 <span class="seal">臥<br>遊</span></h1>
<p class="lead">누워서 노니는 산수</p>
<p>옛사람들은 산수화를 방에 걸어 두고 누워서 그 그림 속을 거닐었어요. 이를 와유(臥遊)라고 해요. 와유는 그 마음을 빌려 와, 수묵화로 그린 구름 위 고원을 천천히 거니는 웹 산책으로 만들었어요. 설치나 회원 가입 없이 휴대폰과 컴퓨터의 브라우저에서 바로 열 수 있어요.</p>
<p>점수도 목표도 없어요. 걷다가 마음에 드는 정자에 앉아 차를 마시고, 옛 시조 한 수를 읽고, 길가에서 계절 먹거리를 주워 먹고, 다시 걸으면 돼요. 껐다가 다시 열어도 마지막에 있던 자리에서 이어서 걸을 수 있어요.</p>
<a class="go" href="/">그림 속으로</a>
<h2>거닐 곳</h2>
<p>사방이 트인 고원 가장자리 벼랑에 서면 발아래로 구름바다가 깔리고, 구름 위로 먼 봉우리들이 겹겹이 솟아 있어요. 바위 언덕에서 떨어지는 폭포, 개울과 나무다리, 징검다리, 연꽃 피는 호수와 나룻배, 대숲과 천년송, 호숫가 초당, 그리고 언덕과 벼랑 끝에 놓인 일곱 채의 정자가 있어요.</p>
<p>계절마다 풍경이 바뀌어요. 봄에는 진달래와 유채, 벚꽃길이 피고, 여름에는 수국과 메밀꽃, 연꽃과 반딧불이, 가을에는 코스모스와 억새, 단풍이, 겨울에는 눈 덮인 소나무 사이로 붉은 매화가 피어요. 새벽 안개, 한낮, 노을, 달밤, 비와 눈까지 시간과 날씨도 직접 고를 수 있어요.</p>
<h2>나의 산수 유형</h2>
<p>여덟 가지 질문에 답하면 열두 유형 가운데 나의 산수 유형이 나와요. 결과를 벗에게 보내면 둘의 궁합과 "둘이 만나는 풍경"을 볼 수 있어요. <a href="/types/">열두 유형 모두 보기</a></p>
<ul class="cards">${TYPES.slice(0, 4).map(typeCard).join('')}</ul>
<h2>함께 거닐기</h2>
<p>같은 고원에 들어온 다른 사람들이 작은 선비의 모습으로 보여요. 자유로운 채팅 대신 읍하기, 손 흔들기, 고개 숙이기와 정해진 몇 마디("좋은 날이오", "쉬어 가시오")로 인사를 나눠요. 벗이 고원에 오면 알림이 뜨고, 정자에 앉았다 간 자리에는 유형마다 다른 흔적이 남아 벗이 나중에 찾아볼 수 있어요.</p>
<h2>더 읽을거리</h2>
<p><a href="/guide/">즐기는 법</a> · <a href="/sijo/">시조 해설</a> · <a href="/story/wayu/">와유라는 말의 유래</a> · <a href="/story/notes/">와유를 만들며</a></p>
<h2>문의</h2>
<p>불편한 점, 바라는 점, 잘못된 내용이 있다면 <a href="mailto:${CONTACT}">${CONTACT}</a>로 알려 주세요. 와유의 모든 풍경과 소리는 브라우저 안에서 직접 그리고 만들어 내요.</p>
`, { crumbs: [['/', '와유'], [null, '소개']] });

// ---- 개인정보처리방침 (no ads here)
page('/privacy/', '와유 개인정보처리방침', '와유(wayuwalk.com)의 개인정보처리방침: 저장되는 정보, 함께 거닐기에서 주고받는 정보, 쿠키와 웹 비콘, 광고, 외부 서비스, 문의처.', `
<h1>개인정보처리방침</h1>
<p class="lead">와유(wayuwalk.com, 이하 "와유")는 이용자의 개인정보를 소중히 여깁니다. 와유는 회원 가입이나 로그인 없이 이용할 수 있으며, 이름·연락처·생년월일 같은 개인정보를 직접 수집하지 않습니다.</p>
<h2>1. 이용자의 기기에만 저장되는 정보</h2>
<p>다음 정보는 다음 방문 때 이어서 즐길 수 있도록 이용자의 브라우저 저장소(localStorage)에만 저장되며, 와유의 서버로 보내지지 않습니다: 마지막으로 있던 위치, 계절·시간·날씨·소리 등의 설정, 나의 산수 유형 결과, 무작위로 정해진 옷 색과 이름(정해진 단어 조합), 벗 초대용 짧은 코드, 직접 적은 "벗에게 불릴 이름", 알고 지내는 벗과 다녀간 벗의 목록. 브라우저의 사이트 데이터를 지우면 모두 삭제됩니다.</p>
<p>"벗에게 불릴 이름"을 적으면 그 이름은 이용자가 직접 보내는 초대 링크에 담겨 링크를 받은 벗의 화면에만 보이며, 와유의 서버로는 보내지지 않습니다.</p>
<h2>2. 함께 거닐기에서 주고받는 정보</h2>
<p>"함께 걷기"를 켜 두면, 같은 고원에 있는 다른 이용자에게 보여 주기 위해 다음 정보가 와유의 중계 서버(api.wayuwalk.com, Cloudflare에서 운영)를 거쳐 전달됩니다: 고원 안의 위치와 방향, 앉음·걷기 등의 자세, 고른 인사 몸짓과 정해진 문구의 번호, 옷 색, 이름 단어의 번호, 산수 유형 번호. 자유롭게 입력한 글은 주고받지 않습니다.</p>
<p>벗에게 받은 초대 링크를 열어 두면, 다른 곳을 걷는 동안에도 그 벗의 고원에 지금 누가 있는지(이름 단어의 번호와 유형 번호)를 중계 서버를 통해 전해 듣습니다. 벗이 고원에 오면 알려 드리기 위해서입니다.</p>
<p>중계 서버는 과도한 접속을 막기 위해 접속한 인터넷 주소(IP)를 접속해 있는 동안에만 메모리에서 확인하며, 접속이 끝나면 사라집니다. 서버에 보관되는 것은 다음 두 가지입니다. 첫째, 초대 링크로 벗의 고원에 다녀간 사람의 이름 단어 번호·유형 번호·다녀간 시각을 링크를 보낸 벗에게 "다녀간 벗"으로 보여 주기 위해 고원마다 최대 40개까지 보관하며, 45일이 지나면 지워집니다. 둘째, 벗의 고원에서 앉았다 일어나면 남는 "흔적"(이름 단어 번호·유형 번호·장소 번호·하던 일·고른 쪽지 문구의 번호·계절과 시각·답례 대상)을 그 고원의 링크를 가진 벗들에게 보여 주기 위해 고원마다 최대 60개(한 사람당 4개)까지 보관하며, 30일이 지나면 지워집니다. 이 기록에는 이름, 직접 적은 글, IP 주소가 들어가지 않습니다. 설정에서 "홀로 걷기"를 고르면 이 정보를 주고받지 않습니다.</p>
<h2>3. 쿠키, 웹 비콘과 광고</h2>
<p>와유는 운영 비용을 위해 Google 애드센스 광고를 게재합니다. Google을 비롯한 제3자 광고 업체는 광고를 게재하는 과정에서 이용자의 브라우저에 쿠키를 저장하거나 읽을 수 있고, 웹 비콘이나 IP 주소 등을 사용해 정보를 수집할 수 있습니다. 이 정보는 광고를 보여 주고, 광고 성과를 측정하고, 부정한 클릭을 막는 데 쓰입니다.</p>
<p>Google은 광고 쿠키를 사용하여 이용자가 와유나 다른 웹사이트를 방문한 기록을 바탕으로 맞춤 광고를 게재할 수 있습니다. 이용자는 <a href="https://adssettings.google.com/" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있고, <a href="https://www.aboutads.info/choices/" rel="noopener">www.aboutads.info</a>에서 제3자 업체의 맞춤 광고용 쿠키 사용을 거부할 수 있습니다. Google이 파트너 사이트에서 데이터를 사용하는 방식은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" rel="noopener">Google 파트너 사이트의 데이터 사용 방식</a>에서 확인할 수 있습니다. 브라우저 설정에서 쿠키 저장을 거부할 수도 있습니다.</p>
<p>법이 정하는 지역(유럽 경제 지역, 영국, 스위스 등)의 이용자에게는 맞춤 광고와 쿠키 사용에 앞서 Google의 동의 관리 도구를 통해 동의를 구합니다. 한 번 고른 동의는 각 페이지 아래의 "개인정보·쿠키 설정"에서 언제든 바꾸거나 거둘 수 있습니다.</p>
<h2>4. 이용하는 외부 서비스</h2>
<p>와유는 다음 외부 서비스를 이용하며, 이 과정에서 이용자의 IP 주소와 브라우저 정보가 해당 서비스에 전달될 수 있습니다: Cloudflare(웹사이트와 중계 서버 운영), Google Fonts(글꼴 제공), Google 애드센스(광고). 각 서비스의 처리 방식은 해당 회사의 개인정보처리방침을 따릅니다.</p>
<p>또한 방문자 수와 같은 전체 통계를 보기 위해 Cloudflare Web Analytics를 사용합니다. 이 통계는 페이지에 들어 있는 작은 스크립트(웹 비콘)로 페이지 주소·유입 경로·기기 종류 같은 정보를 모으지만, 쿠키나 브라우저 저장소를 쓰지 않고 개별 이용자를 식별하거나 추적하지 않으며 익명의 합계로만 보여 줍니다.</p>
<h2>5. 아동의 개인정보</h2>
<p>와유는 특정 연령을 대상으로 하지 않는 일반 이용자용 서비스이며, 아동을 포함한 어떤 이용자의 개인정보도 직접 수집하지 않습니다.</p>
<h2>6. 문의</h2>
<p>개인정보와 관련한 문의는 <a href="mailto:${CONTACT}">${CONTACT}</a>으로 보내 주세요.</p>
<h2>7. 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 알립니다.</p>
<p class="mute">시행일: ${TODAY.replace(/^(\d+)-(\d+)-(\d+)$/, (_, y, m, d) => `${y}년 ${+m}월 ${+d}일`)}</p>
`, { ad: false, crumbs: [['/', '와유'], [null, '개인정보처리방침']] });

// ---- sitemap, robots, ads.txt
const urls = ['/', ...pages].map(p => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n');
writeFileSync(root + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync(root + 'robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
if (AD_CLIENT) writeFileSync(root + 'ads.txt', `google.com, ${AD_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log(`wrote ${pages.length} pages, sitemap.xml, robots.txt${AD_CLIENT ? ', ads.txt' : ''}`);
