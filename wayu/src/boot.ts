// The first script on the page. Where the browser can draw 3D the game itself is loaded; where it cannot (an old phone,
// graphics turned off, search engines), a light version takes its place, so the type test and the reading still work.
// A friend's link shows what they sent at once, before the landscape behind it has been built.
import './style.css';

function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();   // give the test context back at once
    return true;
  } catch { return false; }
}
// a button pressed while the landscape is still being built: it says so, and is pressed again when there is someone to hear it
let early: HTMLElement | null = null;
const hold = (e: Event) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('#sTitle button[data-act]'); if (!b || early) return;
  early = b; if (!b.dataset.say) b.dataset.say = b.textContent || ''; b.textContent = '먹을 가는 중…';
};
document.addEventListener('click', hold);
const ready = () => { document.removeEventListener('click', hold); if (early) { const b = early; if (b.textContent === '먹을 가는 중…') b.textContent = b.dataset.say!; b.click(); } };

async function friendFirst() {
  const { readInvite, showInvite } = await import('./quiz'), { TYPES } = await import('./types'), v = readInvite(); if (!v) return;
  let ty = -1; try { ty = JSON.parse(localStorage.getItem('wayu.v2') || '{}').type; } catch { /* nothing saved */ }
  showInvite(v, TYPES[ty] || null);
  // building the landscape keeps the phone busy for a while: let the friend's painting be drawn first
  await new Promise<void>(ok => { const t0 = performance.now(), look = () => document.querySelector('#inviteArt canvas') || performance.now() - t0 > 1600 ? requestAnimationFrame(() => setTimeout(ok, 30)) : setTimeout(look, 40); look(); });
}
async function begin() {
  if (/[?&]m=/.test(location.search)) await friendFirst().catch(() => { /* the page shows it again itself */ });
  if (!canDraw()) return import('./flat');
  // the graphics card refused after all: the light version. Any other failure is a real error and stays visible.
  return import('./main').catch(e => { if (/WebGL/i.test(String((e as Error)?.message))) return import('./flat'); throw e; });
}
void begin().then(ready);
