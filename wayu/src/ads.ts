// One small display ad in the game, under the 산수 유형 result card (a content screen; never on the title, which is
// a menu, nor while walking). The reading pages carry their own ad at the end of their content (tools/site.mjs).
// Nothing at all is loaded until ads.config.json has an AdSense client id (see that file).
import ads from '../ads.config.json';

const CLIENT = (ads.client || '').trim();
export const adsOn = /^ca-pub-\d{10,20}$/.test(CLIENT);
const filled = new Set<string>();
let loaded = false;

function load() {
  if (loaded || !adsOn) return; loaded = true;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;   // already in the page's head
  const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  document.head.appendChild(s);
}
/** put an ad unit into a box the first time that box is on screen (an ad in a hidden box has no width and fails) */
export function showAd(boxId: 'adResult') {
  if (!adsOn || filled.has(boxId)) return;
  const slot = ads.resultSlot; if (!slot) return;
  const box = document.getElementById(boxId); if (!box) return;
  load(); filled.add(boxId); box.hidden = false;
  const ins = document.createElement('ins'); ins.className = 'adsbygoogle';
  ins.style.cssText = 'display:inline-block;width:320px;height:100px';
  ins.dataset.adClient = CLIENT; ins.dataset.adSlot = slot;
  box.appendChild(ins);
  try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch { /* blocked by an ad blocker: fine */ }
}
