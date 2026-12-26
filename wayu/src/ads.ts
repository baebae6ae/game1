// The ads of the game page: at the foot of the title, halfway down the introduction below it, and under the 산수 유형
// result; a small one at the top while sitting down to rest, and at the foot of the settings and the friends' list. Never while walking or between the test's questions. The reading pages carry their own (tools/site.mjs).
// Which service fills them is decided by ads.config.json: Playgama Ad once it has a client id, otherwise AdSense (which
// allows none on a menu screen, so it only gets the result card).
import ads from '../ads.config.json';

const CLIENT = (ads.client || '').trim();
const CLID = /^[\w-]{8,80}$/.test(ads.playgama.clid) ? ads.playgama.clid : '';
const adsOn = /^ca-pub-\d{10,20}$/.test(CLIENT);
type Box = 'adTitle' | 'adHome' | 'adResult' | 'adSet' | 'adFriends';
const wide = innerWidth >= 800;
// asking for the small one alone often finds nothing; only a very low screen has no room for the taller
const SMALL = innerWidth < 700 && innerHeight < 560 ? [[320, 50]] : [[320, 100], [320, 50]];
// one placement name each, so their dashboard tells the places apart
const PLACES: Record<Box, { type: string; sizes: number[][] }> = {
  adTitle: { type: 'banner_1', sizes: wide ? [[728, 90], [320, 100], [320, 50]] : [[320, 100], [320, 50]] },
  adHome: { type: 'banner_2', sizes: [[300, 250], [320, 100], [320, 50]] },
  adResult: { type: 'banner_3', sizes: [[320, 100], [320, 50]] },
  // they give four names: the panels opened during a walk share the resting ad's, which is put away while one is open
  adSet: { type: 'banner_4', sizes: SMALL },
  adFriends: { type: 'banner_4', sizes: SMALL },
};
const NAME: Record<Box, string> = { adTitle: '첫 화면', adHome: '소개', adResult: '결과', adSet: '설정', adFriends: '벗 목록' };
const filled = new Set<Box>();
let sdk: Promise<any> | null = null;

