// Writes 와유's reading pages, all plain HTML beside the game so people (and search engines and ad reviewers) can read
// them: 소개, 즐기는 법, 고원 안내 (a map and every named place), the twelve 쉼 유형, a reading of every 시조 in the
// game, a few essays, the privacy policy, plus sitemap.xml, robots.txt and ads.txt.
// Every page shares one header menu and one footer. Ads (once approved) sit only at the end of a page's own content,
// never on the game's menu screens.
// Run: node wayu/tools/site.mjs   (it reads the types and poems straight from the game's source)
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { TYPE_MORE, POETS, SIJO_NOTES, STORIES, GUIDE } from './content.mjs';
import { PLACES } from './places.mjs';
import { ESSAYS, LOOKALIKE } from './essays.mjs';

const SITE = 'https://wayuwalk.com';
const CONTACT = 'contact@wayuwalk.com';
const TODAY = new Date().toISOString().slice(0, 10);
const root = new URL('../public/', import.meta.url).pathname;
const ads = JSON.parse(readFileSync(new URL('../ads.config.json', import.meta.url), 'utf8'));
const AD_CLIENT = /^ca-pub-\d+$/.test(ads.client || '') ? ads.client : '', AD_SLOT = ads.pageSlot || ads.titleSlot || '';
const CLID = /^[\w-]{8,80}$/.test(ads.playgama.clid) ? ads.playgama.clid : '';
// Playgama banners on a page: each asks for its ad when it is about to come on screen, and goes away when there is none
const pgBox = n => `<aside class="ad pg" data-n="${n}"><small>광고</small><div id="ad${n}"></div></aside>`;
const PG_SCRIPT = `<script>(function(){var P=0,w=window;function sdk(){return P||(P=new Promise(function(ok,no){(w.pgAdsCallbacks=w.pgAdsCallbacks||[]).push(function(){w.pgAds.init({gameId:'wayu-pages'}).then(ok,no)});var s=document.createElement('script');s.async=true;s.onerror=no;s.src='https://playgama.com/ads/v0.3.js?clid=${CLID}';document.head.appendChild(s)}))}
function at(){var t=location.hash&&document.getElementById(location.hash.slice(1)),m=document.querySelector('.pg:not([data-n="2"]):not([data-on])'),x=t&&t.nextElementSibling;if(m&&t&&t.tagName==='SECTION'&&!(x&&x.className==='ad pg'))t.after(m)}at();addEventListener('hashchange',at);
document.querySelectorAll('.pg').forEach(function(b){function x(){b.hidden=true}new IntersectionObserver(function(e,o){if(!e.some(function(i){return i.isIntersecting}))return;o.disconnect();b.dataset.on=1;sdk().then(function(){return w.pgAds.requestPageAd({el:'ad'+b.dataset.n,type:'banner_'+b.dataset.n,sizes:[[300,250],[320,100],[320,50]]})}).then(function(a){if(a.state==='empty')x();else a.addEventListener('empty',x)}).catch(x)},{rootMargin:'200px'}).observe(b)})})()</script>`;
/** banners between the parts of a page, spread evenly over its text: one, and up to three on the longest pages */
function midAd(body) {
  const cuts = [...body.matchAll(body.includes('<section') ? /<section/g : /<h2/g)].map(m => m.index).slice(1);
  const len = s => s.replace(/<[^>]*>/g, '').length, all = len(body);
  const n = all < 1200 ? 0 : all < 2600 ? 1 : all < 4200 ? 2 : 3, at = new Set();
  for (let k = 1; k <= n; k++) {
    const best = cuts.map(i => [Math.abs(len(body.slice(0, i)) / all - k / (n + 1)), i]).sort((a, b) => a[0] - b[0])[0];
    if (best && best[0] < .5 / (n + 1)) at.add(best[1]);
  }
  // last first, so the earlier places stay where they were found; the end of the page has number 2
  [...at].sort((a, b) => a - b).map((i, k) => [i, [1, 3, 4][k]]).reverse().forEach(([i, k]) => { body = body.slice(0, i) + pgBox(k) + '\n' + body.slice(i); });
  return body;
}

