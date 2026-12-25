// The first script on the page. Where the browser can draw 3D the game itself is loaded; where it cannot (an old phone,
// graphics turned off, search engines), a light version takes its place, so the type test and the reading still work.
import './style.css';
import { reserveAds } from './ads';

reserveAds();
function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();   // give the test context back at once
    return true;
  } catch { return false; }
}
if (canDraw()) import('./main').catch(e => {
  // the graphics card refused after all: the light version. Any other failure is a real error and stays visible.
  if (/WebGL/i.test(String((e as Error)?.message))) return import('./flat'); throw e;
});
else import('./flat');