/** their script, loaded and started once */
function playgama() {
  return sdk ??= new Promise((ok, no) => {
    const w = window as any;
    (w.pgAdsCallbacks = w.pgAdsCallbacks || []).push(() => w.pgAds.init({ gameId: 'wayu' }).then(() => ok(w.pgAds), no));
    const s = document.createElement('script'); s.async = true; s.onerror = no;   // onerror: an ad blocker
    s.src = `https://playgama.com/ads/v0.3.js?clid=${CLID}`;
    document.head.appendChild(s);
  });
}
/** put an ad into a box the first time that box is on screen (an ad in a hidden box has no width and fails) */
export function showAd(boxId: Box) {
  if (filled.has(boxId)) return;
  const box = document.getElementById(boxId); if (!box) return;
  if (CLID) {
    filled.add(boxId);
    const label = document.createElement('small'); label.textContent = '광고';
    const el = document.createElement('div'); el.id = boxId + 'Pg';
    box.replaceChildren(label, el); box.hidden = false; note(NAME[boxId], '요청함');
    // no ad: no empty frame left behind; the next time this place is opened, a while later, it may ask again
    const gone = (e?: any) => { box.hidden = true; note(NAME[boxId], '광고 없음 ' + (e?.detail?.reason || e?.message || '')); setTimeout(() => filled.delete(boxId), 45e3); };
    playgama().then(pg => pg.requestPageAd({ el: el.id, ...PLACES[boxId] })).then(b => { if (b.state === 'empty') gone(); else { b.addEventListener('empty', gone); b.addEventListener('rendered', () => note(NAME[boxId], '나옴')); } }).catch(gone);
    return;
  }
  if (boxId !== 'adResult' || !adsOn || !ads.resultSlot) return;
  filled.add(boxId); box.hidden = false;
  if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
    const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
    document.head.appendChild(s);
  }
  const ins = document.createElement('ins'); ins.className = 'adsbygoogle';
  ins.style.cssText = 'display:inline-block;width:320px;height:100px';
  ins.dataset.adClient = CLIENT; ins.dataset.adSlot = ads.resultSlot;
  box.appendChild(ins);
  try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch { /* blocked by an ad blocker: fine */ }
}
/** a panel's ad, once the panel is open; left out where the panel is narrower than the banner, or low (a phone on its side) */
export function panelAd(box: 'adSet' | 'adFriends') { if (CLID && innerHeight > 520 && document.getElementById(box)!.parentElement!.clientWidth >= 320) showAd(box); }
// ---- resting: a new banner for a new rest, at most one in a minute and a half; standing up puts it away. When there was
// none (or a refresh found none, which ends a banner for good), ask again after a while.
const REST = 90e3, RETRY = 45e3;
let resting = false, restAt = -REST, restOk = false, restN = 0, restBanner: any = null;
export function restAd(on: boolean) {
  if (!CLID) return;
  const now = performance.now(), due = now - restAt >= (restOk ? REST : RETRY);
  if (on === resting && !(on && !restOk && due)) return;
  resting = on;
  const box = document.getElementById('adRest')!, app = document.getElementById('app')!;
  const show = (yes: boolean) => { box.hidden = !yes; app.classList.toggle('restAd', yes && restOk); };
  if (!on) { show(false); return; }
  if (!due) { show(restOk); return; }
  restAt = now; restOk = false; const n = ++restN;
  try { restBanner?.destroy?.(); } catch { /* already gone */ } restBanner = null;
  box.innerHTML = `<small>광고</small><div id="adRestPg${n}"></div>`; show(true); note('앉기', '요청함');
  const done = (ok: boolean, why = '') => { if (n !== restN) return; restOk = ok; if (!ok) restAt = performance.now(); note('앉기', ok ? '나옴' : '광고 없음 ' + why); if (resting) show(ok); };
  playgama().then(pg => pg.requestPageAd({ el: 'adRestPg' + n, type: 'banner_4', sizes: SMALL })).then(b => {
    restBanner = b;
    b.addEventListener('empty', (e: any) => done(false, e?.detail?.reason)); b.addEventListener('rendered', () => done(true));
    if (b.state === 'empty') done(false); else if (b.state === 'showing') done(true);
  }).catch(e => done(false, String(e?.message || '차단됨')));
}
if (typeof ResizeObserver !== 'undefined') {   // the poem, the notice and the place name make room for the ad that came
  const box = document.getElementById('adRest');
  if (box) new ResizeObserver(() => { if (box.offsetHeight) document.getElementById('app')!.style.setProperty('--ra', box.offsetHeight + 'px'); }).observe(box);
}
// ---- /?adcheck shows what became of each ad, to find out why one is missing on a phone
const CHECK = new URLSearchParams(location.search).has('adcheck'), notes: Record<string, string> = {};
function note(where: string, what: string) {
  if (!CHECK) return;
  notes[where] = what;
  let el = document.getElementById('adCheck');
  if (!el) { el = document.createElement('div'); el.id = 'adCheck'; document.body.appendChild(el); }
  el.textContent = '광고 확인\n' + Object.entries(notes).map(([k, v]) => `${k}: ${v}`).join('\n');
}
/** the title's foot is kept free from the very start, so nothing moves under a finger when the ad arrives */
export function reserveAds() { if (CLID) document.getElementById('app')!.classList.add('withAds'); }
/** the title page's two ads, asked for once the painting is up */
export function titleAds() {
  if (!CLID) return;
  const app = document.getElementById('app')!, home = document.getElementById('home')!;
  setTimeout(() => { if (app.dataset.screen === 'title') showAd('adTitle'); }, 1200);
  const at = document.getElementById('adHomeAt');
  if (at) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); showAd('adHome'); } }, { root: home.parentElement, rootMargin: '200px' }).observe(at);
}