// ---- the game's own data (types, compatibility, poems), bundled for node
const tmp = new URL('./.data.mjs', import.meta.url).pathname;
buildSync({ stdin: { contents: "export * from '../src/types.ts'; export { SIJO } from '../src/poems.ts'; export { PAVS, PATHS, SPOT, BRIDGE, GROVE, HUT, FIELD, LAKE, KNOLL, HILL, FLOWER, SILVER, TEA, MOON, TOWERS, MIRROR, rx, edgeR } from '../src/terrain.ts';", resolveDir: new URL('.', import.meta.url).pathname, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'error' });
const { TYPES, SLUGS, TRACE_KINDS, compat, bestWith, farFrom, SEASON_K, WEATHER_K, hourK, SIJO, PAVS, PATHS, SPOT, BRIDGE, GROVE, HUT, FIELD, LAKE, KNOLL, HILL, FLOWER, SILVER, TEA, MOON, TOWERS, MIRROR, rx, edgeR } = await import(tmp + '?' + Date.now());
rmSync(tmp);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ACT_K = { look: '풍경 바라보기', tea: '차 한 잔', zither: '거문고 타기', poem: '시 한 수 읊기', book: '책 읽기', nap: '낮잠' };
const sceneLine = t => `${SEASON_K[t.season]} ${hourK(t.hour)} · ${WEATHER_K[t.weather]} · ${t.place}`;
const SEASON_PAGES = [['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울'], ['any', '사철']];
const sijoPage = s => s.season || 'any';
const pages = [];   // for the sitemap

// ---- what to read next, at the foot of a page: [title, a line, picture]
const READ = {
  '/places/': ['고원 안내', '안내도와 이름 붙은 열여덟 곳', '/places/bridge.jpg'], '/types/': ['나는 어떻게 쉬는 사람일까', '열두 쉼 유형과 벗과의 궁합', '/home/t3.jpg'], '/types/pairs/': ['쉼 유형 궁합', '둘이 쉬면 생기는 일흔여덟 장면', '/home/scroll.jpg'], '/guide/': ['즐기는 법', '걷고, 앉고, 벗을 부르는 법', '/places/ferry.jpg'],
  '/sijo/spring/': ['봄의 시조', '꽃과 달, 새벽 종달새', '/home/spring.jpg'], '/sijo/summer/': ['여름의 시조', '초당의 한가로움과 맑은 물', '/home/summer.jpg'], '/sijo/autumn/': ['가을의 시조', '빈 배와 달빛', '/home/autumn.jpg'], '/sijo/winter/': ['겨울의 시조', '눈 속의 소나무', '/home/winter.jpg'], '/sijo/any/': ['사철의 시조', '어느 계절에나 어울리는 노래', '/places/pine.jpg'],
  '/story/wayu/': ['누워서 노니는 산수', '와유라는 이름의 유래', '/places/north.jpg'], '/story/sansuhwa/': ['산수화를 보는 법', '천천히 걸어 들어가는 그림', '/places/falls.jpg'], '/story/jeongja/': ['정자에 앉아 노는 법', '시와 차, 거문고', '/places/lakeside.jpg'], '/story/meokgeori/': ['길에서 만나는 먹거리', '화전부터 군밤까지', '/places/field.jpg'], '/story/notes/': ['와유를 만들며', '목표도 점수도 없는 까닭', '/places/hut.jpg'],
};
const NEXT = {
  '/places/': ['/types/', '/story/jeongja/', '/sijo/any/'], '/types/': ['/types/pairs/', '/places/', '/story/wayu/'], '/types/pairs/': ['/types/', '/story/jeongja/', '/places/'], '/guide/': ['/places/', '/types/', '/story/meokgeori/'], '/about/': ['/places/', '/story/wayu/', '/sijo/winter/'],
  '/sijo/': ['/places/', '/story/jeongja/', '/types/'], '/sijo/spring/': ['/sijo/summer/', '/story/meokgeori/', '/places/'], '/sijo/summer/': ['/sijo/autumn/', '/story/jeongja/', '/places/'], '/sijo/autumn/': ['/sijo/winter/', '/story/sansuhwa/', '/types/'], '/sijo/winter/': ['/sijo/any/', '/story/wayu/', '/places/'], '/sijo/any/': ['/sijo/spring/', '/story/jeongja/', '/types/'],
  '/story/': ['/places/', '/types/', '/sijo/spring/'], '/story/wayu/': ['/story/sansuhwa/', '/places/', '/types/'], '/story/sansuhwa/': ['/story/jeongja/', '/places/', '/sijo/any/'], '/story/jeongja/': ['/sijo/summer/', '/story/meokgeori/', '/places/'], '/story/meokgeori/': ['/places/', '/guide/', '/sijo/autumn/'], '/story/notes/': ['/story/wayu/', '/places/', '/types/'],
};
const readOn = path => NEXT[path] ? `<nav class="on" aria-label="이어서 읽기"><h2>이어서 읽기</h2><ul class="cards">${NEXT[path].map(p => { const [t, l, img] = READ[p]; return `<li><a href="${p}"><img src="${img}" alt="" loading="lazy" width="960" height="600"><b>${t}</b><span>${l}</span></a></li>`; }).join('')}</ul></nav>` : '';

// ---- one page
const NAV = [['/', '첫 화면'], ['/places/', '고원 안내'], ['/types/', '쉼 유형'], ['/sijo/', '시조'], ['/story/', '이야기'], ['/guide/', '즐기는 법'], ['/about/', '소개']];
function page(path, title, desc, body, { ad = true, image = '/og/wayu.jpg', crumbs = [] } = {}) {
  const url = SITE + path;
  pages.push(path);
  const nav = NAV.map(([h, l]) => `<a href="${h}"${path.startsWith(h) && h !== '/' ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  const crumb = crumbs.length ? `<p class="crumbs">${crumbs.map(([h, l]) => h ? `<a href="${h}">${esc(l)}</a>` : esc(l)).join(' › ')}</p>` : '';
  const adHead = AD_CLIENT ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}" crossorigin="anonymous"></script>` : '';
  const adUnit = CLID && ad ? pgBox(2) + PG_SCRIPT : AD_CLIENT && AD_SLOT && ad ? `<aside class="ad"><small>광고</small><ins class="adsbygoogle" style="display:inline-block;width:320px;height:100px" data-ad-client="${AD_CLIENT}" data-ad-slot="${AD_SLOT}"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></aside>` : '';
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
.two{grid-template-columns:repeat(auto-fill,minmax(155px,1fr))}.cards li{border:1px solid var(--line);border-radius:5px;background:rgba(255,255,255,.3);overflow:hidden}
.cards a{display:block;color:var(--ink);text-decoration:none;padding:0 0 10px}
.cards img{width:100%;height:auto;display:block;aspect-ratio:8/5;object-fit:cover}
.cards b{display:block;font:400 25px/1.15 "Nanum Brush Script",serif;padding:8px 12px 0}
.cards span{display:block;font-size:14px;color:var(--ink2);padding:2px 12px 0;line-height:1.5}
section{scroll-margin-top:70px}@media (max-width:600px){section{scroll-margin-top:145px}}figcaption{font-size:14px;color:var(--mute);margin-top:4px}.map{display:block;width:100%;height:auto;background:#dcdcd4;border-radius:5px}.map text{font:700 11px 'Gowun Batang',serif;fill:#1b1820;paint-order:stroke;stroke:#f3ecdc;stroke-width:3px}.map .s{font-weight:400;font-size:10px}.toc{columns:2;padding-left:18px;font-size:15px}figure.hero{margin:12px 0}figure.hero img{width:100%;height:auto;border-radius:5px;display:block}
table{width:100%;border-collapse:collapse;font-size:15px;margin:10px 0}
th,td{border-top:1px solid var(--line);padding:8px 6px;text-align:left;vertical-align:top;line-height:1.55}
th{font-weight:700;white-space:nowrap}
td .st{color:var(--seal);letter-spacing:.1em;font-size:12px;white-space:nowrap}
.poem{background:var(--paper2);border-left:3px solid var(--seal);padding:12px 16px;margin:10px 0;font-size:18px;line-height:2}
.poem p{margin:0}
dl.words{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:15px;margin:8px 0}
dl.words dt{font-weight:700}dl.words dd{margin:0;color:var(--ink2)}
.note{font-size:15px;color:var(--ink2);background:rgba(255,255,255,.3);border:1px dashed var(--line);border-radius:4px;padding:8px 12px}
.pairs{list-style:none;padding:0;margin:12px 0}.pairs li{border-top:1px solid var(--line);padding:10px 0}.pairs li[hidden],section[hidden]{display:none}.pairs b{display:block;font:400 25px/1.2 "Nanum Brush Script",serif}.pairs p{margin:2px 0 0}.pick{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0}.pick button{font:15px/1.4 "Gowun Batang",serif;color:var(--ink);background:var(--paper2);border:1px solid var(--line);border-radius:3px;padding:7px 11px;cursor:pointer}.pick button[aria-pressed=true]{background:var(--seal);color:var(--paper);border-color:var(--seal)}.src{font-size:14px;padding-left:18px;overflow-wrap:anywhere}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:28px;font-size:15px}
.pg>div{width:fit-content;margin:0 auto}.ad{margin:30px 0 0;text-align:center}.ad small{display:block;font-size:11px;letter-spacing:.2em}.ad[hidden]{display:none}.pg{margin:34px 0}
footer{border-top:1px solid var(--line);background:var(--paper2);font-size:14px;color:var(--mute)}
footer .in{max-width:760px;margin:0 auto;padding:16px 18px;display:flex;flex-wrap:wrap;gap:6px 16px}
footer a{color:var(--ink2)}
@media (max-width:520px){h1{font-size:42px}body{font-size:16px}th{white-space:normal}}
</style></head><body>
<header><div class="in"><a class="logo" href="/">와유 <i>臥<br>遊</i></a><nav aria-label="사이트 메뉴">${nav}</nav></div></header>
<main>${crumb}
${CLID && ad ? midAd(body) : body}
${adUnit}
${readOn(path)}
</main>
<footer><div class="in"><span>와유 臥遊 · 누워서 노니는 산수</span><a href="/about/">소개</a><a href="/guide/">즐기는 법</a><a href="/privacy/">개인정보처리방침</a><a href="mailto:${CONTACT}">문의 ${CONTACT}</a><a href="#" id="consent">개인정보·쿠키 설정</a></div></footer>
<script>document.getElementById('consent').addEventListener('click', function (e) { e.preventDefault(); window.googlefc = window.googlefc || {}; googlefc.callbackQueue = googlefc.callbackQueue || []; googlefc.callbackQueue.push({ CONSENT_DATA_READY: function () { googlefc.showRevocationMessage(); } }); });</script>
</body></html>
`;
  const dir = root + path.replace(/^\//, '');
  mkdirSync(dir, { recursive: true }); writeFileSync(dir + 'index.html', html);
}
const typePath = t => `/types/${SLUGS[t.id]}/`;
TYPES.forEach((t, i) => { READ[typePath(t)] = [ESSAYS[i].title, t.name, `/home/t${i}.jpg`]; NEXT[typePath(t)] = [typePath(bestWith(t)[0]), '/types/pairs/', '/places/']; });
const P = paras => paras.map(t => `<p>${esc(t)}</p>`).join('\n');
const typeCard = t => `<li id="t${t.id}"><a href="${typePath(t)}"><img src="/home/t${t.id}.jpg" alt="${esc(t.name)}의 풍경" loading="lazy" width="530" height="332"><b>${esc(t.name)}</b><span>${esc(t.no)}, ${esc(t.but)}</span><span class="mute">${esc(sceneLine(t))}</span></a></li>`;

// ---- 쉼 유형: one page for each, and an index
page('/types/', '나는 어떻게 쉬는 사람일까? 쉼 유형 12가지 · 와유', '우천 취소만 기다리는 우천 서생부터 쉬는 날에도 연중무휴인 무휴 고수까지, 와유의 쉼 유형 열두 가지를 소개해요. 쉬는 날의 버릇, 필요한 쉼의 풍경, 벗과의 궁합을 읽어 보세요.', `
<h1>나는 어떻게 쉬는 사람일까</h1>
<p class="lead">분명히 쉬었는데 왜 더 피곤할까요? 사람마다 쉬는 방식이 다르고, 필요한 쉼도 다르기 때문인지 몰라요.</p>
<p>누구는 약속이 취소되면 속으로 만세를 부르고, 누구는 바로 다른 친구에게 전화해요. 누구는 쉬러 가서 이만 보를 걷고, 누구는 가만히 있으면 오히려 불안해져요. 와유의 쉼 유형은 쉬는 날의 여덟 장면으로 이런 버릇을 알아보고, 열두 나그네 가운데 하나로 그려 주는 놀이예요. 정답이 있는 시험도, 심리 검사도 아니에요.</p>
<p>결과에는 그 사람에게 필요한 쉼의 풍경이 하나씩 딸려 있어요. 밤늦게까지 영상을 보는 몽상가에게는 화면 대신 반딧불이 떠다니는 나무다리를, 쉬는 날에도 연중무휴인 고수에게는 눈 덮인 소나무 아래를 권해요. 그 풍경은 와유의 고원에서 직접 걸어 볼 수 있어요.</p>
<figure class="hero"><img src="/home/scroll.jpg" alt="아침 정자에서 거문고를 타는 사람과 눈 내리는 달밤에 누운 사람이 한 폭으로 이어진 산수화" width="1184" height="800" loading="lazy"></figure>
<h2>답할 때마다 그려지는 산수화</h2>
<p>테스트는 빈 한지 한 장에서 시작해요. 답을 하나 고를 때마다 해나 달이 뜨고, 비가 오거나 안개가 끼고, 나무와 집과 짐승이 하나씩 그려져요. 여덟 번째 답을 고르면 그림 속에 내가 앉아요. 답을 고르는 방법이 65,536가지라서, 유형이 같아도 그림은 사람마다 달라요.</p>
<p>완성된 그림은 저장할 수 있고, "내 그림 속으로"를 누르면 같은 계절과 시간의 고원을 걸을 수 있어요. 링크를 보내면 벗의 화면에 내 그림과 빈 반쪽이 함께 나타나요. 벗이 답을 마치면 두 그림이 한 폭으로 이어져요.</p>
<a class="go" href="/">내 쉼 유형 알아보기</a>
<h2>열두 나그네</h2>
<p>이름은 진지한데 뜻은 조금 엉뚱해요. 그림을 누르면 그 유형의 하루와 벗, 그리고 잘 쉬는 법에 대한 글을 읽을 수 있어요.</p>
<ul class="cards two">${TYPES.map(typeCard).join('')}</ul>
<h2>둘 사이에서 헷갈린다면</h2>
<p>결과를 보고 "나는 저쪽 같기도 한데" 하는 분이 많을 것 같아서, 자주 헷갈릴 만한 유형끼리 견주어 봤어요.</p>
${LOOKALIKE.map(([ids, h, text]) => `<h3>${esc(h)}</h3>\n<p>${esc(text)} <small>${ids.map(i => `<a href="${typePath(TYPES[i])}">${esc(TYPES[i].nick)}</a>`).join(' · ')}</small></p>`).join('\n')}
<h2>궁합은 어떻게 정해질까</h2>
<p>유형과 유형이 만나는 일흔여덟 가지 경우마다 짧은 장면을 하나씩 직접 써 두었어요. 쉬는 속도가 비슷하면 곁에 있기만 해도 편하고, 속도가 다르면 티격태격하는 이야깃거리가 생겨요. 어떤 두 사람이 만나도 나쁜 사이로는 나오지 않아요. 다르게 쉬는 벗은 내가 몰랐던 쉼을 보여 주는 사람이라고 생각하기 때문이에요.</p>
<p><a href="/types/pairs/">일흔여덟 장면 모두 읽기</a></p>
<h2>흔적은 무엇인가요</h2>
<p>이름 있는 장소에 앉아 쉬다 일어나면 그 자리에 내 유형의 흔적이 남아요. 링크로 이어진 벗은 고원에서 이 흔적과 함께 먹으로 그린 내 모습을 만나고, 곁에 앉아 쉬거나 한마디를 남길 수 있어요.</p>
`, { crumbs: [['/', '첫 화면'], [null, '쉼 유형']] });

// ---- one page for each type: who they are, an essay, and their friends
const pairRow = (a, b) => { const c = compat(a, b); return `<li data-a="${a.id}" data-b="${b.id}"><small>${esc(a.name)} × ${esc(b.name)}</small><b>${esc(c.title)}</b><p>${esc(c.text)}</p></li>`; };
TYPES.forEach((t, i) => {
  const e = ESSAYS[i], place = PLACES.find(p => p.name === t.place), prev = TYPES[(i + 11) % 12], next = TYPES[(i + 1) % 12];
  page(typePath(t), `${e.title} · ${t.name} · 와유`, `${e.lead} ${t.name}: ${t.no}, ${t.but}.`, `
<h1>${esc(t.name)} <span class="seal">${t.seal}</span></h1>
<p class="lead">${esc(t.no)}, <b>${esc(t.but)}</b></p>
<figure class="hero"><img src="/og/t${i}.jpg?v=8" alt="${esc(t.name)}이 그린 산수화" width="1200" height="630"></figure>
<p class="poem">“${esc(t.said)}”</p>
<p>${esc(t.desc)}</p>
<p>${esc(TYPE_MORE[i].day)}</p>
<dl class="words"><dt>필요한 쉼</dt><dd>${esc(t.need)}</dd><dt>그 풍경</dt><dd><a href="/places/#${place.id}">${esc(sceneLine(t))}</a></dd><dt>좋아하는 일</dt><dd>${esc(ACT_K[t.act])}</dd><dt>남기는 흔적</dt><dd>${esc(TRACE_KINDS[i].name)}</dd></dl>
<h2>${esc(e.title)}</h2>
<p class="lead">${esc(e.lead)}</p>
${e.body.map(([h, ...paras], k) => `<h3>${esc(h)}</h3>\n${P(paras)}${k === e.body.length - 1 ? `\n<figure class="hero"><img src="/places/${place.id}.jpg" alt="${esc(place.alt)}" width="960" height="600" loading="lazy"><figcaption>${esc(place.name)}</figcaption></figure>` : ''}`).join('\n')}
<h2>${esc(t.nick)}의 벗</h2>
<p>${esc(TYPE_MORE[i].friends)}</p>
<ul class="pairs">${[...bestWith(t), farFrom(t)].map(o => pairRow(t, o)).join('')}</ul>
<p><a href="/types/pairs/#t${i}">${esc(t.name)}의 궁합 열두 장면 모두 보기</a></p>
<h2>참고한 자료</h2>
<ul class="src">${e.src.map(([l, u]) => `<li><a href="${u}" rel="noopener">${esc(l)}</a></li>`).join('')}</ul>
<p class="mute"><small>쉼 유형은 재미로 만든 놀이이고, 이 글은 의학적인 조언이 아니에요. 잠이나 불안 때문에 오래 힘들다면 전문가와 이야기해 보세요.</small></p>
<a class="go" href="/">내 쉼 유형 알아보기</a>
<nav class="pn" aria-label="다른 유형"><a href="${typePath(prev)}">← ${esc(prev.name)}</a><a href="${typePath(next)}">${esc(next.name)} →</a></nav>
`, { image: `/og/t${i}.jpg`, crumbs: [['/', '첫 화면'], ['/types/', '쉼 유형'], [null, t.name]] });
});

// ---- all 78 pairs, by how they get on, with a row of buttons to see one type's own twelve
{
  const all = TYPES.flatMap((a, i) => TYPES.slice(i).map(b => [a, b])), of = tier => all.filter(([a, b]) => a !== b && compat(a, b).tier === tier);
  const group = (h, text, list) => `<section><h2>${h}</h2>\n<p class="gt">${text}</p>\n<ul class="pairs">${list.map(([a, b]) => pairRow(a, b)).join('')}</ul></section>`;
  page('/types/pairs/', '쉼 유형 궁합 · 둘이 쉬면 생기는 78가지 장면 · 와유', '우천 서생과 잠잠 어부가 만나면? 와유의 쉼 유형 열두 가지가 둘씩 만났을 때 벌어지는 일흔여덟 장면을 모두 모았어요.', `
<h1>쉼 유형 궁합</h1>
<p class="lead">혼자 쉴 때는 몰랐던 버릇이 둘이 쉬면 보여요. 열두 유형이 둘씩 만나는 일흔여덟 장면을 모두 모았어요.</p>
<p>점수를 매기는 대신 장면을 하나씩 썼어요. 친구와 여행을 가 봤거나 같이 살아 본 분이라면 한두 장면쯤은 겪어 봤을 거예요. 내 유형을 누르면 내가 나오는 장면만 남아요.</p>
<div class="pick" role="group" aria-label="유형 고르기"><button type="button" data-t="" aria-pressed="true">모두</button>${TYPES.map(t => `<button type="button" data-t="${t.id}" aria-pressed="false">${esc(t.name)}</button>`).join('')}</div>
${group('곁에 있기만 해도 편한 사이', '쉬는 속도가 닮아서 설명할 일이 없는 사이예요. 너무 편해서 아무 일도 일어나지 않는 게 흠이라면 흠이에요.', of(4))}
${group('서로 다른 쉼을 보여 주는 사이', '한 사람이 가진 걸 다른 한 사람이 못 가졌어요. 처음에는 갸우뚱하다가 나중에는 서로를 따라 하게 돼요.', of(3))}
${group('티격태격하는데 또 만나는 사이', '한 명은 자고 싶고 한 명은 나가고 싶어요. 약속을 잡는 데만 한참 걸리는데, 이상하게 이야깃거리는 이 사이에서 제일 많이 나와요.', of(2))}
${group('같은 유형 둘이 만나면', '거울을 보는 것 같아서 웃다가, 말려 줄 사람이 없다는 걸 깨달아요.', TYPES.map(t => [t, t]))}
<h2>벗과 직접 이어 보려면</h2>
<p>테스트를 마치고 링크를 보내면 벗의 화면에 내 산수화와 빈 반쪽이 나타나요. 벗이 여덟 번 답하면 두 그림이 한 폭으로 이어지고, 두 사람의 장면과 둘이 만나는 풍경이 함께 나와요.</p>
<a class="go" href="/">내 쉼 유형 알아보기</a>
<script>(function(){var b=document.querySelectorAll('.pick button'),l=document.querySelectorAll('.pairs li');function set(t){b.forEach(function(x){x.setAttribute('aria-pressed',x.dataset.t===t)});l.forEach(function(x){x.hidden=t!==''&&x.dataset.a!==t&&x.dataset.b!==t});document.querySelectorAll('main section').forEach(function(s){s.hidden=!s.querySelector('li:not([hidden])')})}
b.forEach(function(x){x.onclick=function(){set(x.dataset.t);history.replaceState(null,'',x.dataset.t?'#t'+x.dataset.t:location.pathname)}});function at(){var m=/^#t(\\d+)$/.exec(location.hash);if(m&&b[+m[1]+1])set(m[1])}at();addEventListener('hashchange',at)})()</script>
`, { image: '/home/scroll.jpg', crumbs: [['/', '첫 화면'], ['/types/', '쉼 유형'], [null, '궁합']] });
}

// ---- 고원 안내: a map drawn from the game's own terrain, and every named place with a picture taken there
{
  const at = { bridge: { x: rx(BRIDGE.z), z: BRIDGE.z }, ferry: SPOT.boat, grove: GROVE, hut: HUT, pine: SPOT.pine, field: FIELD, towers: TOWERS };
  for (const p of PLACES) Object.assign(p, at[p.id] ? { x: at[p.id].x, z: at[p.id].z } : (({ x, z }) => ({ x, z }))(PAVS.find(q => q.name === p.name)));
  // walking time from where a new walker stands: the shortest way along the footpaths, at walking speed (2.1 a second)
  const pts = PATHS.flat(), key = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), edges = [];
  for (const line of PATHS) for (let i = 1; i < line.length; i++) edges.push([line[i - 1], line[i]]);
  edges.push([[rx(10) - 7.5, 10], [rx(10) + 7.5, 10]]);   // the footbridge
  const id = p => p.map(v => Math.round(v * 10)).join(), dist = new Map([[id([10, 50]), 6]]);
  for (let n = 0; n < 40; n++) for (const [a, b] of edges) for (const [u, v] of [[a, b], [b, a]]) { const d = (dist.get(id(u)) ?? 1e9) + key(u, v); if (d < (dist.get(id(v)) ?? 1e9)) dist.set(id(v), d); }
  const walk = p => { const d = Math.min(key([12, 44], [p.x, p.z]) < 25 ? key([12, 44], [p.x, p.z]) : 1e9, ...pts.map(q => (dist.get(id(q)) ?? 1e9) + key(q, [p.x, p.z]))), s = d / 2.1; return s < 45 ? '걸어서 1분 안쪽' : `걸어서 ${Math.round(s / 60) || 1}분쯤`; };
  const f = v => v.toFixed(1), land = Array.from({ length: 120 }, (_, i) => { const a = i / 120 * Math.PI * 2, r = edgeR(a); return `${f(Math.cos(a) * r)},${f(Math.sin(a) * r)}`; }).join(' ');
  const river = Array.from({ length: 31 }, (_, i) => { const z = -88 + i * 5; return `${f(rx(z))},${f(z)}`; }).join(' ');
  const LABEL = { pine: [0, 17, 'middle'], ferry: [2, 17, 'middle'], lakeside: [-8, 4, 'end'], grove: [-8, 4, 'end'], bridge: [9, 4, 'start'], hut: [0, 17, 'middle'], east: [0, 17, 'middle'], towers: [0, 17, 'middle'], mirror: [-9, 4, 'end'], silver: [0, 17, 'middle'] };   // where a name sits when above its dot is taken
  const map = `<svg class="map" viewBox="-262 -262 524 524" role="img" aria-label="와유 고원 안내도: 북쪽에 폭포와 천년송, 가운데 개울과 나무다리, 남쪽에 호수와 억새 언덕, 서쪽에 차밭, 북동쪽에 거울못이 있어요">
<polygon points="${land}" fill="#f3ecdc" stroke="#1b1820" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="${KNOLL.x}" cy="${KNOLL.z}" r="24" fill="#cfc7b4"/><circle cx="${HILL.x}" cy="${HILL.z}" r="28" fill="#e2dac6"/><circle cx="${FLOWER.x}" cy="${FLOWER.z}" r="30" fill="#edd3d4"/><circle cx="${FIELD.x}" cy="${FIELD.z}" r="26" fill="#ece3b8"/><circle cx="${GROVE.x}" cy="${GROVE.z}" r="15" fill="#a9bd9c"/><circle cx="${SILVER.x}" cy="${SILVER.z}" r="34" fill="#ece4cf"/><circle cx="${TEA.x}" cy="${TEA.z}" r="30" fill="#b9c9a4"/><circle cx="${MOON.x}" cy="${MOON.z}" r="30" fill="#e2dac6"/><circle cx="${TOWERS.x}" cy="${TOWERS.z}" r="14" fill="#d8d0bd"/>
<polyline points="${river}" fill="none" stroke="#a3b3b8" stroke-width="7" stroke-linecap="round"/><ellipse cx="${LAKE.x}" cy="${LAKE.z}" rx="${LAKE.rx}" ry="${LAKE.rz}" fill="#a3b3b8"/><ellipse cx="${MIRROR.x}" cy="${MIRROR.z}" rx="${MIRROR.rx}" ry="${MIRROR.rz}" fill="#a3b3b8"/>
${PATHS.map(l => `<polyline points="${l.map(([x, z]) => f(x) + ',' + f(z)).join(' ')}" fill="none" stroke="#8a7f70" stroke-width="1.6" stroke-dasharray="4 4"/>`).join('')}
${PLACES.map(p => { const [dx, dy, anchor] = LABEL[p.id] || [0, -8, 'middle'], x = Math.max(-215, Math.min(215, p.x)) + dx; return `<a href="#${p.id}"><circle cx="${f(p.x)}" cy="${f(p.z)}" r="4.5" fill="#b3262b"/><text x="${f(x)}" y="${f(p.z + dy)}" text-anchor="${anchor}">${esc(p.name)}</text></a>`; }).join('')}
<circle cx="12" cy="44" r="4" fill="#1b1820"/><text x="19" y="42" class="s">호숫가 길</text><text x="0" y="-246" text-anchor="middle" class="s">북</text>
</svg>`;
  page('/places/', '와유 고원 안내 · 안내도와 열여덟 곳', '와유 고원의 안내도와, 열한 정자를 비롯한 열여덟 곳을 실제 화면과 함께 소개해요. 가는 길과 걸리는 시간, 어울리는 계절과 시각까지.', `
<h1>고원 안내</h1>
<p class="lead">와유의 고원에는 이름 붙은 곳이 열여덟 곳 있어요. 어디에 있는지, 언제 가면 좋은지 그림과 함께 적어 두었어요.</p>
<p>꼭 다 돌아볼 필요는 없어요. 마음에 드는 그림을 하나 골라 그곳까지만 걸어 보세요. 걸리는 시간은 호숫가 길에서 뛰지 않고 길을 따라 걸었을 때예요. 그림은 모두 와유 안에서 찍었고, 그림 아래 적힌 계절과 시각으로 맞추면 같은 풍경을 볼 수 있어요.</p>
<figure class="hero">${map}<figcaption>고원 안내도. 점선은 길이에요. 이름을 누르면 설명으로 가요.</figcaption></figure>
${PLACES.map(p => `<section id="${p.id}"><h2>${esc(p.name)}</h2>
<figure class="hero"><img src="/places/${p.id}.jpg" alt="${esc(p.alt)}" width="960" height="600" loading="lazy"><figcaption>${esc(p.shot)} · ${walk(p)}</figcaption></figure>
${P(p.text)}</section>`).join('\n')}
<a class="go" href="/">그림 속으로 들어가기</a>
`, { image: '/og/wayu.jpg', crumbs: [['/', '첫 화면'], [null, '고원 안내']] });
}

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
<h2>처음 읽는다면</h2>
<p>세 줄을 한 번에 이해하려고 하지 않아도 돼요. 먼저 소리 내어 읽어 보세요. 뜻을 몰라도 넉 자씩 끊어지는 가락은 바로 느껴져요. 그다음 쉬운 말 풀이를 읽고, 다시 원문으로 돌아가면 아까는 그냥 지나간 낱말이 눈에 들어와요.</p>
<p>어디서부터 볼지 모르겠다면 이조년의 「다정가」를 권해요. 배꽃과 달과 새소리가 차례로 나오고, 마지막에 잠 못 드는 사람이 하나 남아요. 칠백 년쯤 전 노래인데 새벽에 뒤척이는 마음은 지금과 똑같아요.</p>
<h2>스물네 수 찾아보기</h2>
<table><thead><tr><th>첫 줄</th><th>지은이</th><th>계절</th></tr></thead><tbody>${SEASON_PAGES.flatMap(([k, name]) => SIJO.map((s, i) => ({ s, i })).filter(({ s }) => sijoPage(s) === k).map(({ s, i }) => `<tr><td><a href="/sijo/${k}/#p${i}">${esc(s.lines[0].replace(' / ', ' '))}</a></td><td>${esc(s.by)}</td><td>${name}</td></tr>`)).join('')}</tbody></table>
`, { ad: false, crumbs: [['/', '첫 화면'], [null, '시조']] });
SEASON_PAGES.forEach(([k, name], si) => {
  const list = SIJO.map((s, i) => ({ s, i })).filter(({ s }) => sijoPage(s) === k), seen = new Set();
  const intro = { spring: '봄의 시조에는 꽃과 달, 새벽 종달새, 무릉도원 같은 들뜬 마음이 담겨 있어요.', summer: '여름의 시조는 초당의 한가로움과 대나무, 맑은 물처럼 서늘한 것들을 노래해요.', autumn: '가을의 시조에는 빈 배와 달빛, 변하지 않는 바위처럼 차분하고 넉넉한 마음이 담겨 있어요.', winter: '겨울의 시조는 눈 덮인 산촌, 눈 속에 핀 매화, 푸른 소나무처럼 고요하고 굳센 것들을 노래해요.', any: '계절을 가리지 않고 어느 때나 어울리는 시조들이에요. 자연을 벗 삼아 욕심 없이 살고 싶은 마음이 담겨 있어요.' }[k];
  const prev = SEASON_PAGES[(si + 4) % 5], next = SEASON_PAGES[(si + 1) % 5];
  page(`/sijo/${k}/`, `${name}의 시조 ${list.length}수 · 와유 시조 해설`, `${name}에 어울리는 옛 시조 ${list.length}수의 원문과 쉬운 풀이, 낱말 풀이: ${[...new Set(list.map(({ s }) => s.by))].join(', ')}.`, `
<h1>${name}의 시조</h1>
<p class="lead">${esc(intro)}</p>
${list.map(({ s, i }) => poemBlock(s, i, seen)).join('\n')}
<nav class="pn" aria-label="다른 계절"><a href="/sijo/${prev[0]}/">← ${prev[1]}의 시조</a><a href="/sijo/${next[0]}/">${next[1]}의 시조 →</a></nav>
`, { crumbs: [['/', '첫 화면'], ['/sijo/', '시조'], [null, `${name}의 시조`]] });
});

// ---- 이야기
page('/story/', '와유 이야기 · 산수화와 선비의 쉼', '와유(臥遊)라는 말의 유래, 산수화를 보는 법, 정자에서 노는 법, 계절 먹거리, 와유를 만든 이야기.', `
<h1>이야기</h1>
<p class="lead">옛 그림과 정자 이야기, 그리고 요즘 사람들의 쉼에 대한 글을 모았어요.</p>
<p>앞의 다섯 편은 와유의 풍경이 어디서 왔는지에 대한 이야기예요. 뒤의 열두 편은 쉼 유형마다 하나씩 쓴 글이에요. 쉬는 날에도 새벽에 깨는 까닭, 약속이 취소되면 기쁜 까닭처럼 쉬면서 한 번쯤 궁금했을 것들을 실제 연구와 함께 풀어 봤어요.</p>
<h2>그림과 정자 이야기</h2>
<ul class="cards">${STORIES.map(s => `<li><a href="/story/${s.slug}/"><img src="${READ[`/story/${s.slug}/`][2]}" alt="" loading="lazy" width="960" height="600"><b>${esc(s.title)}</b><span>${esc(s.lead)}</span></a></li>`).join('')}</ul>
<h2>쉼에 대한 열두 편</h2>
<ul class="pairs">${TYPES.map((t, i) => `<li><a href="${typePath(t)}"><b>${esc(ESSAYS[i].title)}</b></a><p>${esc(ESSAYS[i].lead)}</p><small>${esc(t.name)}</small></li>`).join('')}</ul>
`, { ad: false, crumbs: [['/', '첫 화면'], [null, '이야기']] });
STORIES.forEach((s, i) => {
  const prev = STORIES[(i + STORIES.length - 1) % STORIES.length], next = STORIES[(i + 1) % STORIES.length];
  page(`/story/${s.slug}/`, `${s.title} · 와유 이야기`, s.lead, `
<h1>${esc(s.title)}</h1>
<p class="lead">${esc(s.lead)}</p>
${s.body.map(([h, t]) => `<h2>${esc(h)}</h2>\n<p>${esc(t)}</p>`).join('\n')}
<a class="go" href="/">그림 속으로 들어가기</a>
<nav class="pn" aria-label="다른 이야기"><a href="/story/${prev.slug}/">← ${esc(prev.title)}</a><a href="/story/${next.slug}/">${esc(next.title)} →</a></nav>
`, { crumbs: [['/', '첫 화면'], ['/story/', '이야기'], [null, s.title]] });
});

// ---- 즐기는 법
page('/guide/', '와유 즐기는 법 · 조작과 놀거리', '와유에서 걷고 둘러보는 법, 정자에 앉아 노는 법, 때와 날씨 바꾸기, 먹거리와 배, 그림 남기기, 쉼 유형, 함께 거닐기와 흔적.', `
<h1>즐기는 법</h1>
<p class="lead">와유에는 해야 할 일이 없어요. 그래도 알아 두면 더 즐거운 것들을 정리했어요.</p>
${GUIDE.map(([h, t]) => `<h2>${esc(h)}</h2>\n<p>${esc(t)}</p>`).join('\n')}
<a class="go" href="/">그림 속으로 들어가기</a>
`, { crumbs: [['/', '첫 화면'], [null, '즐기는 법']] });

// ---- 소개
page('/about/', '와유 소개 · 누워서 노니는 산수', '와유는 수묵 산수화 속 구름 위 고원을 천천히 거니는 웹 산책이에요. 만든 뜻, 거닐 곳, 쉼 유형, 함께 거닐기, 문의처.', `
<h1>와유 <span class="seal">臥<br>遊</span></h1>
<p class="lead">누워서 노니는 산수</p>
<p>옛사람들은 산수화를 방에 걸어 두고 누워서 그 그림 속을 거닐었어요. 이를 와유(臥遊)라고 해요. 와유는 그 마음을 빌려 와, 수묵화로 그린 구름 위 고원을 천천히 거니는 웹 산책으로 만들었어요. 설치나 회원 가입 없이 휴대폰과 컴퓨터의 브라우저에서 바로 열 수 있어요.</p>
<p>점수도 목표도 없어요. 걷다가 마음에 드는 정자에 앉아 차를 마시고, 옛 시조 한 수를 읽고, 길가에서 계절 먹거리를 주워 먹고, 다시 걸으면 돼요. 언제 열어도 그 시간에 어울리는 풍경에서 시작해요. 아침에는 해돋이, 밤에는 달이 떠 있어요.</p>
<a class="go" href="/">그림 속으로</a>
<h2>거닐 곳</h2>
<p>사방이 트인 고원 가장자리 벼랑에 서면 발아래로 구름바다가 깔리고, 구름 위로 먼 봉우리들이 겹겹이 솟아 있어요. 바위 언덕에서 떨어지는 폭포, 개울과 나무다리, 징검다리, 연꽃 피는 호수와 나룻배, 대숲과 천년송, 호숫가 초당, 남쪽의 억새 언덕과 서쪽의 차밭, 소나무가 비치는 거울못, 그리고 언덕과 벼랑 끝에 놓인 열한 채의 정자가 있어요.</p>
<p>계절마다 풍경이 바뀌어요. 봄에는 진달래와 유채, 벚꽃길이 피고, 여름에는 수국과 메밀꽃, 연꽃과 반딧불이, 가을에는 코스모스와 억새, 단풍이, 겨울에는 눈 덮인 소나무 사이로 붉은 매화가 피어요. 새벽 안개, 한낮, 노을, 달밤, 비와 눈까지 시간과 날씨도 직접 고를 수 있어요.</p>
<h2>나의 쉼 유형</h2>
<p>약속이 갑자기 취소됐을 때 드는 마음처럼, 쉬는 날의 여덟 장면으로 나는 어떻게 쉬는 사람인지 알아봐요. 답할 때마다 빈 한지에 산수화가 하나씩 그려지고, 링크를 받은 벗은 그 옆에 자기 그림을 이어 그려 둘의 궁합을 볼 수 있어요. <a href="/types/">열두 유형 모두 보기</a></p>
<ul class="cards">${TYPES.slice(0, 4).map(typeCard).join('')}</ul>
<h2>함께 거닐기</h2>
<p>같은 고원에 들어온 다른 사람들이 작은 선비의 모습으로 보여요. 자유로운 채팅 대신 읍하기, 손 흔들기, 고개 숙이기와 정해진 몇 마디("좋은 날이오", "쉬어 가시오")로 인사를 나눠요. 벗이 고원에 오면 알림이 뜨고, 정자에 앉았다 간 자리에는 유형마다 다른 흔적이 남아요. 시간이 어긋나도 괜찮아요. 벗은 먹으로 그린 그림이 되어 쉬던 자리에 앉아 있고, 곁에 앉았다 가면 다음에 그 벗에게 전해져요.</p>
<h2>더 읽을거리</h2>
<p><a href="/places/">고원 안내</a> · <a href="/guide/">즐기는 법</a> · <a href="/sijo/">시조 해설</a> · <a href="/story/wayu/">와유라는 말의 유래</a> · <a href="/story/notes/">와유를 만들며</a></p>
<h2>문의</h2>
<p>불편한 점, 바라는 점, 잘못된 내용이 있다면 <a href="mailto:${CONTACT}">${CONTACT}</a>로 알려 주세요. 와유의 모든 풍경과 소리는 브라우저 안에서 직접 그리고 만들어 내요.</p>
`, { crumbs: [['/', '첫 화면'], [null, '소개']] });

// ---- 개인정보처리방침 (no ads here)
page('/privacy/', '와유 개인정보처리방침', '와유(wayuwalk.com)의 개인정보처리방침: 저장되는 정보, 함께 거닐기에서 주고받는 정보, 쿠키와 웹 비콘, 광고, 외부 서비스, 문의처.', `
<h1>개인정보처리방침</h1>
<p class="lead">와유(wayuwalk.com, 이하 "와유")는 이용자의 개인정보를 소중히 여깁니다. 와유는 회원 가입이나 로그인 없이 이용할 수 있으며, 이름·연락처·생년월일 같은 개인정보를 직접 수집하지 않습니다.</p>
<h2>1. 이용자의 기기에만 저장되는 정보</h2>
<p>다음 정보는 다음 방문 때 이어서 즐길 수 있도록 이용자의 브라우저 저장소(localStorage)에만 저장되며, 와유의 서버로 보내지지 않습니다: 마지막으로 있던 위치, 계절·시간·날씨·소리 등의 설정, 나의 쉼 유형 결과와 고른 답(내 산수화를 다시 그리기 위한 것), 무작위로 정해진 옷 색과 이름(정해진 단어 조합), 벗 초대용 짧은 코드, 직접 적은 "벗에게 불릴 이름", 알고 지내는 벗과 다녀간 벗의 목록. 브라우저의 사이트 데이터를 지우면 모두 삭제됩니다.</p>
<p>"벗에게 불릴 이름"을 적으면 그 이름은 이용자가 직접 보내는 초대 링크에 담겨 링크를 받은 벗의 화면에만 보이며, 와유의 서버로는 보내지지 않습니다. 유형 테스트를 마친 뒤 보내는 초대 링크에는 유형 번호와 여덟 질문에 고른 답도 담깁니다. 링크를 받은 벗의 화면에 같은 산수화를 그리기 위한 것입니다.</p>
<h2>2. 함께 거닐기에서 주고받는 정보</h2>
<p>"함께 걷기"를 켜 두면, 같은 고원에 있는 다른 이용자에게 보여 주기 위해 다음 정보가 와유의 중계 서버(api.wayuwalk.com, Cloudflare에서 운영)를 거쳐 전달됩니다: 고원 안의 위치와 방향, 앉음·걷기 등의 자세, 고른 인사 몸짓과 정해진 문구의 번호, 옷 색, 이름 단어의 번호, 쉼 유형 번호. 자유롭게 입력한 글은 주고받지 않습니다.</p>
<p>벗에게 받은 초대 링크를 열어 두면, 다른 곳을 걷는 동안에도 그 벗의 고원에 지금 누가 있는지(이름 단어의 번호와 유형 번호)를 중계 서버를 통해 전해 듣습니다. 벗이 고원에 오면 알려 드리기 위해서입니다.</p>
<p>중계 서버는 과도한 접속을 막기 위해 접속한 인터넷 주소(IP)를 접속해 있는 동안에만 메모리에서 확인하며, 접속이 끝나면 사라집니다. 서버에 보관되는 것은 다음 두 가지입니다. 첫째, 초대 링크로 벗의 고원에 다녀간 사람의 이름 단어 번호·유형 번호·다녀간 시각을 링크를 보낸 벗에게 "다녀간 벗"으로 보여 주기 위해 고원마다 최대 40개까지 보관하며, 45일이 지나면 지워집니다. 둘째, 벗의 고원에서 앉았다 일어나면 남는 "흔적"과 그 자리에 앉아 있는 "먹그림"을 그리는 데 쓰는 정보(이름 단어 번호·유형 번호·장소 번호·하던 일·고른 쪽지 문구의 번호·계절과 시각·답례 대상)을 그 고원의 링크를 가진 벗들에게 보여 주기 위해 고원마다 최대 60개(한 사람당 4개)까지 보관하며, 30일이 지나면 지워집니다. 이 기록에는 이름, 직접 적은 글, IP 주소가 들어가지 않습니다. 설정에서 "홀로 걷기"를 고르면 이 정보를 주고받지 않습니다.</p>
<h2>3. 쿠키, 웹 비콘과 광고</h2>
<p>와유는 운영 비용을 위해 Google 애드센스 광고를 게재합니다. Google을 비롯한 제3자 광고 업체는 광고를 게재하는 과정에서 이용자의 브라우저에 쿠키를 저장하거나 읽을 수 있고, 웹 비콘이나 IP 주소 등을 사용해 정보를 수집할 수 있습니다. 이 정보는 광고를 보여 주고, 광고 성과를 측정하고, 부정한 클릭을 막는 데 쓰입니다.</p>
<p>Google은 광고 쿠키를 사용하여 이용자가 와유나 다른 웹사이트를 방문한 기록을 바탕으로 맞춤 광고를 게재할 수 있습니다. 이용자는 <a href="https://adssettings.google.com/" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있고, <a href="https://www.aboutads.info/choices/" rel="noopener">www.aboutads.info</a>에서 제3자 업체의 맞춤 광고용 쿠키 사용을 거부할 수 있습니다. Google이 파트너 사이트에서 데이터를 사용하는 방식은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" rel="noopener">Google 파트너 사이트의 데이터 사용 방식</a>에서 확인할 수 있습니다. 브라우저 설정에서 쿠키 저장을 거부할 수도 있습니다.</p>
<p>법이 정하는 지역(유럽 경제 지역, 영국, 스위스 등)의 이용자에게는 맞춤 광고와 쿠키 사용에 앞서 Google의 동의 관리 도구를 통해 동의를 구합니다. 한 번 고른 동의는 각 페이지 아래의 "개인정보·쿠키 설정"에서 언제든 바꾸거나 거둘 수 있습니다.</p>
${CLID ? `<p>와유는 웹게임 광고 서비스인 Playgama Ad(LeadToChanges L.L.C-FZ, 아랍에미리트)의 광고도 게재합니다. 이 광고를 불러오고 성과를 측정하고 부정한 이용을 막는 과정에서 이용자의 IP 주소, 접속 국가와 도시, 기기와 브라우저 정보, 보고 있는 페이지 주소, 광고를 보거나 누른 기록이 Playgama와 그 광고 협력사에 전달될 수 있습니다. 와유는 이용자의 이름이나 쉼 유형 결과를 광고 업체에 보내지 않습니다. 자세한 내용은 <a href="https://playgama.com/confidential" rel="noopener">Playgama 개인정보처리방침</a>에서 확인할 수 있습니다.</p>
` : ''}<h2>4. 이용하는 외부 서비스</h2>
<p>와유는 다음 외부 서비스를 이용하며, 이 과정에서 이용자의 IP 주소와 브라우저 정보가 해당 서비스에 전달될 수 있습니다: Cloudflare(웹사이트와 중계 서버 운영), Google Fonts(글꼴 제공), Google 애드센스${CLID ? ', Playgama Ad' : ''}(광고). 각 서비스의 처리 방식은 해당 회사의 개인정보처리방침을 따릅니다.</p>
<p>또한 방문자 수와 같은 전체 통계를 보기 위해 Cloudflare Web Analytics를 사용합니다. 이 통계는 페이지에 들어 있는 작은 스크립트(웹 비콘)로 페이지 주소·유입 경로·기기 종류 같은 정보를 모으지만, 쿠키나 브라우저 저장소를 쓰지 않고 개별 이용자를 식별하거나 추적하지 않으며 익명의 합계로만 보여 줍니다.</p>
<h2>5. 아동의 개인정보</h2>
<p>와유는 특정 연령을 대상으로 하지 않는 일반 이용자용 서비스이며, 아동을 포함한 어떤 이용자의 개인정보도 직접 수집하지 않습니다.</p>
<h2>6. 문의</h2>
<p>개인정보와 관련한 문의는 <a href="mailto:${CONTACT}">${CONTACT}</a>으로 보내 주세요.</p>
<h2>7. 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 알립니다.</p>
<p class="mute">시행일: ${TODAY.replace(/^(\d+)-(\d+)-(\d+)$/, (_, y, m, d) => `${y}년 ${+m}월 ${+d}일`)}</p>
`, { ad: false, crumbs: [['/', '첫 화면'], [null, '개인정보처리방침']] });

// ---- a missing address: without this file Cloudflare Pages answers every wrong address with the game's own page
page('/404/', '찾는 페이지가 없어요 · 와유', '와유에 없는 주소예요.', `
<h1>길이 끊겼어요</h1>
<p class="lead">찾는 페이지가 없어요. 주소가 바뀌었거나 잘못 적혔을 수 있어요.</p>
<p><a href="/places/">고원 안내</a> · <a href="/types/">쉼 유형</a> · <a href="/sijo/">시조 해설</a> · <a href="/story/">이야기</a> · <a href="/guide/">즐기는 법</a></p>
<a class="go" href="/">와유 첫 화면으로</a>
`, { ad: false });
pages.pop();
writeFileSync(root + '404.html', readFileSync(root + '404/index.html', 'utf8').replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">').replace(/<script async src="https:\/\/pagead2[^>]*><\/script>/, ''));
rmSync(root + '404', { recursive: true });

// ---- the front page's own lists, written between their markers in index.html
{
  const file = new URL('../index.html', import.meta.url).pathname; let h = readFileSync(file, 'utf8');
  const put = (name, html) => { const re = new RegExp(`(<!--${name}-->)[\\s\\S]*?(<!--/${name}-->)`); if (!re.test(h)) throw new Error('no place for ' + name); h = h.replace(re, (_, a, b) => a + html + b); };
  put('types', `<ul class="hcards">${TYPES.map((t, i) => `<li><a href="${typePath(t)}"><img src="./home/t${i}.jpg" width="530" height="332" loading="lazy" alt="${esc(t.name)}의 산수화"><b>${esc(t.name)}</b><span>${esc(t.no)}, ${esc(t.but)}</span></a></li>`).join('')}</ul>`);
  put('reads', `<ul class="hlist">${[7, 1, 10, 2, 11, 8].map(i => `<li><a href="${typePath(TYPES[i])}"><b>${esc(ESSAYS[i].title)}</b><span>${esc(ESSAYS[i].lead)}</span></a></li>`).join('')}${STORIES.slice(0, 2).map(s => `<li><a href="/story/${s.slug}/"><b>${esc(s.title)}</b><span>${esc(s.lead)}</span></a></li>`).join('')}</ul>`);
  put('places', `<ul class="hcards">${['falls', 'grove', 'lakeside', 'west', 'hut', 'north'].map(id => PLACES.find(p => p.id === id)).map(p => `<li><a href="/places/#${p.id}"><img src="./places/${p.id}.jpg" width="960" height="600" loading="lazy" alt="${esc(p.alt)}"><b>${esc(p.name)}</b><span>${esc(p.shot)}</span></a></li>`).join('')}</ul>`);
  writeFileSync(file, h);
}

// ---- sitemap, robots, ads.txt
const urls = ['/', ...pages].map(p => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n');
writeFileSync(root + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync(root + 'robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const adsTxt = [CLID && `OWNERDOMAIN=${new URL(SITE).host}`, AD_CLIENT && `google.com, ${AD_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0`, CLID && `playgama.com, ${CLID}, DIRECT`, ...ads.adsTxt].filter(Boolean);
writeFileSync(root + 'ads.txt', [...new Set(adsTxt)].join('\n') + '\n');
// the types' pages used to be numbered
writeFileSync(root + '_redirects', TYPES.map(t => `/types/${t.id}/ ${typePath(t)} 301`).join('\n') + '\n');
console.log(`wrote ${pages.length} pages, sitemap.xml, robots.txt, ads.txt`);
