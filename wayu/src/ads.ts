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
// one placement name each, so their dashboard tells the places apart
const PLACES: Record<Box, { type: string; sizes: number[][] }> = {
  adTitle: { type: 'banner_1', sizes: wide ? [[728, 90], [320, 100], [320, 50]] : [[320, 100], [320, 50]] },
  adHome: { type: 'banner_2', sizes: [[300, 250], [320, 100], [320, 50]] },
  adResult: { type: 'banner_3', sizes: [[320, 100], [320, 50]] },
  // they give four names: the panels opened during a walk share the resting ad's, which is put away while one is open
  adSet: { type: 'banner_4', sizes: [[320, 50]] },
  adFriends: { type: 'banner_4', sizes: [[320, 50]] },
};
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
    box.append(label, el); box.hidden = false;
    const gone = () => { box.hidden = true; };   // no ad: no empty frame left behind
    playgama().then(pg => pg.requestPageAd({ el: el.id, ...PLACES[boxId] })).then(b => { if (b.state === 'empty') gone(); else b.addEventListener('empty', gone); }).catch(gone);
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
// ---- resting: a new banner for a new rest, at most one in a minute and a half; standing up puts it away
const REST = 90e3;
let resting = false, restAt = -REST, restOk = false, restN = 0, restBanner: any = null;
export function restAd(on: boolean) {
  if (!CLID || on === resting) return; resting = on;
  const box = document.getElementById('adRest')!, app = document.getElementById('app')!;
  const show = (yes: boolean) => { box.hidden = !yes; app.classList.toggle('restAd', yes && restOk); };
  if (!on) { show(false); return; }
  if (performance.now() - restAt < REST) { show(restOk); return; }
  restAt = performance.now(); restOk = false; const n = ++restN;
  try { restBanner?.destroy?.(); } catch { /* already gone */ } restBanner = null;
  box.innerHTML = `<small>광고</small><div id="adRestPg${n}"></div>`; show(true);
  const done = (ok: boolean) => { if (n !== restN) return; restOk = ok; if (resting) show(ok); };
  playgama().then(pg => pg.requestPageAd({ el: 'adRestPg' + n, type: 'banner_4', sizes: wide && innerHeight > 520 ? [[320, 100], [320, 50]] : [[320, 50]] })).then(b => {
    restBanner = b;
    if (b.state === 'empty') done(false); else if (b.state === 'showing') done(true);
    b.addEventListener('empty', () => done(false)); b.addEventListener('rendered', () => done(true));
  }).catch(() => done(false));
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
