// One small display ad in the game, under the 산수 유형 result card (a content screen; never on the title, which is
// a menu, nor while walking). The reading pages carry their own ad at the end of their content (tools/site.mjs).
// Which service fills it is decided by ads.config.json: Playgama Ad once it has a client id, otherwise AdSense.
import ads from '../ads.config.json';

const CLIENT = (ads.client || '').trim();
const PG = ads.playgama, CLID = /^[\w-]{8,80}$/.test(PG.clid) ? PG.clid : '';
const adsOn = /^ca-pub-\d{10,20}$/.test(CLIENT);
const filled = new Set<string>();
let loaded = false;

function load() {
  if (loaded || !adsOn) return; loaded = true;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;   // already in the page's head
  const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  document.head.appendChild(s);
}
/** a Playgama banner; the whole box goes away when there is no ad, so an empty frame is never left behind */
function playgama(box: HTMLElement) {
  const w = window as any, id = box.id + 'Pg';
  const label = document.createElement('small'); label.textContent = '광고';
  const el = document.createElement('div'); el.id = id;
  box.append(label, el); box.hidden = false;
  const gone = () => { box.hidden = true; };
  (w.pgAdsCallbacks = w.pgAdsCallbacks || []).push(async () => {
    try {
      await w.pgAds.init({ gameId: 'wayu' });
      const b = await w.pgAds.requestPageAd({ el: id, type: PG.type, sizes: PG.resultSizes });
      if (b.state === 'empty') gone(); else b.addEventListener('empty', gone);
    } catch { gone(); }
  });
  const s = document.createElement('script'); s.async = true; s.onerror = gone;   // onerror: an ad blocker
  s.src = `https://playgama.com/ads/v0.3.js?clid=${CLID}`;
  document.head.appendChild(s);
}
/** put an ad unit into a box the first time that box is on screen (an ad in a hidden box has no width and fails) */
export function showAd(boxId: 'adResult') {
  if (filled.has(boxId)) return;
  const box = document.getElementById(boxId); if (!box) return;
  if (CLID) { filled.add(boxId); playgama(box); return; }
  const slot = ads.resultSlot; if (!adsOn || !slot) return;
  load(); filled.add(boxId); box.hidden = false;
  const ins = document.createElement('ins'); ins.className = 'adsbygoogle';
  ins.style.cssText = 'display:inline-block;width:320px;height:100px';
  ins.dataset.adClient = CLIENT; ins.dataset.adSlot = slot;
  box.appendChild(ins);
  try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch { /* blocked by an ad blocker: fine */ }
}
