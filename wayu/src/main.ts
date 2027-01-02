// 와유(臥遊): wandering inside an ink landscape, with nothing that has to be done.
// Ties the highland, the walker, the animals, the air and the sound together; runs the camera, sitting and its pastimes,
// food by the paths, the time / season / weather controls, picture-taking, and remembers where you left off.
import * as THREE from 'three';
import { buildWorld, blockers } from './world';
import { buildFlora } from './flora';
import { buildSky, Weather } from './sky';
import { buildWalker, figure, Act, ACTS, ROBES, SASHES, FIG } from './walker';
import { buildNet, buildWatch, netAvailable, PHRASES, EMOTES, NOTES, whenFriendRoomFull, edgeOf, Visit, Who, Trace } from './net';
import { buildTraces, traceKind, traceKey } from './traces';
import { buildShades, Shade } from './shades';
import { buildBeacons } from './beacon';
import { showAd, titleAds, restAd, panelAd } from './ads';
import { TYPES, WType, NICK_A, NICK_B, nickName, compat, Meet, eul } from './types';
import { readInvite, inviteLink, runQuiz, dropQuiz, showResult, resultPicture, showInvite, share, savePicture, sceneLine, callName, cleanName, Invite, Pair } from './quiz';
import { encode, decode, answersOf, worldOf, titleOf } from './scroll';
import { buildLife } from './life';
import { buildFx } from './fx';
import { buildFood } from './food';
import { buildPost } from './post';
import { pickPoem } from './poems';
import { U, tex, mirrorU } from './mats';
import { initAudio, ambience, sfx, setSound, setMusic, setZither, setVolume, soundOn, musicIsOn } from './audio';
import { glowArt } from './paint';
import { floorY, walkable, edgeR, rx, rw, POOL, PAVS, OLD_PAVS, SILVER, TEA, MIRROR, TOWERS, mirrorE, SPOT, GROVE, HUT, LAKE, MEADOW, FLOWER, FIELD, BRIDGE, FORD, WATER_Y } from './terrain';
import { Season } from './paint';
import { openingNow, Opening } from './opening';
import { buildLight } from './light';
import { growTick, growAll, growing } from './grow';
import { $, clamp, damp, angDiff, smooth, setTextureScale } from './util';

// ------------------------------------------------------------ renderer and scene
const app = $('#app'), cv = $<HTMLCanvasElement>('#gl');
const coarse = matchMedia('(pointer:coarse)').matches;
/** 'saver' (phones by default): 30 frames a second (20 while sitting), ~70% resolution, no cast shadows,
 *  small plants only near by, lighter anti-aliasing. 'high': everything at full. */
type Quality = 'saver' | 'high';
let quality: Quality = (() => { try { const q = JSON.parse(localStorage.getItem('wayu.v2') || '{}').quality; if (q === 'saver' || q === 'high') return q; } catch { /* nothing saved */ } return coarse ? 'saver' : 'high'; })();
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: quality === 'saver' ? 'low-power' : 'high-performance' });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, 16 / 9, .1, 2400);
const post = buildPost(renderer, quality === 'saver' ? 2 : 4);
// the paper grain of the ink pass stays full size; the landscape is painted smaller (see util.canvas)
setTextureScale(quality === 'saver' ? .5 : .75);
U.a2c = quality === 'high';   // battery-saving mode draws with 2 samples: leaf and grass edges cut cleanly instead of breaking into dots
const sky = buildSky(scene);
const light = buildLight(renderer, scene, quality === 'high');
const world = buildWorld(scene);
const flora = buildFlora(scene, quality === 'saver' ? .6 : 1);
// how this walker looks to others: picked once and kept
// how this walker looks to others, with a nickname of two words from fixed lists: picked once and kept
const LOOK: { robe: number; sash: number; na: number; nb: number; ty: number } = (() => {
  const r = (n: number) => Math.floor(Math.random() * n);
  let l: any = null; try { l = JSON.parse(localStorage.getItem('wayu.look') || 'null'); } catch { /* none yet */ }
  const ok = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
  const out = { robe: ok(l?.robe, ROBES.length) ? l.robe : r(ROBES.length), sash: ok(l?.sash, SASHES.length) ? l.sash : r(SASHES.length), na: ok(l?.na, NICK_A.length) ? l.na : r(NICK_A.length), nb: ok(l?.nb, NICK_B.length) ? l.nb : r(NICK_B.length), ty: -1 };
  // the costume follows the saved 쉼 유형
  try { const t = JSON.parse(localStorage.getItem('wayu.v2') || '{}').type; if (Number.isInteger(t) && t >= 0 && t < TYPES.length) out.ty = t; } catch { /* none yet */ }
  try { localStorage.setItem('wayu.look', JSON.stringify({ robe: out.robe, sash: out.sash, na: out.na, nb: out.nb })); } catch { /* storage blocked */ } return out; })();
const walker = buildWalker(scene, LOOK);
// friends whose links I opened, with the names they chose: shown over them when we walk together (kept on this device)
type Known = { na: number; nb: number; ty: number; name: string; t?: number };
let known: Known[] = [];
try { const k = JSON.parse(localStorage.getItem('wayu.friends') || '[]'); if (Array.isArray(k)) known = k.filter(x => x && Number.isInteger(x.na) && Number.isInteger(x.nb) && Number.isInteger(x.ty) && typeof x.name === 'string').map(x => ({ ...x, name: cleanName(x.name) })).filter(x => x.name || x.ty >= 0).slice(0, 30); } catch { /* nothing kept */ }
function rememberFriend(v: Invite) {
  const ty = v.type ? v.type.id : -1; if (!v.name && ty < 0) return;
  knowAs(v.na, v.nb, ty, v.name || nameOf(v.na, v.nb, ty));
}
function knowAs(na: number, nb: number, ty: number, name: string) {
  const v = { na, nb };
  known = [{ na, nb, ty, name, t: Date.now() }, ...known.filter(k => !(k.na === v.na && k.nb === v.nb && k.ty === ty))].slice(0, 30);
  try { localStorage.setItem('wayu.friends', JSON.stringify(known)); } catch { /* blocked */ }
}
const nameOf = (na: number, nb: number, ty: number) => known.find(k => k.name && k.na === na && k.nb === nb && (k.ty === ty || k.ty < 0 || ty < 0))?.name || '';
const net = buildNet(scene, LOOK, n => { const el = document.getElementById('others'); if (el) el.textContent = n ? `곁에 ${n}명` : ''; }, spots => arriveNear(spots), nameOf);
const beacons = buildBeacons(scene);
/** arriving on a highland where others already are: start a few steps from one of them, facing them */
let arriveUntil = 0; const arriveFrom = new THREE.Vector3();
function arriveNear(spots: { x: number; y: number; z: number; na: number; nb: number; ty: number }[]) {
  if (performance.now() > arriveUntil || !spots.length || walker.s.mode !== 'walk' || walker.s.pos.distanceTo(arriveFrom) > 1.5) return;
  arriveUntil = 0;
  // a friend I know by name first, else anyone
  const friends = spots.filter(o => isFriendWho(o.na, o.nb, o.ty)), pick = friends.length ? friends : spots;
  const o = placeNear(pick);
  if (o) toast('', inFriend || friends.length ? `${labelOf(o)} 님 곁에서 걸음을 시작한다` : '누군가의 곁에서 걸음을 시작한다', 2800);
}
/** stand a few steps from one of these people, facing them; returns whom */
function placeNear<T extends { x: number; z: number }>(spots: T[]): T | null {
  if (walker.s.mode === 'sit') standUp();
  if (walker.s.mode !== 'walk') return null;
  const order = spots.slice().sort(() => Math.random() - .5);
  for (const o of order) for (const r of [3, 4, 5, 6.5, 8, 10, 12]) {
    const a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < 12; k++) {
      const a = a0 + k / 12 * Math.PI * 2, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r;
      if (!walkable(x, z) || !walker.free(x, z)) continue;
      walker.s.pos.set(x, floorY(x, z), z); walker.s.yaw = Math.atan2(o.x - x, o.z - z); walker.s.vel = 0;
      cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; camBlend = 0;
      return o;
    }
  }
  return null;
}
const life = buildLife(scene);
const fx = buildFx(scene);
const food = buildFood(scene);
let DPR = 1;
function resize() {
  const w = innerWidth, h = innerHeight; DPR = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75) * (quality === 'saver' ? .82 : 1); DPR = Math.max(DPR, .75);
  renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); post.setSize(w, h, DPR);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 48; camera.updateProjectionMatrix(); U.res.value.set(w * DPR, h * DPR);
}
addEventListener('resize', resize); resize();
// a phone can drop the graphics context while the page sits in the background: when that happens, start afresh
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); try { store(); } catch { /* not ready yet */ } setTimeout(() => report(new Error('그래픽 화면이 끊겼습니다 (WebGL context lost)')), 0); }, false);
cv.addEventListener('webglcontextrestored', () => location.reload(), false);

// ------------------------------------------------------------ remembered between visits: where you were, and how you like it
const KEY = 'wayu.v2';
const save: { paint: string; pos: { x: number; z: number; yaw: number } | null; moved?: boolean; askedName?: boolean; season: Season; weather: Weather; hour: number; flow: number; line: number; music: boolean; sound: boolean; together: boolean; volume: number; quality: Quality; look: 'grab' | 'look'; type: number; code: string; friend: string; name: string; friends: string[]; visits: Visit[]; seenLog: number; seenTraceT: number; trSeen: string[] } =
  { pos: null, season: 'spring', weather: 'clear', hour: 7.2, flow: 1, line: 1, music: true, sound: true, together: true, volume: .6, quality, look: 'grab', type: -1, paint: '', code: '', friend: '', name: '', friends: [], visits: [], seenLog: 0, seenTraceT: 0, trSeen: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode or nothing saved */ }
// my own friends' code (the room my invitation links lead to)
if (!/^[a-z0-9]{6}$/.test(save.code)) save.code = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
// friends' highlands whose links I opened (latest first), and who came by through mine
if (!Array.isArray(save.friends)) save.friends = [];
if (/^[a-z0-9]{4,8}$/.test(save.friend) && save.friend !== save.code) save.friends.unshift(save.friend);   // the older single friend
save.friend = '';
save.friends = [...new Set(save.friends.filter(c => typeof c === 'string' && /^[a-z0-9]{4,8}$/.test(c) && c !== save.code))].slice(0, 3);
if (!Array.isArray(save.visits)) save.visits = [];
save.visits = save.visits.filter(v => v && [v.na, v.nb, v.ty, v.first, v.t].every(Number.isFinite)).slice(0, 40);
if (!Number.isFinite(save.seenLog)) save.seenLog = 0;
if (!Number.isFinite(save.seenTraceT)) save.seenTraceT = 0;
if (!Array.isArray(save.trSeen)) save.trSeen = []; save.trSeen = save.trSeen.filter(x => typeof x === 'string').slice(0, 200);
if (!TYPES[save.type]) save.type = -1;
if (typeof save.paint !== 'string' || !decode(save.paint)) save.paint = '';
save.name = cleanName(typeof save.name === 'string' ? save.name : '');
function store() {
  if (screen === 'walk' && walker.s.mode !== 'boat') save.pos = { x: walker.s.pos.x, z: walker.s.pos.z, yaw: walker.s.yaw };
  save.hour = hour; save.season = season; save.weather = weather; save.flow = flow;
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full or blocked */ }
}
addEventListener('pagehide', () => store());
document.addEventListener('visibilitychange', () => { if (document.hidden) store(); });

const SEASON_K: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
function hourName(h: number) { return h < 4.5 ? '깊은 밤' : h < 6.2 ? '새벽' : h < 9 ? '아침' : h < 11.5 ? '오전' : h < 13.5 ? '한낮' : h < 17 ? '오후' : h < 19.2 ? '해질녘' : h < 21.5 ? '저녁' : '밤'; }

// ------------------------------------------------------------ state
type Screen = 'title' | 'walk' | 'quiz' | 'result';
let screen: Screen = 'title', season: Season = save.season, weather: Weather = save.weather, hour = save.hour, flow = save.flow;
let camBlend = 0, tNow = 0, sittingFor = 0, placeName = '', hushPlace = 0, pendingPhoto = false, toastTO = 0, saveT = 0, actT = 0;
const cam = { lift: 0, ease: 1, yaw: 0, pitch: .3, dist: 9 * FIG.cam, tYaw: 0, tPitch: .3, tDist: 9 * FIG.cam, target: new THREE.Vector3(), lastTouch: -99, orbit: 0 };
/** the scene the front page opened on, with its own camera, until the walk begins */
let opening: Opening | null = null;
/** going into the picture: the camera glides from where the front page had it to its place behind the walker (k: 0..1) */
const glide = { k: 1, dur: 2.2, pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, t: 0 };
function go(s: Screen) {
  if (screen === 'title' && s !== 'title') history.pushState({ in: 1 }, '');   // the phone's own back button then leads to the front page, not off the site
  screen = s; app.dataset.screen = s;
  if (s === 'quiz' || s === 'result') opening = null;
  if (s === 'result') showAd('adResult');
  if (s === 'walk') {
    arriveUntil = performance.now() + 8000; arriveFrom.copy(walker.s.pos);
    net.setRoom(inFriend ? 'f-' + inFriend : 1);
    net.setEnabled(save.together);
    // a phone's first walks: show where the thumb goes, until it has walked a little
    if (coarse && !save.moved) { const h = $('#walkHint'); h.hidden = false; requestAnimationFrame(() => h.classList.add('on')); }
    // start the walk clean: nothing held down, no joystick, and focus off the button that was just pressed
    keys.clear(); releaseAll();
    try { (document.activeElement as HTMLElement | null)?.blur?.(); } catch { /* nothing focused */ }
  }
}

/** back to the front page, as it was on coming in */
function toTitle() {
  if (screen === 'title') return;
  dropQuiz(); noReply(); keys.clear(); releaseAll();
  $('#timePanel').hidden = $('#friendsPanel').hidden = $('#askName').hidden = $('#traceCard').hidden = true; toggleGreet(false); hideNotice();
  const h = $('#walkHint'); h.classList.remove('on'); h.hidden = true; app.classList.remove('bare', 'arriving', 'stepping');
  if (screen === 'walk') store();
  if (walker.s.mode === 'sit') standUp();
  walker.s.mode = 'walk'; walker.s.vel = 0; back = null; pendingJoin = ''; glide.k = 1;
  if (inFriend) leaveFriend(); net.setEnabled(false); setSound(false); setMusic(false); $('#toast').classList.remove('on');
  go('title'); $('#sTitle').scrollTop = 0; syncTypeBtn();
  if (invite) showInvite(invite, TYPES[save.type] || null); else openOn(openingNow());
}
/** the buttons that lead there. Someone who came by a friend's link gets the site's own front page, the link having done its part */
function goHome() {
  if (screen === 'walk') store();
  if (invite) location.href = import.meta.env.BASE_URL; else if (history.state?.in) history.back(); else toTitle();
}
addEventListener('popstate', () => {
  if (screen === 'title') return;
  // something lies open on top: back closes only that
  const over = ['#keep', '#timePanel', '#friendsPanel', '#askName', '#traceCard'].map(s => $(s)).filter(e => !e.hidden && (e.id === 'keep' || screen === 'walk'));
  if (over.length) { over.forEach(e => { e.hidden = true; }); history.pushState({ in: 1 }, ''); return; }
  toTitle();
});

// ------------------------------------------------------------ input
const keys = new Set<string>();
addEventListener('keydown', e => {
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  keys.add(e.code);
  // on the title these keys start the walk, unless a link or button has the focus or the page is scrolled down to read
  if (screen === 'title' && ((e.target as HTMLElement)?.closest?.('a,button') || $('#sTitle').scrollTop > 40)) return;
  if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { if (!invite) start(); else if (TYPES[save.type]) showMine(); else beginQuiz(); return; }
  if (screen !== 'walk') return;
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); use(); }
  const d = /^Digit([1-6])$/.exec(e.code); if (d) pastime(ACTS[+d[1] - 1]);
  if (e.code === 'KeyP') pendingPhoto = true;
  if (e.code === 'KeyH') app.classList.toggle('bare');
  if (e.code === 'KeyT') togglePanel();
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyQ') toggleGreet();
  if (e.code === 'KeyR') greet(0);
  if (e.code === 'Escape') { $('#timePanel').hidden = true; app.classList.remove('bare'); }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
// which finger holds the joystick: pointer ids can be any number, negative ones included (iPhone Chrome), so 'held' is its own flag
const joy = { on: false, id: 0, x: 0, y: 0, dx: 0, dy: 0 }, drag = new Map<number, { x: number; y: number; far: boolean }>();
let pinch0 = 0;
function releaseJoy() { joy.on = false; joy.dx = joy.dy = 0; $('#joy').classList.remove('on'); $('#knob').style.transform = ''; }
/** forget every finger: used whenever we can tell no finger is really down any more */
function releaseAll() { if (joy.on || drag.size) dbgEv('releaseAll'); releaseJoy(); drag.clear(); pinch0 = 0; }
cv.addEventListener('pointerdown', e => {
  // the first finger of a new touch means nothing else is held: drop anything left over from a lift we never heard
  if (e.pointerType === 'touch' && e.isPrimary) releaseAll();
  try { cv.setPointerCapture(e.pointerId); } catch { /* some browsers refuse; the window listeners below still hear the lift */ }
  if (e.pointerType === 'touch' && !joy.on && e.clientX < innerWidth * .42 && screen === 'walk') { joy.on = true; joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; joy.dx = joy.dy = 0; const j = $('#joy'); j.style.left = joy.x + 'px'; j.style.top = joy.y + 'px'; j.classList.add('on'); return; }
  // did the finger land beyond the walker (the far landscape, higher on screen) or on the near ground below?
  const walkerY = (U.res.value.y - U.pScreen.value.y) * innerHeight / U.res.value.y;
  drag.set(e.pointerId, { x: e.clientX, y: e.clientY, far: e.clientY < walkerY });
  if (drag.size === 2) { const [a, b] = [...drag.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
});
// moves and lifts are heard on the whole window: a finger may slide off the canvas onto a button before it lifts
addEventListener('pointermove', e => {
  if (joy.on && e.pointerId === joy.id) { joy.dx = clamp((e.clientX - joy.x) / 50, -1.3, 1.3); joy.dy = clamp((e.clientY - joy.y) / 50, -1.3, 1.3); $('#knob').style.transform = `translate(${joy.dx * 34}px,${joy.dy * 34}px)`; return; }
  const p = drag.get(e.pointerId); if (!p) return;
  if (drag.size === 2) { const [a, b] = [...drag.values()]; p.x = e.clientX; p.y = e.clientY; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.tDist = clamp(cam.tDist * pinch0 / d, 2.5, 40); pinch0 = d; return; }
  // The camera swings round the walker, so near ground and far landscape always move opposite ways on screen.
  // 'grab' (default): whatever the finger first touched follows it, near or far. 'look': turn the head toward the
  // finger, wherever it is (which is also how the near ground already moves).
  const dir = save.look === 'look' || !p.far ? -1 : 1;
  cam.tYaw += dir * (e.clientX - p.x) * .006; cam.tPitch = clamp(cam.tPitch - dir * (e.clientY - p.y) * .004, -.05, 1.25); p.x = e.clientX; p.y = e.clientY; cam.lastTouch = tNow;
}, true);
const up = (e: PointerEvent) => { if (joy.on && e.pointerId === joy.id) releaseJoy(); drag.delete(e.pointerId); pinch0 = 0; };
for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, up, true);
cv.addEventListener('lostpointercapture', up);
// belt and braces for phones: when the last finger leaves the glass, nothing is held, whatever the pointer events said
for (const t of ['touchend', 'touchcancel'] as const) addEventListener(t, e => { if ((e as TouchEvent).touches.length === 0) releaseAll(); }, { capture: true, passive: true });
addEventListener('blur', () => { dbgEv('blur'); releaseAll(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
// ---- diagnostics (open the page with ?debug=1): what the phone actually sends, and what the game makes of it
const DEBUG = /[?&]debug/.test(location.search);
const dbgLog: string[] = [];
function dbgEv(s: string) { if (!DEBUG) return; dbgLog.unshift(`${(performance.now() / 1000).toFixed(1)} ${s}`); dbgLog.length = Math.min(dbgLog.length, 9); }
if (DEBUG) {
  const tgt = (e: Event) => { const t = e.target as HTMLElement; return t === cv ? 'canvas' : t?.id ? '#' + t.id : t?.className ? '.' + String(t.className).split(' ')[0] : t?.tagName?.toLowerCase() || '?'; };
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'touchstart', 'touchend', 'touchcancel'])
    addEventListener(t, e => { const pe = e as PointerEvent, te = e as TouchEvent; dbgEv(`${t.replace('pointer', 'p.').replace('touch', 't.')} ${tgt(e)}${pe.pointerId !== undefined ? ' id' + pe.pointerId + (pe.isPrimary ? 'P' : '') + ' ' + pe.pointerType : ''}${te.touches ? ' n' + te.touches.length : ''}`); }, true);
  const box = document.createElement('pre'); box.id = 'dbg';
  box.style.cssText = 'position:absolute;left:4px;top:56px;z-index:60;margin:0;padding:4px 6px;font:10px/1.3 ui-monospace,Menlo,monospace;color:#1b1820;background:rgba(244,239,227,.88);border:1px solid rgba(27,24,32,.3);pointer-events:none;white-space:pre;max-width:70vw;overflow:hidden';
  app.appendChild(box);
  setInterval(() => {
    const w = walker.s, p = w.pos;
    box.textContent = [
      `screen ${screen}  mode ${w.mode}  quality ${quality}  ticks ${tickCount}  faults ${faults}`,
      `pos ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}  vel ${w.vel.toFixed(2)}  walkable ${walkable(p.x, p.z)}  free ${walker.free(p.x, p.z)}`,
      `joy ${joy.on ? 'on' : 'off'} id ${joy.id} d ${joy.dx.toFixed(2)},${joy.dy.toFixed(2)}  drag ${drag.size}  keys ${[...keys].join(',') || '-'}  input ${lastIx.toFixed(2)},${lastIz.toFixed(2)}`,
      `view ${innerWidth}x${innerHeight}  joyZone<${(innerWidth * .42).toFixed(0)}px  audio ${(window as any).AudioContext ? 'y' : 'n'}  ${navigator.userAgent.match(/(CriOS|Version)\/[\d.]+/)?.[0] || ''}`,
      ...dbgLog,
    ].join('\n');
  }, 250);
}
cv.addEventListener('wheel', e => { e.preventDefault(); cam.tDist = clamp(cam.tDist * (1 + Math.sign(e.deltaY) * .1), 2.5, 40); cam.lastTouch = tNow; }, { passive: false });

// ------------------------------------------------------------ UI
function toast(k: string, t: string, ms = 3200) { $('#toastK').textContent = k; $('#toastT').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastTO); toastTO = window.setTimeout(() => $('#toast').classList.remove('on'), ms); }
function seg(id: string, attr: string, val: string) { document.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === val))); }
function syncPanel() {
  seg('flowSeg', 'flow', String(flow)); seg('seasonSeg', 'season', season); seg('weatherSeg', 'weather', weather); seg('musicSeg', 'music', musicIsOn() ? '1' : '0'); seg('lineSeg', 'line', String(save.line)); seg('togetherSeg', 'together', save.together ? '1' : '0'); seg('qualitySeg', 'quality', quality); seg('lookSeg', 'look', save.look);
  ($('#hour') as HTMLInputElement).value = String(hour);
  ($('#vol') as HTMLInputElement).value = String(Math.round(save.volume * 100)); $('#volOut').textContent = String(Math.round(save.volume * 100));
}
function togglePanel() { const p = $('#timePanel'); p.hidden = !p.hidden; if (!p.hidden) { syncPanel(); panelAd('adSet'); } }
function toggleSound() { setSound(!soundOn()); save.sound = soundOn(); store(); $('#soundBtn').setAttribute('aria-pressed', String(soundOn())); }
function setSeason(s: Season) { season = lastSeason = s; flora.setSeason(s); world.ground.paint(s); food.setSeason(s); store(); syncPanel(); }
function setWeather(w: Weather) { weather = w; store(); syncPanel(); }
$('#timePanel').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.dataset.hour) hour = +b.dataset.hour;
  if (b.dataset.flow) flow = +b.dataset.flow;
  if (b.dataset.season) setSeason(b.dataset.season as Season);
  if (b.dataset.weather) setWeather(b.dataset.weather as Weather);
  if (b.dataset.music) { setMusic(b.dataset.music === '1'); save.music = musicIsOn(); }
  if (b.dataset.line) save.line = +b.dataset.line;
  if (b.dataset.reset) { if (confirm('저장된 자리와 설정을 지우고 처음부터 시작할까요?')) { try { localStorage.removeItem(KEY); localStorage.removeItem('wayu.look'); } catch { /* blocked */ } location.reload(); } return; }
  if (b.dataset.look) save.look = b.dataset.look as 'grab' | 'look';
  if (b.dataset.quality) { setQuality(b.dataset.quality as Quality); toast('', quality === 'saver' ? '절전 모드: 배터리를 아낍니다' : '고화질', 1800); }
  if (b.dataset.room) { if (b.dataset.room === 'pub') { if (inFriend) leaveFriend('모두의 고원으로 왔다'); } else if (!inFriend) joinFriend(save.friends[0] || save.code); }
  if (b.dataset.together) { save.together = b.dataset.together === '1'; net.setEnabled(save.together); watch.setOn(save.together); toast('', save.together ? '함께 걷는다' : '홀로 걷는다', 1800); }
  store(); syncPanel();
});
$('#hour').addEventListener('input', e => { hour = +(e.target as HTMLInputElement).value; });
$('#vol').addEventListener('input', e => { save.volume = +(e.target as HTMLInputElement).value / 100; setVolume(save.volume); $('#volOut').textContent = String(Math.round(save.volume * 100)); });
$('#vol').addEventListener('change', () => store());
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'start') start();
  else if (a === 'home') goHome();
  else if (a === 'time') togglePanel();
  else if (a === 'setMore') { const m = $('#setMore'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); b.textContent = m.hidden ? '더 보기' : '접기'; }
  else if (a === 'photo') pendingPhoto = true;
  else if (a === 'sound') toggleSound();
  else if (a === 'use') use();
  else if (a === 'pastime') pastime(b.dataset.a as Act);
  else if (a === 'greet') toggleGreet();
  else if (a === 'emote') { greet(+b.dataset.k!); toggleGreet(false); }
  else if (a === 'phrase') { net.phrase(+b.dataset.k!); toggleGreet(false); }
  else if (a === 'quiz') { if (TYPES[save.type]) showMine(); else beginQuiz(); }
  else if (a === 'friends') { toggleGreet(false); openFriends(); }
  else if (a === 'friendsClose') $('#friendsPanel').hidden = true;
  else if (a === 'toFriend') { toggleGreet(false); toFriend(); }
  else if (a === 'retake') beginQuiz();
  else if (a === 'enter') enterFromResult();
  else if (a === 'shareType') inviteFriends();
  else if (a === 'reply') { noReply(); inviteFriends(); }
  else if (a === 'invite') {
    // from the greeting panel with no name yet: offer the name field once, right before sending
    const fromGreet = !!b.closest('#greet'); toggleGreet(false); $('#friendsPanel').hidden = true;
    if (fromGreet && !save.name && !save.askedName) { syncName(); $('#askName').hidden = false; } else inviteFriends();
  }
  else if (a === 'askSend') { const box = $('#askName').querySelector('input') as HTMLInputElement; save.name = cleanName(box.value); save.askedName = true; store(); syncName(); $('#askName').hidden = true; inviteFriends(); }
  else if (a === 'askClose') { $('#askName').hidden = true; }
  else if (a === 'toPublic') { toggleGreet(false); if (inFriend) leaveFriend('모두의 고원으로 왔다'); }
  else if (a === 'saveCard') void saveCard();
  else if (a === 'renick') { LOOK.na = Math.floor(Math.random() * NICK_A.length); LOOK.nb = Math.floor(Math.random() * NICK_B.length); try { localStorage.setItem('wayu.look', JSON.stringify({ robe: LOOK.robe, sash: LOOK.sash, na: LOOK.na, nb: LOOK.nb })); } catch { /* blocked */ } $('#myNick').textContent = nickName(LOOK.na, LOOK.nb);
 net.renick(); watch.refresh(); if (!$('#friendsPanel').hidden) renderFriends(); }
});

// ------------------------------------------------------------ the front page
function start() {
  if (screen !== 'title') return;
  startSound();
  if (invite) { bumpFriend(invite.code); pendingJoin = invite.code; save.together = true; }
  go('walk'); sittingFor = 0; history.replaceState({ in: 1 }, '', location.pathname);
  if (opening) stepIn(opening);
}
/** out of the front page's picture and into the walk: on one's feet, the camera coming round behind. Where the picture had the
 *  walker under a roof, they are put down outside it while a breath of mist covers the change. */
function stepIn(o: Opening) {
  const c = PAVS.find(p => p.name === o.at[0]) || HUT, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
  const begin = () => {
    opening = null; arriveUntil = 0; if (screen !== 'walk') return;
    const s = walker.s; walker.stand();
    if (o.out) { const [f, r, turn] = o.out, x = c.x + sn * f - cs * r, z = c.z + cs * f + sn * r; s.pos.set(x, floorY(x, z), z); s.yaw = o.yaw + turn; s.sitK = 0; }
    cam.tYaw = cam.yaw = s.yaw + Math.PI; cam.tPitch = cam.pitch = .3; cam.tDist = cam.dist = 9 * FIG.cam; cam.lift = 0; cam.ease = 1;
    cam.target.set(s.pos.x, s.pos.y + FIG.head, s.pos.z);
    camera.getWorldDirection(glide.look); glide.pos.copy(camera.position);
    // the picture looked the other way: rise from low behind the walker instead of swinging right round
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    if (glide.look.x * fx + glide.look.z * fz < .2) { glide.pos.set(s.pos.x - fx * 7, s.pos.y + 1, s.pos.z - fz * 7); glide.look.set(s.pos.x + fx * 9, s.pos.y + 1.6, s.pos.z + fz * 9); }
    else glide.look.multiplyScalar(glide.pos.distanceTo(cam.target)).add(glide.pos);
    glide.k = 0; glide.dur = 2.2; glide.yaw = cam.yaw; glide.t = tNow;
  };
  if (!o.out) { begin(); return; }
  app.classList.add('stepping'); setTimeout(() => { begin(); app.classList.remove('stepping'); }, 420);
}
/** sit the walker down where the front page's scene is, and turn the clock, the season and the weather to it */
function openOn(o: Opening) {
  const [where, f, r] = o.at, pv = PAVS.find(p => p.name === where), c = pv || HUT, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
  const x = c.x + sn * f - cs * r, z = c.z + cs * f + sn * r;
  walker.s.pos.set(x, pv ? floorY(x, z) : floorY(HUT.x, HUT.z) + .84, z); walker.s.yaw = o.yaw;   // (.84: the hut's wooden step)
  walker.sit('look'); season = o.season; weather = o.weather; hour = o.hour; opening = o;
  app.classList.add('opening'); app.classList.toggle('openNight', !!o.night); app.classList.toggle('dark', isDark = !!o.night);
}
/** aim the following camera at this pitch (camPos); how much of the way to it is clear of the ground, 0..1 */
function sight(pitch: number) {
  const t = cam.target, c = Math.cos(pitch) * cam.dist; camPos.set(t.x + Math.sin(cam.yaw) * c, t.y + Math.sin(pitch) * cam.dist, t.z + Math.cos(cam.yaw) * c);
  for (let k = 2; k <= 10; k++) { const f = k / 10, x = t.x + (camPos.x - t.x) * f, z = t.z + (camPos.z - t.z) * f; if (Math.max(floorY(x, z), WATER_Y) + .45 > t.y + (camPos.y - t.y) * f) return f - .1; }
  return 1;
}
/** the opening's camera: it breathes a little */
function holdOpening(o: Opening) {
  const p = walker.s.pos, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), v = innerWidth < innerHeight ? o.view : o.wide;
  const at = ([r, h, f]: readonly number[], to: THREE.Vector3) => to.set(p.x + sn * f - cs * r, p.y + h, p.z + cs * f + sn * r);
  at([v.cam[0] + Math.sin(tNow * .13) * .35, v.cam[1] + Math.sin(tNow * .17) * .1, v.cam[2]], camPos); camera.position.copy(camPos); camera.lookAt(at(v.look, cam.target));
}

// ------------------------------------------------------------ sitting, and what to do while sitting
const nearPav = (p: THREE.Vector3, pad = 0) => PAVS.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r + pad);
function sitDown(a: Act = 'look') {
  const p = walker.s.pos, pv = nearPav(p, 1.5);
  if (pv && walker.s.mode === 'walk') {
    // settle in the middle of the pavilion, facing outward to the view
    // take the free seat: six places around the pavilion floor, the one farthest from anyone already sitting there
    const taken = [...net.positions(), ...shades.list()]; let best = { x: pv.x, z: pv.z, a: 0 }, bd = -1;
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + Math.PI / 6, x = pv.x + Math.sin(a) * 1.35, z = pv.z + Math.cos(a) * 1.35;
      const d = taken.reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.z - z)), 99) + (Math.sin(a) * pv.x + Math.cos(a) * pv.z > 0 ? .5 : 0);
      if (d > bd) { bd = d; best = { x, z, a }; }
    }
    p.set(best.x, pv.y, best.z); walker.s.yaw = best.a; cam.tYaw = walker.s.yaw + Math.PI + .5;
  }
  walker.sit(a); sittingFor = 0; sitSince = performance.now(); pastime(a);
}
function pastime(a: Act) {
  if (screen !== 'walk' || walker.s.mode === 'boat') return;
  if (walker.s.mode !== 'sit') { sitDown(a); return; }
  walker.sit(a); actT = 0;
  setZither(a === 'zither');
  if (a === 'tea') sfx.pour();
  if (a === 'book') sfx.page();
  if (a === 'poem') showPoem(); else hidePoem();
  if (a === 'nap') toast('', '스르르 눈이 감긴다', 2400);
  document.querySelectorAll<HTMLButtonElement>('#acts button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.a === a)));
}
let sitSince = 0;
function standUp() { const sat = walker.s.mode === 'sit' && sitSince ? (performance.now() - sitSince) / 1000 : 0; sitSince = 0; walker.stand(); setZither(false); hidePoem(); if (sat > (companion?.shade ? 6 : 20) && screen === 'walk') guard(leaveTrace); }
let poemTO = 0;
/** copy out a classical 시조 stroke by stroke: each line (장) is a block, its two halves (구) never break inside */
function showPoem() {
  const p = walker.s.pos, nearWater = Math.abs(p.x - rx(p.z)) < 25 || Math.hypot((p.x - LAKE.x) / LAKE.rx, (p.z - LAKE.z) / LAKE.rz) < 1.6;
  const sj = pickPoem(season, hour, nearWater), el = $('#poemT'), src = $('#poemSrc'); el.innerHTML = ''; clearTimeout(poemTO);
  src.textContent = `— ${sj.by}${sj.title ? `, 「${sj.title}」` : ''}`; src.classList.remove('on');
  $('#poem').classList.add('on');
  const chars: HTMLElement[] = [];
  for (const line of sj.lines) {
    const jang = document.createElement('span'); jang.className = 'jang';
    line.split(' / ').forEach((half, h) => {
      if (h) jang.appendChild(document.createTextNode(' '));
      const gu = document.createElement('span'); gu.className = 'gu';
      for (const ch of half) { const c = document.createElement('i'); c.textContent = ch; gu.appendChild(c); if (ch !== ' ') chars.push(c); }
      jang.appendChild(gu);
    });
    el.appendChild(jang);
  }
  let k = 0; const next = () => { if (k >= chars.length) { src.classList.add('on'); return; } chars[k++].classList.add('on'); if (k % 3 === 1) sfx.brush(); poemTO = window.setTimeout(next, 220 + Math.random() * 140); };
  poemTO = window.setTimeout(next, 600);
}
function hidePoem() { clearTimeout(poemTO); $('#poem').classList.remove('on'); }

// ------------------------------------------------------------ greetings: 읍, a wave, a nod, and a few fixed phrases
function greet(k: number) { if (screen !== 'walk') return; walker.greet(EMOTES[k]); net.greet(k); }
function toggleGreet(v?: boolean) { const p = $('#greet'); p.hidden = v === undefined ? !p.hidden : !v; if (!p.hidden) { syncName(); $('#friendsPanel').hidden = true; ($('#toPubBtn') as HTMLButtonElement).hidden = !inFriend; } }
{
  const box = $('#greetPhrases');
  PHRASES.forEach((t, k) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = 'phrase'; b.dataset.k = String(k); b.textContent = t; box.appendChild(b); });
  if (!netAvailable) { $('#togetherRow').hidden = true; }
}

// ------------------------------------------------------------ what the action key does here
type Do = { label: string; run: () => void } | null;
function context(): Do {
  const p = walker.s.pos, m = walker.s.mode;
  if (m === 'boat') return { label: '배에서 내린다', run: () => { if (walker.land()) sfx.splash(); else toast('', '여기서는 내릴 곳이 없다', 1800); } };
  if (m === 'sit') return { label: '일어선다', run: standUp };
  const tn = traces3d.near(p), sn = shades.near(p);
  if (sn && (!tn || sn.d < Math.hypot(tn.pos.x - p.x, tn.pos.z - p.z))) return { label: `${sn.shade.nick} 님 곁에 앉는다`, run: () => sitBeside(sn.shade) };
  if (tn) return { label: isMe(tn.tr) ? '나의 흔적을 본다' : `${labelOf(tn.tr)} 님의 흔적을 본다`, run: () => openTrace(tn.tr) };
  const f = food.near(p);
  if (f && f.food) { const it = f.food; return { label: `${it.name}${it.obj} 주워 먹는다`, run: () => { food.eat(f); walker.eat(it.col); sfx.munch(); setTimeout(() => toast('', it.line, 3400), 600); } }; }
  if (walker.nearBoat()) return { label: '배에 오른다', run: () => { walker.board(); sfx.splash(); } };
  const pv = nearPav(p, 1.5); if (pv) return { label: '정자에 앉는다', run: () => sitDown() };
  if (Math.hypot(p.x - HUT.x, p.z - HUT.z) < 6) return { label: '툇마루에 앉는다', run: () => sitDown() };
  return { label: '앉아서 쉰다', run: () => sitDown() };
}
let act: Do = null;
function use() { if (screen === 'walk' && act) act.run(); }

// ------------------------------------------------------------ places
const PLACES: { name: string; x: number; z: number; r: number }[] = [
  ...PAVS.slice(0, OLD_PAVS).map(p => ({ name: p.name, x: p.x, z: p.z, r: 7 })),
  { name: '폭포', x: POOL.x, z: POOL.z + 4, r: 16 },
  { name: '대숲', x: GROVE.x, z: GROVE.z, r: GROVE.r },
  { name: '사슴 풀밭', x: MEADOW.x, z: MEADOW.z, r: 14 },
  { name: '꽃동산', x: FLOWER.x, z: FLOWER.z, r: FLOWER.r * .8 },
  { name: '들꽃 들판', x: FIELD.x, z: FIELD.z, r: FIELD.r },
  { name: '초당', x: HUT.x, z: HUT.z, r: 12 },
  { name: '호수', x: LAKE.x, z: LAKE.z, r: 30 },
  { name: '나무다리', x: rx(BRIDGE.z), z: BRIDGE.z, r: 8 },
  { name: '징검다리', x: rx(FORD.z), z: FORD.z, r: 7 },
  { name: '천년송', x: SPOT.pine.x, z: SPOT.pine.z, r: 10 },
  // (known to the server by number, 24 at most: new places only ever go at the end)
  ...PAVS.slice(OLD_PAVS).map(p => ({ name: p.name, x: p.x, z: p.z, r: 7 })),
  { name: '억새밭', x: SILVER.x, z: SILVER.z, r: SILVER.r * .9 },
  { name: '차밭', x: TEA.x, z: TEA.z, r: TEA.r * .95 },
  { name: '거울못', x: MIRROR.x, z: MIRROR.z, r: 34 },
];
function placeAt(p: THREE.Vector3) {
  const pl = PLACES.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r); if (pl) return pl;
  if (Math.hypot(p.x, p.z) > edgeR(Math.atan2(p.z, p.x)) - 14) return { name: '구름 바다', x: 0, z: 0, r: 0 };
  if (Math.hypot(p.x - TOWERS.x, p.z - TOWERS.z) < TOWERS.r + 4) return { name: '돌탑', x: TOWERS.x, z: TOWERS.z, r: TOWERS.r };
  return null;
}

// ------------------------------------------------------------ main loop
const clock = new THREE.Clock(), v3 = new THREE.Vector3(), camPos = new THREE.Vector3(), headV = new THREE.Vector3();
let isDark = false, lastSeason: Season | null = null, gust = 0;
const WHITE = new THREE.Color(1, 1, 1), WASH = new THREE.Color(0x9dbfc0); const feet: { x: number; y: number; z: number; h: number; w: number }[] = [];
/** One frame. Each part is guarded on its own, so a fault in one (sound, the network, an animal) can never stop the
 *  walker or freeze the picture: the rest of the frame still runs and the scene is always drawn. */
let faults = 0;
function guard(f: () => void) { try { f(); } catch (e) { if (faults++ < 5) console.error('와유:', e); report(e); } }
/** show the first few problems on screen, small, so a screenshot of a phone can tell us what went wrong */
const seenErr = new Set<string>();
function report(e: unknown) {
  const err = e as Error, msg = `${err?.name || 'Error'}: ${err?.message || String(e)}`.slice(0, 160);
  const at = (err?.stack || '').split('\n').find(l => /\.js|\.ts/.test(l))?.trim().replace(/^at\s+/, '').replace(/https?:\/\/[^ ]*\//, '').slice(0, 90) || '';
  const key = msg + at; if (seenErr.has(key) || seenErr.size > 3) return; seenErr.add(key);
  const box = document.getElementById('err'); if (!box) return;
  const line = document.createElement('div'); line.textContent = `⚠ ${msg}${at ? '  @ ' + at : ''}`; box.appendChild(line); box.hidden = false;
}
addEventListener('error', e => report((e as ErrorEvent).error || (e as ErrorEvent).message));
addEventListener('unhandledrejection', e => report((e as PromiseRejectionEvent).reason));
let lastDraw = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  // in battery-saving mode draw at most 30 times a second, 20 while sitting still
  if (quality === 'saver') { const gap = 1000 / (walker.s.mode === 'sit' ? 20 : 30) - 2; if (now - lastDraw < gap) return; lastDraw = now; }
  guard(tick);
  // during the test and its result a painting covers the highland: nothing to draw behind it
  if ((screen !== 'quiz' && screen !== 'result') || previewShot) guard(() => post.render(scene, camera));
  if (pendingPhoto) { pendingPhoto = false; guard(photo); }
}
let tickCount = 0, lastIx = 0, lastIz = 0;
function tick() {
  tickCount++;
  const dt = Math.min(clock.getDelta(), 1 / 20); tNow += dt; U.time.value = tNow;
  const walking = screen === 'walk';
  if (lastSeason !== season) { setSeason(season); lastSeason = season; }
  // time flows; sitting lets it run faster, a nap faster still
  const sit = walker.s.mode === 'sit', nap = sit && walker.s.act === 'nap';
  if (walking && flow) hour = (hour + dt * flow * (nap ? 30 : sit ? 6 : 1) / 60 * (24 / 18)) % 24;   // ~18 minutes a day
  if (walking && sit) { sittingFor += dt; actT += dt; } else sittingFor = 0;
  if (sit && walker.s.act === 'book' && actT > 9) { actT = 0; sfx.page(); }
  if (sit && walker.s.act === 'tea' && actT > 7) { actT = 0; }
  // input
  let ix = 0, iz = 0;
  if (walking) {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (joy.on) { ix += joy.dx; iz -= joy.dy; }
    if ((ix || iz) && walker.s.mode === 'sit' && sittingFor > .4) standUp();
  }
  lastIx = ix; lastIz = iz;
  if (walking && joy.on && Math.hypot(joy.dx, joy.dy) > .3 && !save.moved) { save.moved = true; store(); const h = $('#walkHint'); h.classList.remove('on'); setTimeout(() => { h.hidden = true; }, 1300); }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (joy.on && Math.hypot(joy.dx, joy.dy) > 1.05);
  const step = walker.update(dt, walker.s.mode === 'sit' ? 0 : ix, walker.s.mode === 'sit' ? 0 : iz, run, cam.yaw, tNow);
  if (step.stepped) sfx.step(step.surface, season === 'winter');
  if (walker.s.mode === 'boat' && Math.abs(walker.s.boatV) > .5 && Math.sin(walker.s.phase * 2.2) > .98) sfx.oar();
  const p = walker.s.pos;
  // never let a bad number freeze the walk: put the walker (or the camera) back somewhere sane
  if (!Number.isFinite(p.x + p.y + p.z + walker.s.yaw)) { homeSpot(); cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; }
  if (!Number.isFinite(cam.yaw + cam.tYaw + cam.pitch + cam.tPitch + cam.dist + cam.tDist)) { cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; cam.tPitch = cam.pitch = .3; cam.tDist = cam.dist = 9 * FIG.cam; }

  // ---- camera: follows behind; drifts back behind the walker when left alone; sitting pulls out wide and turns slowly
  const idle = tNow - cam.lastTouch > 2.5;
  if (camera.view && screen !== 'result') camera.clearViewOffset();
  // a drag or a pinch stops the glide where it is, and the eye turns from there
  if (glide.k < 1 && screen === 'walk' && cam.lastTouch > glide.t) {
    const d = camera.getWorldDirection(headV), by = cam.tYaw - glide.yaw; cam.yaw = Math.atan2(-d.x, -d.z); cam.tYaw = cam.yaw + by; cam.pitch = cam.tPitch = clamp(Math.asin(-d.y), -.05, 1.25);
    cam.target.copy(d).multiplyScalar(cam.dist).add(camera.position); cam.ease = 0; camBlend = 0; glide.k = 1;
  }
  if (opening && (screen === 'title' || screen === 'walk')) holdOpening(opening);
  else if (screen === 'result' && resultSpot) {
    // the walker in the type's clothes, in the type's landscape, slowly circled; the picture is lifted so they stand
    // above the card (which covers the lower part of the screen)
    cam.orbit += dt * .05; cam.target.set(resultSpot.x, floorY(resultSpot.x, resultSpot.z) + FIG.head - .15, resultSpot.z);
    const R = (innerWidth < innerHeight ? 7.5 : 9) * FIG.cam * (previewShot ? .72 : 1);
    camPos.set(resultSpot.x + Math.sin(cam.orbit + walker.s.yaw) * R, cam.target.y + (1.6 + Math.sin(cam.orbit * .6) * .5) * FIG.cam, resultSpot.z + Math.cos(cam.orbit + walker.s.yaw) * R);
    // the card covers the lower screen, so the picture is lifted; a link preview has its words on the left, so there the
    // walker stands in the right third instead
    const lift = previewShot ? Math.round(innerHeight * .06 * DPR) : Math.round(innerHeight * (innerWidth < innerHeight ? .3 : .18) * DPR);
    const side = previewShot ? -Math.round(innerWidth * .2 * DPR) : 0;
    if (camera.view?.offsetY !== lift || camera.view?.offsetX !== side) camera.setViewOffset(innerWidth * DPR, innerHeight * DPR, side, lift, innerWidth * DPR, innerHeight * DPR);
    const gy = Math.max(floorY(camPos.x, camPos.z), WATER_Y) + 1.5; if (camPos.y < gy) camPos.y = gy;
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 2)); camera.lookAt(cam.target);
  } else if (screen === 'title' || screen === 'quiz') {
    cam.orbit += dt * .025; cam.target.set(0, 4, 10); camPos.set(Math.sin(cam.orbit) * 150, 46 + Math.sin(cam.orbit * .7) * 8, 10 + Math.cos(cam.orbit) * 150);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 1.5)); camera.lookAt(cam.target);
    cam.yaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z); cam.tYaw = cam.yaw;
  } else {
    if (walker.s.mode === 'sit' || (walker.s.mode === 'boat' && !ix && !iz)) { if (idle) { cam.tYaw += dt * .04; cam.tDist = damp(cam.tDist, (nap ? 22 : 15) * FIG.cam, .3, dt); cam.tPitch = damp(cam.tPitch, nap ? .35 : .14, .3, dt); } }
    else if (idle && (ix || iz) && Math.abs(iz) > .2) cam.tYaw += angDiff(cam.tYaw, walker.s.yaw + Math.PI) * dt * .6;
    cam.yaw = damp(cam.yaw, cam.tYaw, 6, dt); cam.pitch = damp(cam.pitch, cam.tPitch, 6, dt); cam.dist = damp(cam.dist, cam.tDist, 4, dt);
    headV.set(p.x, p.y + FIG.head - walker.s.sitK * FIG.sitDrop, p.z);
    cam.ease = Math.min(1, cam.ease + dt * .5); cam.target.lerp(headV, 1 - Math.exp(-dt * (1.2 + cam.ease * 6.8)));   // (eased in when the glide is cut short)
    // keep the line of sight above the ground: if a slope is in the way, look over it from higher up, and only then come in closer
    let lift = 0; while (lift < .9 && sight(cam.pitch + lift) * cam.dist < Math.min(cam.dist, 4.5) - .01) lift += .1;
    cam.lift = damp(cam.lift, lift, 3, dt);
    const clear = sight(cam.pitch + cam.lift); if (clear < 1) camPos.lerp(cam.target, 1 - Math.max(clear, Math.min(1, 2.5 / cam.dist)));
    const gy = Math.max(floorY(camPos.x, camPos.z), WATER_Y) + .7; if (camPos.y < gy) camPos.y = gy;
    camBlend = Math.min(1, camBlend + dt * .45);
    if (glide.k < 1) { glide.k = Math.min(1, glide.k + dt / glide.dur); const k = smooth(0, 1, glide.k); camera.position.lerpVectors(glide.pos, camPos, k); camera.lookAt(headV.lerpVectors(glide.look, cam.target, k)); camBlend = 1; }
    else { camera.position.lerp(camPos, 1 - Math.exp(-dt * (1.2 + camBlend * camBlend * 60))); camera.lookAt(cam.target); }
  }

  // ---- the air
  const nightK = sky.st.night, dark = nightK > .45; if (dark !== isDark) { isDark = dark; app.classList.toggle('dark', dark); }
  const baseWind = weather === 'rain' ? .75 : weather === 'snow' ? .5 : weather === 'mist' ? .15 : weather === 'cloudy' ? .45 : .3;
  gust = Math.max(0, Math.sin(tNow * .13) * Math.sin(tNow * .31 + 1.3)) * .9;
  U.wind.value = damp(U.wind.value, baseWind + gust * .6, 1.5, dt);
  U.snow.value = damp(U.snow.value, season === 'winter' ? .9 : weather === 'snow' ? .7 : 0, .3, dt);
  sky.update(hour, weather, p, camera.position, dt);
  flora.setTint(sky.st.tint);
  // the land is finished as one goes: what is near first, a little in each frame
  { const save = quality === 'saver', q = screen === 'title' && !opening ? camera.position : p; world.ground.follow(q.x, q.z, 24, save ? 150 : 260); flora.follow(p.x, p.z); growTick(tickCount < 4 ? 0 : dt > .05 ? 1.5 : save ? 3 : 4); }
  light.update(dt, sky.st.to, sky.st.lit, sky.st.warm, nightK, p);
  feet.length = 0; if (walker.s.mode !== 'boat') feet.push({ x: p.x, y: p.y, z: p.z, h: FIG.tag - walker.s.sitK * .45, w: .95 }); for (const o of net.positions()) feet.push({ x: o.x, y: o.y, z: o.z, h: FIG.tag, w: .95 }); life.standing(feet); light.feet(feet, camera.position);
  const L = sky.st.light;
  const wu = world.water.uniforms; wu.uLight.value = .35 + L * .7; wu.uSky.value.copy(sky.st.fog); sky.reflect(renderer, tNow); wu.uPan.value = sky.mirror; wu.uGlow.value.copy(sky.glow); wu.uSun.value.copy(sky.st.to).setY(sky.st.to.y * .35).normalize(); mirrorU.uTint.value.copy(sky.st.tint); mirrorU.uWash.value.copy(sky.hor).lerp(WASH, .45).multiplyScalar(.35 + L * .6); mirrorU.uFogR.value.set(sky.fog.near, sky.fog.far);
  (world.fall.uniforms.uLight as any).value = .45 + L * .6;
  const dawn = smooth(4, 5.5, hour) * (1 - smooth(7.5, 9.5, hour));
  world.mist.forEach((m, i) => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uOp.value = m.userData.base * clamp(sky.st.mist + dawn * .9 - i * .1, 0, 1.6) * .7; u.uCol.value.copy(sky.st.fog).lerp(WHITE, .35 * (1 - nightK)); u.uOff.value.set(tNow * .006 * (i + 1), tNow * .004); });
  world.clouds.forEach(m => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uCol.value.copy(sky.st.fog).lerp(WHITE, .45 * (1 - nightK)); u.uShade.value.copy(sky.st.fog).multiplyScalar(.82); });
  fx.target.rain = weather === 'rain' ? 1 : 0; fx.target.snow = weather === 'snow' ? 1 : 0;
  fx.target.petals = season === 'spring' && weather !== 'rain' ? .55 : 0; fx.target.leaves = season === 'autumn' && weather !== 'snow' ? .45 : 0;
  fx.target.flies = season === 'summer' && weather !== 'rain' ? nightK : 0;
  fx.update(camera.position, dt, sky.st.fog, sky.fog.far, L);
  { const pu = post.mat.uniforms; pu.uNight.value = nightK; pu.uLine.value = [.45, 1, 1.3][save.line] ?? 1; pu.uPg.value = [.6, .78, .98][save.line] ?? .78; pu.uFade.value = nap ? .12 * Math.min(1, actT / 3) : 0; }

  // ---- creatures, food
  let ev: string[] = []; guard(() => { ev = life.update(dt, tNow, p, walking && walker.s.running, nightK, weather !== 'rain' && weather !== 'snow', season); });
  if (walking) for (const e of ev) if (e === 'crane-fly') { sfx.flutter(); setTimeout(() => sfx.crane(), 500); }
  guard(() => food.update(dt, tNow));
  guard(() => net.update(dt, tNow, walker.s, camera, innerWidth, innerHeight, screen === 'walk'));
  guard(() => together(dt));
  guard(() => traceTick(walking));
  guard(() => shadeTick(dt, walking)); replyTick();
  // pavilions where someone sits (anyone, me included) light a lantern and send up tea smoke
  guard(() => beacons.update(dt, tNow, walker.s.mode === 'sit' ? [...net.sitters(), walker.s.pos] : net.sitters(), sky.st.light, nightK, U.wind.value, camera.position));

  // a small ad while resting, out of the way of any open panel
  restAd(walking && walker.s.mode === 'sit' && sittingFor > 4 && !app.classList.contains('bare') && !document.querySelector('#timePanel:not([hidden]),#greet:not([hidden]),#friendsPanel:not([hidden]),#traceCard:not([hidden]),#askName:not([hidden])'));
  if (walking) {
    // place names as you arrive
    const pl = placeAt(p), nm = pl ? pl.name : '';
    if (nm !== placeName) { placeName = nm; if (pl && tNow > hushPlace) toast('', pl.name, 2600); $('#place').textContent = nm; }
    act = context(); const pr = $('#prompt'); $('#promptT').textContent = act ? act.label : ''; pr.classList.toggle('off', !act);
    $('#acts').classList.toggle('on', walker.s.mode === 'sit');
    $('#whenS').textContent = SEASON_K[season]; $('#whenT').textContent = hourName(hour);
    if (!$('#timePanel').hidden) { ($('#hour') as HTMLInputElement).value = String(hour); $('#hourOut').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`; }
    if (tNow > 45) $('#keys').classList.add('gone');
    saveT += dt; if (saveT > 5) { saveT = 0; store(); }
  }

  // ---- sound follows the place
  const rd = Math.abs(p.x - rx(p.z)) - rw(p.z), riverK = p.z < 60 && p.z > -95 ? clamp(1 - rd / 26, 0, 1) : 0;
  const lakeK = clamp(1 - (Math.hypot((p.x - LAKE.x) / LAKE.rx, (p.z - LAKE.z) / LAKE.rz) - 1) * 2.5, 0, .35);
  const pondK = clamp(1 - (mirrorE(p.x, p.z) - 1) * 2.5, 0, .22);
  const fallK = Math.pow(clamp(1 - Math.hypot(p.x - POOL.x, p.z - POOL.z) / 70, 0, 1), 1.6);
  const edgeK = smooth(-40, -5, Math.hypot(p.x, p.z) - edgeR(Math.atan2(p.z, p.x)));
  guard(() => ambience({ wind: clamp(U.wind.value + edgeK * .5, 0, 1.4), river: Math.max(riverK, lakeK, pondK), fall: fallK, rain: weather === 'rain' ? 1 : 0, night: nightK,
    birds: (1 - nightK) * (weather === 'rain' ? .1 : weather === 'snow' ? .2 : 1) * (season === 'winter' ? .35 : 1) * smooth(4.8, 6, hour),
    insects: nightK * (season === 'summer' ? 1 : season === 'autumn' ? .9 : season === 'spring' ? .35 : 0) * (weather === 'rain' ? .2 : 1) }));

  // ---- foliage between camera and walker opens a round window
  v3.copy(p).setY(p.y + 1).project(camera);
  U.pScreen.value.set((v3.x * .5 + .5) * U.res.value.x, (v3.y * .5 + .5) * U.res.value.y); U.pDepth.value = camera.position.distanceTo(p);

}

// ------------------------------------------------------------ pictures
/** a picture with a 화제 (title line) and the seal, saved as PNG */
function photo() {
  sfx.shutter();
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d')!;
  g.drawImage(cv, 0, 0);
  const withWho = companion ? `${companion.nick}님과함께` : '';
  void fontsFor(`${SEASON_K[season]}${hourName(hour)}${placeName}臥遊${withWho}`).then(() => finishPhoto(c, g, withWho));
}
function finishPhoto(c: HTMLCanvasElement, g: CanvasRenderingContext2D, withWho = '') {
  const s = c.height / 900, x = c.width - 70 * s, title = `${SEASON_K[season]} ${hourName(hour)}${placeName ? ' ' + placeName : ''}`.replace(/ /g, '');
  g.fillStyle = 'rgba(27,24,32,.82)'; g.font = `${46 * s}px "Nanum Brush Script", serif`; g.textAlign = 'center';
  [...title].forEach((ch, i) => g.fillText(ch, x, 90 * s + i * 46 * s));
  // sitting with a friend: a second, smaller column beside the title, "OO님과 함께"
  if (withWho) { g.font = `${34 * s}px "Nanum Brush Script", serif`; [...withWho].forEach((ch, i) => g.fillText(ch, x - 50 * s, 104 * s + i * 34 * s)); }
  const sy = 90 * s + title.length * 46 * s + 10 * s;
  g.fillStyle = '#b3262b'; g.fillRect(x - 22 * s, sy, 44 * s, 76 * s);
  g.fillStyle = '#f2ead6'; g.font = `700 ${30 * s}px "Gowun Batang", serif`; g.fillText('臥', x, sy + 32 * s); g.fillText('遊', x, sy + 66 * s);
  const kept = savePicture(c, `와유-${SEASON_K[season]}-${Date.now()}`);
  $('#app').animate([{ background: 'rgba(255,255,255,.6)' }, { background: 'transparent' }], { duration: 400 });
  if (kept) toast('', withWho ? '함께 그림으로 남겼다' : '그림으로 남겼다', 1800);
}

/** the usual starting place: on the lake path, facing north up the stream */
function homeSpot() {
  let sx = 12, sz = 44; for (let r = 0; r < 30 && !walkable(sx, sz); r++) sx += 1;
  walker.s.mode = 'walk'; walker.s.pos.set(sx, floorY(sx, sz), sz); walker.s.yaw = Math.PI; walker.s.vel = 0;
}
// ------------------------------------------------------------ 나의 쉼 유형, invitations, walking with friends
const invite: Invite | null = readInvite();
if (invite) { rememberFriend(invite); net.relabel(); }
let resultType: WType | null = null, resultSpot: { x: number; z: number } | null = null, resultPair: Pair | null = null;
whenFriendRoomFull(() => { inFriend = ''; toast('', '벗의 고원이 가득 차서 모두의 고원으로 왔다', 3000); });

// ------------------------------------------------------------ friends: whose highlands I hold links to, who is there now, who came by
// I walk on the public highland; the friends' highlands (mine, and those whose links I opened) are only listened to.
// When a friend is about, a notice offers to go to them; whoever opens a link while its friend is about goes straight there.
let inFriend = '', pendingJoin = '', aloneT = 0;
const presence = new Map<string, Who[]>(), notified = new Set<string>();
const keyOf = (x: { na: number; nb: number; ty: number }) => `${x.na}.${x.nb}.${x.ty}`;
const same = (a: { na: number; nb: number; ty: number }, b: { na: number; nb: number; ty: number }) => a.na === b.na && a.nb === b.nb && a.ty === b.ty;
function labelOf(x: { na: number; nb: number; ty: number }) { return nameOf(x.na, x.nb, x.ty) || nickName(x.na, x.nb); }
function isFriendWho(na: number, nb: number, ty: number) {
  const x = { na, nb, ty };
  return !!nameOf(na, nb, ty) || known.some(k => same(k, x)) || save.visits.some(v => same(v, x)) || [...presence.values()].some(l => l.some(w => same(w, x)));
}
net.setOwn(save.code); net.friendIf(isFriendWho);
const watch = buildWatch(LOOK, onHere, onLog);
watch.set([save.code, ...save.friends], save.code);
function bumpFriend(code: string) {
  if (!/^[a-z0-9]{4,8}$/.test(code) || code === save.code) return;
  save.friends = [code, ...save.friends.filter(c => c !== code)].slice(0, 3); store();
  watch.set([save.code, ...save.friends], save.code);
}
const hostName = (code: string) => invite && invite.code === code ? callName(invite) : '벗';
function onHere(code: string, who: Who[], mine: number) {
  if (!mine) return;   // a closed socket says nothing about who is there
  const others = who.filter(x => x.id !== mine && !(x.w === 0 && inFriend === code && x.id === net.myId) && !same(x, LOOK as { na: number; nb: number; ty: number }));
  const list = [...new Map(others.map(x => [keyOf(x), x])).values()];   // walking there and holding the link: once
  const before = presence.get(code) || [];
  presence.set(code, list);
  if (pendingJoin === code && screen === 'walk') {
    pendingJoin = '';
    if (list.length) joinFriend(code, true);
    else if (hostShade()) toast('', `${hostName(code)} 님은 지금 없지만, 먹그림이 곁에 앉아 있어요`, 5200);
    else toast('', `${hostName(code)} 님은 지금 고원에 없어요 · 오면 알려 드릴게요`, 4200);
    return;
  }
  if (inFriend === code || screen !== 'walk') return;
  const fresh = list.filter(x => !before.some(b => same(b, x)));
  // a moment later, for those still about and not already walking right here with me
  if (fresh.length) setTimeout(() => {
    const still = fresh.filter(x => (presence.get(code) || []).some(y => same(x, y)) && !net.list().some(o => same(o, x)));
    if (!still.length || screen !== 'walk' || inFriend === code) return;
    still.forEach(x => notified.add(keyOf(x)));
    notice('벗', `${labelOf(still[0])} 님${still.length > 1 ? ` 외 ${still.length - 1}명` : ''}이 고원에 있어요`, '곁으로 가기', () => goToFriend(code), 40000, 2); sfx.bell();
  }, 1500);
  if (!$('#friendsPanel').hidden) renderFriends();
}
function onLog(code: string, visits: Visit[]) {
  if (code !== save.code) return;
  const ok = visits.filter(v => v && [v.na, v.nb, v.ty, v.first, v.t].every(Number.isFinite) && !same(v, LOOK as { na: number; nb: number; ty: number }));
  const map = new Map(save.visits.map(v => [keyOf(v), v])); for (const v of ok) map.set(keyOf(v), v);
  save.visits = [...map.values()].sort((a, b) => b.t - a.t).slice(0, 40);
  const newOnes = ok.filter(v => v.first > save.seenLog).sort((a, b) => b.first - a.first);
  if (newOnes.length) {
    save.seenLog = Math.max(...ok.map(v => v.first));
    // (those who already got an "is here" notice are not told twice)
    setTimeout(() => {
      const fresh = newOnes.filter(v => !notified.has(keyOf(v))), near = fresh.some(v => net.list().some(o => same(o, v)));
      const seen = !near && fresh.find(v => v.ty >= 0);
      if (seen) { refreshShades(); notice('방문', `${labelOf(seen)} 님${fresh.length > 1 ? ` 외 ${fresh.length - 1}명` : ''}이 다녀갔어요 · 먹그림이 고원에 앉아 있어요`, '보러 가기', () => { const s = shades.get(seen.na, seen.nb); if (s) goToShade(s); else openFriends(); }, 25000, 1); }
      else if (fresh.length) notice('방문', `${labelOf(fresh[0])} 님${fresh.length > 1 ? ` 외 ${fresh.length - 1}명` : ''}이 다녀갔어요${near ? ' · 지금 곁에 있어요' : ''}`, '벗 목록', openFriends, 25000, 1);
    }, 2500);
  }
  store();
}
net.whenLog(onLog);
net.whenJoin(o => {
  if (screen !== 'walk' || !(inFriend || isFriendWho(o.na, o.nb, o.ty))) return;
  toast('', `${o.nick} 님이 왔다`, 2600); sfx.bell();
});
/** to a friend on one of my friends' highlands: if they are right here already, just walk over; else go there */
function goToFriend(code: string) {
  if (screen !== 'walk') return;
  const want = presence.get(code) || [];
  const here = net.list().filter(o => want.some(w => same(w, o)));
  if (here.length) { const o = placeNear(here.map(h => ({ x: h.pos.x, z: h.pos.z, ...h }))); if (o) toast('', `${o.nick} 님 곁으로`, 2200); return; }
  joinFriend(code);
}
function joinFriend(code: string, quiet = false) {
  if (!netAvailable) { toast('', '함께 걷기를 쓸 수 없어요', 2200); return; }
  inFriend = code; aloneT = 0; bumpFriend(code);
  if (walker.s.mode === 'sit') standUp();
  arriveUntil = performance.now() + 8000; arriveFrom.copy(walker.s.pos);
  save.together = true; net.setEnabled(true); net.setRoom('f-' + code); watch.setOn(true); syncPanel();
  if (!quiet) toast('', '벗의 고원으로', 2000);
}
function leaveFriend(msg = '') { inFriend = ''; aloneT = 0; net.setRoom(1); syncPanel(); if (msg) toast('', msg, 3200); }
/** 벗 곁으로: the nearest friend on this highland, else one who is about on a friends' highland */
function toFriend() {
  const mine = net.list().filter(o => inFriend || isFriendWho(o.na, o.nb, o.ty));
  if (mine.length) { mine.sort((a, b) => a.pos.distanceTo(walker.s.pos) - b.pos.distanceTo(walker.s.pos)); const o = placeNear([{ x: mine[0].pos.x, z: mine[0].pos.z, ...mine[0] }]); if (o) toast('', `${o.nick} 님 곁으로`, 2200); return; }
  for (const [code, list] of presence) if (list.length) { goToFriend(code); return; }
  // nobody at this hour: the painting of whoever was here last
  const s = shades.list()[0]; if (s) { goToShade(s); return; }
  toast('', '아직 아는 벗이 없어요 · 링크를 보내면 벗의 먹그림이 생겨요', 3200);
}

// ---- a notice with one thing to do (a friend is about, someone came by, sitting together)
// one at a time: a lesser notice waits for the one showing (a friend about outranks who came by)
let noticeAct: (() => void) | null = null, noticeTO = 0, noticePrio = 0;
const noticeQ: [string, string, string, () => void, number, number][] = [];
/** k: the one word that heads it (벗 a friend is about, 방문 came by, 흔적 a trace, 답례 an answer...) */
function notice(k: string, text: string, label: string, act: () => void, ms = 12000, prio = 1) {
  if (noticeAct && prio < noticePrio) { noticeQ.push([k, text, label, act, ms, prio]); return; }
  $('#noticeK').textContent = k; $('#noticeT').textContent = text; $('#noticeGo').textContent = label; noticeAct = act; noticePrio = prio;
  const n = $('#notice'); n.hidden = false; requestAnimationFrame(() => n.classList.add('on'));
  clearTimeout(noticeTO); noticeTO = window.setTimeout(hideNotice, ms);
}
function hideNotice() {
  const n = $('#notice'); n.classList.remove('on'); noticeAct = null; noticePrio = 0; clearTimeout(noticeTO);
  setTimeout(() => { if (!n.classList.contains('on')) n.hidden = true; const q = noticeQ.shift(); if (q) notice(...q); }, 700);
}
$('#noticeGo').addEventListener('click', () => { const f = noticeAct; hideNotice(); f?.(); });
$('#noticeX').addEventListener('click', hideNotice);

// ---- 벗 목록: friends from links I opened and those who came through mine, with how we suit and where we meet
function openFriends() { if (screen !== 'walk') return; $('#timePanel').hidden = true; toggleGreet(false); syncName(); renderFriends(); $('#friendsPanel').hidden = false; panelAd('adFriends'); }
function renderFriends() {
  const me = TYPES[save.type];
  $('#fMe').textContent = me ? `나의 쉼 유형 · ${me.name}` : '나의 쉼 유형을 알아보면 벗과의 궁합이 나와요';
  const rows = new Map<string, { na: number; nb: number; ty: number; t: number }>();
  for (const k of known) rows.set(keyOf(k), { na: k.na, nb: k.nb, ty: k.ty, t: 0 });
  for (const v of save.visits) rows.set(keyOf(v), { na: v.na, nb: v.nb, ty: v.ty, t: v.t });
  const here = net.list(), aboutCode = (x: { na: number; nb: number; ty: number }) => [...presence].find(([, l]) => l.some(w => same(w, x)))?.[0];
  const online = (x: { na: number; nb: number; ty: number }) => here.some(o => same(o, x)) || !!aboutCode(x);
  const list = [...rows.values()].sort((a, b) => Number(online(b)) - Number(online(a)) || b.t - a.t);
  const box = $('#fList'); box.innerHTML = '';
  if (!list.length) { const p = document.createElement('p'); p.className = 'fempty'; p.textContent = '아직 벗이 없어요. 링크를 보내 벗을 불러 보세요. 다녀간 벗은 여기 모이고, 없을 때에도 먹그림으로 고원에 앉아 있어요.'; box.appendChild(p); return; }
  const el = (parent: HTMLElement, tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.appendChild(e); return e; };
  for (const r of list) {
    const row = el(box, 'div', 'frow'), ft = TYPES[r.ty];
    const who = el(row, 'div', 'fwho'); el(who, 'b', '', labelOf(r)); if (ft) el(who, 'small', '', ft.name);
    if (online(r)) el(who, 'em', 'fon', '● 고원에 있어요'); else if (r.t) el(who, 'em', '', agoK(r.t) + ' 다녀감');
    let meet: Meet | null = null;
    if (me && ft) {
      const c = compat(me, ft); meet = c.meet;
      const pr = el(row, 'div', 'fpair'); el(pr, 'span', 'stars', '●'.repeat(c.tier + 1) + '○'.repeat(4 - c.tier)); el(pr, 'b', '', c.title);
      el(row, 'p', 'fwhy', c.text);
      el(row, 'p', 'fmeet', `둘이 만나는 풍경 · ${c.meet.name}`);
    } else el(row, 'p', 'fwhy', !ft ? '아직 유형을 모르는 벗이에요' : '내 유형을 알아보면 궁합과 둘이 만나는 풍경이 나와요');
    const bt = el(row, 'div', 'fbtns');
    if (online(r)) { const b = el(bt, 'button', 'go3', '곁으로 가기') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { $('#friendsPanel').hidden = true; const o = here.find(h => same(h, r)); if (o) { placeNear([{ x: o.pos.x, z: o.pos.z }]); toast('', `${labelOf(r)} 님 곁으로`, 2200); } else { const c = aboutCode(r); if (c) goToFriend(c); } }; }
    const shade = online(r) ? null : shades.get(r.na, r.nb);
    if (shade && shade.ty === r.ty) { const b = el(bt, 'button', 'go3', '먹그림 곁으로') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { $('#friendsPanel').hidden = true; goToShade(shade); }; }
    const theirs = [...trMap.values()].filter(t => same(t, r)).sort((a, b) => b.t - a.t)[0];
    if (theirs && !shade) { const b = el(bt, 'button', 'ghost2', '흔적 보러 가기') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { $('#friendsPanel').hidden = true; goToTrace(theirs); }; }
    if (meet) { const m = meet, b = el(bt, 'button', 'ghost2', '이 풍경 걷기') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { $('#friendsPanel').hidden = true; walkMeet(m, r); }; }
    if (!nameOf(r.na, r.nb, r.ty)) { const b = el(bt, 'button', 'ghost2', '이름 붙이기') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { const n = cleanName(prompt('이 벗을 뭐라고 부를까요? (내 화면에만 보여요)') || ''); if (n) { knowAs(r.na, r.nb, r.ty, n); net.relabel(); refreshShades(); renderFriends(); } }; }
  }
}
const agoK = (t: number) => { const m = (Date.now() - t) / 6e4; return m < 60 ? '방금' : m < 60 * 24 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };

// ---- 자취: getting up after a while sitting leaves my type's trace at the nearest named place, for my friends to find
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const ACT_DONE = ['여기 앉아 풍경을 바라봤어요', '여기 앉아 차를 마셨어요', '여기 앉아 거문고를 탔어요', '여기 앉아 시를 읊었어요', '여기 앉아 책을 읽었어요', '여기서 낮잠을 잤어요'];
const traces3d = buildTraces(scene, PLACES, (x, z) => walker.free(x, z));
const trMap = new Map<string, Trace>();
const isMe = (x: { na: number; nb: number; ty: number }) => same(x, { na: LOOK.na, nb: LOOK.nb, ty: LOOK.ty ?? -1 });
const trSeenKey = (t: Trace) => `${traceKey(t)}@${t.t}`;
const trLit = (t: Trace) => !isMe(t) && !save.trSeen.includes(trSeenKey(t));
const okTrace = (t: any): t is Trace => !!t && ['na', 'nb', 'ty', 'pl', 'a', 'k', 's', 'h', 't', 'rn', 'rb', 'rt'].every(k => Number.isFinite(t[k])) && !!PLACES[t.pl];
let trNoticeTO = 0;
watch.whenTraces((_code, list) => {
  let changed = false;
  for (const t of list) { if (!okTrace(t)) continue; const k = traceKey(t), old = trMap.get(k); if (!old || old.t < t.t) { trMap.set(k, t); changed = true; } }
  if (!changed) return;
  traces3d.set([...trMap.values()], trLit);
  clearTimeout(trNoticeTO); trNoticeTO = window.setTimeout(traceNotices, 2500);
  if (!$('#friendsPanel').hidden) renderFriends();
});
/** new traces from friends since I last heard: one quiet notice (answers to my own traces first) */
function traceNotices() {
  if (screen !== 'walk') { trNoticeTO = window.setTimeout(traceNotices, 3000); return; }
  const fresh = [...trMap.values()].filter(t => !isMe(t) && t.t > save.seenTraceT).sort((a, b) => b.t - a.t);
  if (!fresh.length) return;
  save.seenTraceT = Math.max(...fresh.map(t => t.t)); store();
  const answers = fresh.filter(t => t.rn >= 0 && isMe({ na: t.rn, nb: t.rb, ty: t.rt }));
  if (answers.length) { const r = answers[0]; notice('답례', `${labelOf(r)} 님이 ${PLACES[r.pl].name}에서 내 곁에 머물다 갔어요${r.k >= 0 && NOTES[r.k] ? ` · “${NOTES[r.k]}”` : ''}`, '보러 가기', () => goToTrace(r), 30000, 1); }
  const rest = fresh.filter(t => !answers.includes(t));
  if (rest.length) { const t = rest[0]; notice('흔적', rest.length > 1 ? `벗의 흔적 ${rest.length}개가 고원에 남아 있어요` : `${labelOf(t)} 님의 흔적이 ${PLACES[t.pl].name}에 남아 있어요`, '보러 가기', () => goToTrace(t), 30000, 1); }
}
function postTrace(pl: number, a: number, k: number, re: [number, number, number] = [-1, -1, -1]) {
  if (!netAvailable || !save.together) { toast('', '함께 걷기를 켜 두어야 흔적이 벗에게 닿아요', 2800); return false; }
  watch.setOn(true);
  watch.trace({ pl, a, k, s: Math.max(0, SEASONS.indexOf(season)), h: Math.round(hour * 10) / 10, re });
  return true;
}
const leftHere = new Set<number>();
function leaveTrace() {
  if (!netAvailable || !save.together) return;
  const p = walker.s.pos; let best = -1, bd = 1e9;
  PLACES.forEach((q, i) => { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < q.r + 12 && d < bd) { bd = d; best = i; } });
  if (best < 0) return;
  const a = Math.max(0, ACTS.indexOf(walker.s.act)), beside = companion?.shade;
  if (!postTrace(best, a, -1, beside ? [beside.na, beside.nb, beside.ty] : undefined)) return;
  if (beside) { toast(traceKind(LOOK.ty ?? -1).seal, `${beside.nick} 님에게 곁에 앉았다 갔다고 전할게요`, 3200); return; }
  if (!leftHere.has(best)) {
    leftHere.add(best); const kind = traceKind(LOOK.ty ?? -1), pl = best;
    notice(kind.seal, `${PLACES[pl].name}에 ${eul(kind.name)} 남겼어요 · 벗이 지나가다 볼 거예요`, '쪽지 붙이기', () => openTrace(trMap.get(traceKey({ na: LOOK.na, nb: LOOK.nb, ty: LOOK.ty ?? -1, pl })) || mineAt(pl, a)), 12000, 1);
  }
}
const mineAt = (pl: number, a: number): Trace => ({ na: LOOK.na, nb: LOOK.nb, ty: LOOK.ty ?? -1, pl, a, k: -1, s: Math.max(0, SEASONS.indexOf(season)), h: hour, t: Date.now(), rn: -1, rb: -1, rt: -1 });
/** go and stand by a trace */
function goToTrace(t: Trace) {
  if (screen !== 'walk') return;
  const pos = traces3d.posOf(t); if (!pos) return;
  $('#friendsPanel').hidden = true; $('#traceCard').hidden = true;
  if (walker.s.mode === 'sit') standUp();
  if (walker.s.mode !== 'walk') return;
  // a step or two from it, facing it, close enough to look at it straight away
  let o: { x: number; z: number } | null = null;
  for (const r of [1.6, 2, 2.6, 3.4, 4.5]) { for (let k = 0; k < 12 && !o; k++) { const a = k / 12 * Math.PI * 2, x = pos.x + Math.sin(a) * r, z = pos.z + Math.cos(a) * r; if (walkable(x, z) && walker.free(x, z)) { o = { x, z }; walker.s.pos.set(x, floorY(x, z), z); walker.s.vel = 0; camBlend = 0; } } if (o) break; }
  if (!o) o = placeNear([{ x: pos.x, z: pos.z }]);
  if (o) { walker.s.yaw = Math.atan2(pos.x - walker.s.pos.x, pos.z - walker.s.pos.z); cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; toast(PLACES[t.pl].name, isMe(t) ? '나의 흔적' : `${labelOf(t)} 님의 흔적`, 2400); }
}
/** a trace up close: whose, when, doing what, the note; answer it (a friend's) or pin a note (my own) */
let cardTr: Trace | null = null;
function openTrace(t: Trace) {
  cardTr = t; const mine = isMe(t);
  if (!mine && !save.trSeen.includes(trSeenKey(t))) { save.trSeen = [trSeenKey(t), ...save.trSeen].slice(0, 200); store(); traces3d.relight(trLit); }
  const kind = traceKind(t.ty), ft = TYPES[t.ty], me = TYPES[save.type];
  $('#tIcon').textContent = kind.seal; $('#tWho').textContent = mine ? '나의 흔적' : labelOf(t);
  $('#tType').textContent = ft ? `${ft.name} · ${kind.name}` : kind.name;
  $('#tWhat').textContent = `${SEASON_K[SEASONS[t.s] || 'spring']} ${hourName(t.h)}, ${ACT_DONE[t.a] || ACT_DONE[0]} · ${agoK(t.t)}`;
  const reTo = t.rn >= 0 ? (isMe({ na: t.rn, nb: t.rb, ty: t.rt }) ? '내 흔적에 남긴 답례예요' : `${labelOf({ na: t.rn, nb: t.rb, ty: t.rt })} 님의 흔적에 남긴 답례예요`) : '';
  const note = t.k >= 0 && NOTES[t.k] ? `“${NOTES[t.k]}”` : '';
  $('#tNote').textContent = [note, reTo].filter(Boolean).join('  ·  '); $('#tNote').hidden = !note && !reTo;
  if (!mine && me && ft) { const c = compat(me, ft); $('#tPair').textContent = `둘은 “${c.title}” ${'●'.repeat(c.tier + 1)}${'○'.repeat(4 - c.tier)}`; $('#tPair').hidden = false; } else $('#tPair').hidden = true;
  $('#tAsk').textContent = mine ? '쪽지 붙이기' : '답례로 한마디 남기기';
  ($('#tPlain') as HTMLButtonElement).hidden = mine;
  $('#traceCard').hidden = false; $('#friendsPanel').hidden = true; toggleGreet(false);
}
function answerTrace(k: number) {
  const t = cardTr; if (!t) return;
  $('#traceCard').hidden = true;
  if (isMe(t)) { if (postTrace(t.pl, t.a, k)) toast('', k >= 0 ? `쪽지를 붙였다 · “${NOTES[k]}”` : '흔적을 남겼다', 2400); return; }
  if (postTrace(t.pl, 0, k, [t.na, t.nb, t.ty])) toast('', `${labelOf(t)} 님의 흔적 곁에 답례를 남겼다`, 2600);
}
{
  const box = $('#tNotes');
  NOTES.forEach((n, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => answerTrace(k); box.appendChild(b); });
  $('#tPlain').addEventListener('click', () => answerTrace(-1));
  $('#tClose').addEventListener('click', () => { $('#traceCard').hidden = true; });
}
// lanterns at the screen's edge for traces not yet seen (the two nearest), and a 거문고 trace plucks a string as you pass
const trEdges = [0, 1].map(() => { const e = document.createElement('div'); e.className = 'edge tr'; e.innerHTML = '<i>▲</i><b class="es"></b><span></span>'; document.getElementById('bubbles')!.appendChild(e); return e; });
let plucked = '';
function traceTick(walking: boolean) {
  traces3d.update(tNow, sky.st.night);
  const p = walker.s.pos, lit = walking ? traces3d.lit(p) : [];
  trEdges.forEach((e, i) => {
    const it = lit[i];
    if (!it) { edgeOf(e, null, 0, camera, innerWidth, innerHeight); return; }
    const txt = labelOf(it.tr), sp = e.querySelector('span')!, sb = e.querySelector('b')!; if (sp.textContent !== txt) { sp.textContent = txt; sb.textContent = traceKind(it.tr.ty).seal; }
    edgeOf(e, v3.copy(it.pos).setY(it.pos.y + 1), it.pos.distanceTo(camera.position), camera, innerWidth, innerHeight);
  });
  const z = walking ? traces3d.near(p, 3) : null, zk = z && z.tr.ty === 1 ? traceKey(z.tr) : '';
  if (zk && zk !== plucked) sfx.pluck();
  plucked = zk;
}
/** walk in the landscape two friends make, at its place */
function walkMeet(m: Meet, r: { na: number; nb: number; ty: number }) {
  if (walker.s.mode !== 'walk') { if (walker.s.mode === 'sit') standUp(); else return; }
  setSeason(m.season); setWeather(m.weather); hour = m.hour;
  const sp = placeSpot(m.place); walker.s.pos.set(sp.x, floorY(sp.x, sp.z), sp.z);
  const f = PAVS.find(p => p.name === m.place) || FACE[m.place]; walker.s.yaw = f ? Math.atan2(f.x - sp.x, f.z - sp.z) : Math.atan2(sp.x, sp.z);
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; camBlend = 0;
  meetAt.set(`${r.na}.${r.nb}`, m.place); refreshShades(); const s = shades.get(r.na, r.nb); if (s) standBy(s);
  toast(m.name, `${labelOf(r)} 님과 나의 풍경`, 3200);
}

// ---- 먹그림 벗: everyone I know, painted in ink where they last sat, so a friend can be sat with at any hour
const shades = buildShades(scene), meetAt = new Map<string, string>();   // meetAt: where the two of us meet, this visit
const DID: Record<Act, string> = { look: '풍경을 바라보다 갔어요', tea: '차를 마시고 갔어요', zither: '거문고를 타고 갔어요', poem: '시를 읊고 갔어요', book: '책을 읽다 갔어요', nap: '낮잠을 자고 갔어요' };
const hostShade = () => invite ? shades.get(invite.na, invite.nb) : null;
function refreshShades() {
  type Row = { na: number; nb: number; ty: number; t: number; tr?: Trace };
  const rows = new Map<string, Row>();
  const put = (r: Row) => { if (!TYPES[r.ty] || (r.na === LOOK.na && r.nb === LOOK.nb)) return; const k = `${r.na}.${r.nb}`, o = rows.get(k); if (!o || r.t > o.t || (r.t === o.t && r.tr)) rows.set(k, { ...r, tr: r.tr || (o?.ty === r.ty ? o.tr : undefined) }); else if (r.tr && !o.tr && o.ty === r.ty) o.tr = r.tr; };
  if (save.together) {
    for (const k of known) put({ na: k.na, nb: k.nb, ty: k.ty, t: k.t || 0 });
    for (const v of save.visits) put({ na: v.na, nb: v.nb, ty: v.ty, t: v.t });
    for (const t of [...trMap.values()].filter(t => isFriendWho(t.na, t.nb, t.ty)).sort((a, b) => b.t - a.t)) put({ na: t.na, nb: t.nb, ty: t.ty, t: t.t, tr: t });
  }
  const here = net.list(), out: Shade[] = [];
  // whoever is walking right here needs no painting; the most recent few, so the highland stays quiet
  const list = [...rows.values()].filter(r => !here.some(o => o.na === r.na && o.nb === r.nb)).sort((a, b) => Number(meetAt.has(`${b.na}.${b.nb}`)) - Number(meetAt.has(`${a.na}.${a.nb}`)) || b.t - a.t).slice(0, quality === 'saver' ? 5 : 8);
  for (const r of list) {
    const key = `${r.na}.${r.nb}`, ft = TYPES[r.ty], at = meetAt.get(key), tr = at ? undefined : r.tr, tp = tr ? traces3d.posOf(tr) : null;
    const place = at || (tr && tp ? PLACES[tr.pl].name : ft.place), pv = PAVS.find(p => p.name === place), h = r.na * 16 + r.nb;
    const clear = (x: number, z: number, d = 1) => out.every(o => Math.hypot(o.x - x, o.z - z) > d) && (!tp || Math.hypot(tp.x - x, tp.z - z) > .8);
    let x = 0, y = 0, z = 0, yaw = 0, ok = false;
    if (pv) for (let k = 0; k < 6 && !ok; k++) { const a = (h + k) % 6 / 6 * Math.PI * 2 + Math.PI / 6; x = pv.x + Math.sin(a) * 1.35; z = pv.z + Math.cos(a) * 1.35; y = pv.y; yaw = a; ok = clear(x, z); }
    else {
      const c = tp && !at ? { x: tp.x, z: tp.z } : placeSpot(place); yaw = h * 2.4 % (Math.PI * 2);
      for (let d = tp ? 1.2 : 0; d < 7 && !ok; d += 1.2) for (let k = 0; k < 10 && !ok; k++) { const a = (h + k) * .63; x = c.x + Math.sin(a) * d; z = c.z + Math.cos(a) * d; ok = walkable(x, z) && walker.free(x, z) && clear(x, z, 1.6); }
      y = floorY(x, z);
    }
    if (!ok) continue;
    const act: Act = tr ? ACTS[tr.a] || 'look' : at ? 'tea' : ft.act;   // where we were to meet, the tea is already on
    const note = tr ? `${agoK(tr.t)} ${DID[act]}` : r.tr ? `${agoK(r.tr.t)} 다녀갔어요` : r.t && save.visits.some(v => same(v, r)) ? `${agoK(r.t)} 다녀갔어요` : '벗이 오기 전까지 여기 있어요';
    out.push({ key, na: r.na, nb: r.nb, ty: r.ty, nick: labelOf(r), note, act, x, y, z, yaw });
  }
  shades.set(out);
}
let shadeT = 0;
function shadeTick(dt: number, walking: boolean) {
  shadeT -= dt; if (shadeT <= 0 && walking && !companion?.shade) { shadeT = 1.5; refreshShades(); }
  shades.update(dt, tNow, camera, innerWidth, innerHeight, walking, companion?.shade?.key);
}
/** a few steps off, looking at them from a little to one side, so I do not stand in the way */
function standBy(s: Shade) {
  if (!placeNear([s])) return false;
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI + .6; return true;
}
function goToShade(s: Shade) {
  if (screen !== 'walk') return;
  if (standBy(s)) toast('', `${s.nick} 님의 먹그림 곁으로`, 2400);
}
/** the seat next to theirs, facing the same way */
function sitBeside(s: Shade) {
  if (walker.s.mode !== 'walk') return;
  const pv = PAVS.find(p => Math.hypot(p.x - s.x, p.z - s.z) < p.r), taken = [...net.positions(), ...shades.list()];
  const free = (x: number, z: number) => taken.every(q => Math.hypot(q.x - x, q.z - z) > .7);
  let at: { x: number; z: number; yaw: number } | null = null;
  for (const side of [1, -1]) {
    const a = s.yaw + side * Math.PI / 3, c = pv ? { x: pv.x + Math.sin(a) * 1.35, z: pv.z + Math.cos(a) * 1.35, yaw: a } : { x: s.x + Math.cos(s.yaw) * 1.1 * side, z: s.z - Math.sin(s.yaw) * 1.1 * side, yaw: s.yaw };
    if (!at && free(c.x, c.z) && (pv || walkable(c.x, c.z))) at = c;
  }
  if (!at) { sitDown('tea'); return; }
  walker.s.pos.set(at.x, pv ? pv.y : floorY(at.x, at.z), at.z); walker.s.yaw = at.yaw; cam.tYaw = at.yaw + Math.PI + .5;
  walker.sit('tea'); sittingFor = 0; sitSince = performance.now(); pastime('tea');
}

// ---- sitting together: in the same pavilion, a tea set between, the other's zither heard, a picture of the two
let companion: { id: number; nick: string; pos: THREE.Vector3; act: Act; shade?: Shade } | null = null;
const teaSet = (() => {
  const g = new THREE.Group(), lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .035, 20), lam(0x4a3222)); tray.position.y = .02; g.add(tray);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 9), lam(0x8a6a4a)); pot.scale.set(1, .85, 1); pot.position.set(0, .11, 0); g.add(pot);
  for (const x of [-.17, .17]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.045, .035, .055, 12), lam(0xe8e0d0)); c.position.set(x, .065, .05); g.add(c); }
  const steam = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(glowArt(255, 255, 255)), transparent: true, depthWrite: false, opacity: .25 })); steam.position.y = .35; steam.scale.setScalar(.3); g.add(steam);
  g.visible = false; scene.add(g); return { g, steam };
})();
function together(dt: number) {
  const me = walker.s, list = screen === 'walk' ? net.list() : [];
  let c: typeof companion = null;
  if (me.mode === 'sit') for (const o of list) if (o.mode === 'sit' && o.pos.distanceTo(me.pos) < 4.5) { c = o; break; }
  if (me.mode === 'sit' && !c) { const n = shades.near(me.pos, 3); if (n) c = { id: -1 - n.shade.na * 16 - n.shade.nb, nick: n.shade.nick, pos: v3.set(n.shade.x, n.shade.y, n.shade.z).clone(), act: n.shade.act, shade: n.shade }; }
  if ((c?.id ?? 0) !== (companion?.id ?? 0) && c) {
    toast('', c.shade ? `${c.nick} 님의 먹그림 곁에 앉았다` : `${c.nick} 님과 한 정자에 앉았다`, 2800);
    const who = c.nick; setTimeout(() => { if (companion && companion.nick === who) notice('그림', '함께 앉은 모습을 그림으로 남길까요?', '함께 그림', () => { pendingPhoto = true; }, 10000); }, 3200);
  }
  companion = c;
  // a zither played close by is heard by everyone near, not only the one playing
  if (screen === 'walk') setZither((me.mode === 'sit' && (me.act === 'zither' || c?.act === 'zither')) || list.some(o => o.mode === 'sit' && o.act === 'zither' && o.pos.distanceTo(me.pos) < 12));
  // tea for two
  teaSet.g.visible = !!c && (me.act === 'tea' || c.act === 'tea');
  if (teaSet.g.visible && c) { teaSet.g.position.set((me.pos.x + c.pos.x) / 2, Math.min(me.pos.y, c.pos.y) + .01, (me.pos.z + c.pos.z) / 2); const k = (tNow * .4) % 1; teaSet.steam.position.y = .25 + k * .5; (teaSet.steam.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * .3; }
  // alone on a friends' highland for a while: back to everyone (I still hear when a friend comes)
  if (inFriend && net.connected && screen === 'walk') { if (net.count === 0) { aloneT += dt; if (aloneT > 180) leaveFriend('벗들이 떠나 모두의 고원으로 돌아왔다'); } else aloneT = 0; }
  watch.setOn(screen === 'walk' && save.together); watch.update();
}
/** where a painting, a type or a pair is set: a pavilion by name, or one of a few named places; nudged onto walkable ground */
function placeSpot(place: string) {
  const pv = PAVS.find(p => p.name === place);
  let x = 0, z = 0;
  if (pv) { x = pv.x; z = pv.z; }
  else if (place === '대숲') { x = GROVE.x + 2; z = GROVE.z + 5; }
  else if (place === '초당') { x = HUT.x + 1; z = HUT.z + 5; }
  else if (place === '들꽃 들판') { x = FIELD.x; z = FIELD.z; }
  else if (place === '나루') { x = SPOT.boat.x - 3; z = SPOT.boat.z - 3; }
  else if (place === '나무다리') { x = rx(BRIDGE.z) + 9; z = BRIDGE.z + 3; }
  else if (place === '천년송') { x = SPOT.pine.x * .97; z = SPOT.pine.z * .97; }
  for (let r = 0; r < 14; r += 1) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, xx = x + Math.sin(a) * r, zz = z + Math.cos(a) * r; if (walkable(xx, zz) && walker.free(xx, zz)) return { x: xx, z: zz }; }
  return { x, z };
}
function beginQuiz() {
  $('#timePanel').hidden = true; toggleGreet(false);
  if (walker.s.mode === 'sit') standUp();
  go('quiz'); runQuiz((t, a) => {
    resultType = t; save.type = t.id; save.paint = encode(a); store();
    showTypeScene(t); net.renick(); watch.refresh(); back = null; syncTypeBtn();
    resultPair = showResult(t, invite, myPaint(t)); syncName();
    go('result');
  });
}
/** someone who already knows their type opens a friend's link: straight to the two of them, no questions again */
let back: { x: number; z: number; yaw: number; season: Season; weather: Weather; hour: number } | null = null;
function showMine() {
  const t = TYPES[save.type]; if (!t) { beginQuiz(); return; }
  $('#timePanel').hidden = true; toggleGreet(false); $('#friendsPanel').hidden = true;
  if (walker.s.mode === 'sit') standUp();
  // looked up while walking: the way back is to where I was, as it was
  back = screen === 'walk' && walker.s.mode === 'walk' ? { x: walker.s.pos.x, z: walker.s.pos.z, yaw: walker.s.yaw, season, weather, hour } : null;
  resultType = t; showTypeScene(t);
  resultPair = showResult(t, invite, myPaint(t)); syncName();
  if (back && !invite) $('#enterBtn').textContent = '고원으로 돌아가기';
  go('result');
}
/** the answers my painting is made of (someone who took the test before it painted anything gets their type's own) */
const myPaint = (t: WType) => decode(save.paint) || answersOf(t);
/** the landscape of my painting (for a link-preview picture, of the type) with the walker in it in the type's clothes */
function showTypeScene(t: WType) {
  const w = previewShot ? t : worldOf(myPaint(t));
  LOOK.ty = t.id; walker.setLook(LOOK);
  resultSpot = placeSpot(w.place); cam.orbit = 0;
  walker.s.mode = 'walk'; walker.s.vel = 0; walker.s.pos.set(resultSpot.x, floorY(resultSpot.x, resultSpot.z), resultSpot.z);
  { const pv = PAVS.find(q => q.name === w.place); walker.s.yaw = pv ? Math.atan2(pv.x - resultSpot.x, pv.z - resultSpot.z) : 0; }
  setSeason(w.season); setWeather(w.weather); hour = w.hour;
}
let previewShot = false;   // development only: no lift, for the link-preview pictures
/** what to look at on arriving somewhere that is not a pavilion: the lake from the ferry, the house, the bridge */
const FACE: Record<string, { x: number; z: number }> = { '나루': LAKE, '초당': HUT, '나무다리': { x: rx(BRIDGE.z), z: BRIDGE.z } };
/** Where to come out at a pavilion: on the ground before it, where nothing stands between the eye and the roof. side: the way
 *  the friend waiting there looks out, if one is */
function before(pv: { x: number; z: number; y: number }, side?: number) {
  let best: { x: number; z: number } | null = null, low = 1e9;
  for (let k = 0; k < 32; k++) for (const d of [10, 11.5, 8.4]) {
    const a = k / 32 * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a), x = pv.x + sn * d, z = pv.z + cs * d; if (!walkable(x, z) || !walker.free(x, z)) continue;
    let bad = Math.abs(d - 10) * .3 + Math.max(0, pv.y - 1.6 - floorY(x, z)) * .8;
    if (side !== undefined) bad += Math.abs(Math.abs(angDiff(side, a)) - Math.PI / 6) * 4.5;   // they sit against a pillar: seen from a little to one side, between two
    for (const b of blockers) { const dx = b.x - pv.x, dz = b.z - pv.z, along = dx * sn + dz * cs; if (along < 4 || along > d + 11) continue; const off = Math.abs(dx * cs - dz * sn) - b.r; if (off < 2.6) bad += (2.6 - off) * (along > d ? 1.6 : 1); }
    const ex = pv.x + sn * (d + 8), ez = pv.z + cs * (d + 8); bad += Math.max(0, floorY(ex, ez) - floorY(x, z) - 1) * 1.5;
    if (bad < low) { low = bad; best = { x, z }; }
  }
  return best;
}
/** go walking after the test: into the landscape I painted, beside the friend who sent the link if they are here */
function enterFromResult() {
  const t = resultType; if (!t) return;
  if (back && !invite) {
    const b = back; back = null;
    setSeason(b.season); setWeather(b.weather); hour = b.hour;
    walker.s.mode = 'walk'; walker.s.pos.set(b.x, floorY(b.x, b.z), b.z); walker.s.yaw = b.yaw; cam.tYaw = cam.yaw = b.yaw + Math.PI; camBlend = 0;
    go('walk'); return;
  }
  if (invite) { bumpFriend(invite.code); pendingJoin = invite.code; save.together = true; }
  // with a friend's link: the landscape the two of them make together; otherwise the one I painted
  const meet = resultPair?.meet, scene = meet || worldOf(myPaint(t));
  setSeason(scene.season); setWeather(scene.weather); hour = scene.hour;
  const sp = placeSpot(scene.place); walker.s.mode = 'walk'; walker.s.pos.set(sp.x, floorY(sp.x, sp.z), sp.z);
  const pv = PAVS.find(p => p.name === scene.place); const f = pv || FACE[scene.place]; walker.s.yaw = f ? Math.atan2(f.x - sp.x, f.z - sp.z) : Math.atan2(sp.x, sp.z);
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; camBlend = 0;
  startSound(); store();
  history.replaceState({ in: 1 }, '', location.pathname);
  app.classList.add('arriving');   // out of the paper: a breath of mist, and the camera comes down through it
  go('walk');
  // the friend who sent the link sits there waiting, in person or as a painting
  let s: Shade | null | undefined = null;
  if (invite && meet) { meetAt.set(`${invite.na}.${invite.nb}`, meet.place); refreshShades(); s = hostShade(); }
  const at = pv && before(pv, s?.yaw);
  if (pv && at) { walker.s.pos.set(at.x, floorY(at.x, at.z), at.z); walker.s.yaw = Math.atan2(pv.x - at.x, pv.z - at.z); cam.tYaw = cam.yaw = walker.s.yaw + Math.PI + .09; }
  else if (s) standBy(s);
  arriveFrom.copy(walker.s.pos);
  cam.tPitch = cam.pitch = .17; cam.tDist = cam.dist = 8.6 * FIG.cam; cam.lift = 0; cam.ease = 1;   // eyes on the view, not the ground
  {
    const p = walker.s.pos, sn = Math.sin(cam.yaw), cs = Math.cos(cam.yaw); cam.target.set(p.x, p.y + FIG.head, p.z);
    glide.pos.set(p.x + sn * 17 + cs * 3, p.y + 10.5, p.z + cs * 17 - sn * 3); glide.look.set(p.x - sn * 9, p.y + 3.4, p.z - cs * 9);
    glide.k = 0; glide.dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? .01 : 4.6; glide.yaw = cam.yaw; glide.t = tNow; camera.position.copy(glide.pos); camera.lookAt(glide.look);
  }
  setTimeout(() => app.classList.remove('arriving'), 260);
  if (!sentMine) replyAt = performance.now();
  hushPlace = tNow + 4;
  // one quiet line: whose landscape, and what it is
  if (meet && resultPair) toast(meet.name, `${resultPair.with} 님과 나의 풍경`, 3600); else toast('내 그림 속으로', titleOf(myPaint(t)), 4200);
}
/** Having come from the result and walked for a while without sending anything: a small line at the edge, once, for whoever
 *  thinks of it. It stays quiet, goes by itself, and never covers anything. replyAt: when the walk began (ms), or none */
let replyAt = 0, sentMine = false;
function replyTick() {
  if (!replyAt || screen !== 'walk') return; const gone = (performance.now() - replyAt) / 1000, b = $('#reply'), on = b.classList.contains('on');
  if (gone > 25 && gone < 95 && !on) { b.textContent = invite?.name ? `${invite.name} 님에게 내 그림 답장하기` : invite ? '벗에게 내 그림 답장하기' : '내 그림을 벗에게 보내기'; b.hidden = false; b.offsetWidth; b.classList.add('on'); }
  else if (gone >= 95) noReply();
}
function noReply() { replyAt = 0; const b = $('#reply'); b.classList.remove('on'); setTimeout(() => { b.hidden = true; }, 900); }
/** share an invitation. Sharing also moves me to my own friends'
 *  highland so whoever opens the link finds me there. */
/** the friends' highland my links lead to: the one I came to through a link, or the one I am in with friends right
 *  now, or else my own */
const myRoom = () => invite ? invite.code : inFriend && net.count > 0 ? inFriend : save.code;
function inviteFriends() {
  const url = inviteLink(myRoom(), save.type >= 0 ? save.type : null, LOOK.na, LOOK.nb, save.name, save.type >= 0 ? encode(myPaint(TYPES[save.type])) : '');
  void share(url).then(r => afterShare(r));
}
function afterShare(r: string) {
  if (r !== 'cancelled') { noReply(); sentMine = true; }
  if (r === 'cancelled') return;
  if (r === 'copied') toast('', '링크를 복사했다. 벗에게 붙여 보내자', 2600);
  // no need to wait anywhere: I hear about it wherever I walk when someone comes through the link
  if (netAvailable) { save.together = true; bumpFriend(myRoom()); store(); watch.setOn(true); if (r === 'shared') toast('', '벗이 오면 알려 드릴게요. 그동안은 내 먹그림이 맞이해요', 3600); }
}
/** Web fonts arrive in slices of characters, and a canvas does not wait for a missing slice: it quietly draws that
 *  character in another font (a stray '풍'). Fetch just the characters a picture will use, then draw. */
async function fontsFor(text: string) {
  try { await Promise.all(['48px "Nanum Brush Script"', '48px "Gowun Batang"', '700 48px "Gowun Batang"'].map(f => document.fonts.load(f, text))); } catch { /* draw anyway */ }
}
async function saveCard() {
  const t = resultType; if (!t) return;
  try { if (savePicture(await resultPicture(t, myPaint(t), resultPair, invite))) toast('', '그림을 저장했다', 1800); } catch { toast('', '그림을 저장하지 못했다', 2200); }
}
function startSound() {
  setVolume(save.volume); const heard = initAudio(); setSound(save.sound); setMusic(save.music); $('#soundBtn').setAttribute('aria-pressed', String(save.sound && heard));
  if (!heard) setTimeout(() => toast('', '소리를 켤 수 없어 조용히 걷습니다. 브라우저를 다시 열면 소리가 돌아와요.', 4200), 2600);
}
$('#myNick').textContent = nickName(LOOK.na, LOOK.nb);
/** the name friends will see on their card (only in my links, never sent to the meeting place) */
const nameBoxes = [...document.querySelectorAll<HTMLInputElement>('input.nameIn')];
function syncName() { for (const b of nameBoxes) if (b !== document.activeElement) b.value = save.name; }
for (const nameBox of nameBoxes) {
  nameBox.addEventListener('input', () => { save.name = cleanName(nameBox.value); });
  nameBox.addEventListener('change', () => { save.name = cleanName(nameBox.value); nameBox.value = save.name; store(); syncName(); });
  nameBox.addEventListener('keydown', e => { if (e.key === 'Enter') nameBox.blur(); });
}
syncName();
/** the menu's type button: see my result if I have one (no questions again) */
function syncTypeBtn() { $('#typeBtn').textContent = TYPES[save.type] ? '내 유형 보기' : '나의 쉼 유형'; if (!invite) $('#quizBtn').textContent = TYPES[save.type] ? '내 쉼 유형 보기' : '나는 어떻게 쉬는 사람일까?'; }
syncTypeBtn();
// opened inside a messenger: its browser keeps its own records, apart from the phone's browser
{
  const ua = navigator.userAgent, kakao = /KAKAOTALK/i.test(ua), other = /Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|everytimeApp|DaumApps/i.test(ua);
  if (kakao || other) {
    $('#inapp').hidden = false;
    $('#inappT').textContent = kakao ? '카카오톡 안에서 열렸어요. 브라우저로 열면 기록이 이어지고 그림 저장도 잘 돼요.' : '앱 안의 브라우저로 열렸어요. 오른쪽 위 메뉴의 "브라우저로 열기"를 누르면 기록이 이어져요.';
    const go2 = $('#inappGo') as HTMLButtonElement; go2.hidden = !kakao;
    go2.onclick = () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); };
  }
}

if (invite) {
  showInvite(invite, TYPES[save.type] || null);
  if (TYPES[save.type]) $('#startBtn').textContent = '바로 함께 거닐기';   // I already know my type: one tap to see the two of us
  else $('#startBtn').textContent = '테스트 없이 함께 거닐기';
}

// ------------------------------------------------------------ boot: a friend's link begins where one left off (or on the lake
// path facing north), so as to come out beside the friend; any other visit opens on the scene for this hour
if (invite) {
  const sp = save.pos, ok = sp && Number.isFinite(sp.x) && Number.isFinite(sp.z) && walkable(sp.x, sp.z) && walker.free(sp.x, sp.z);
  if (ok) { walker.s.pos.set(sp.x, floorY(sp.x, sp.z), sp.z); walker.s.yaw = Number.isFinite(sp.yaw) ? sp.yaw : Math.PI; }
  else homeSpot();
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI;
} else openOn(openingNow());
world.ground.around(walker.s.pos.x, walker.s.pos.z, 36, quality === 'saver' ? 150 : 260);
camera.position.set(0, 60, 160); syncPanel();
$('#soundBtn').setAttribute('aria-pressed', String(save.sound));
requestAnimationFrame(frame);
titleAds();

// ------------------------------------------------------------ quality
function setQuality(q: Quality) {
  quality = q; save.quality = q; store();
  U.a2c = q === 'high';
  scene.traverse(o => { const mm = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(x => { if ((x as any).alphaToCoverage !== undefined && x.alphaTest > 0) (x as any).alphaToCoverage = U.a2c; x.needsUpdate = true; }); });
  post.setSamples(q === 'saver' ? 2 : 4);
  U.cullSmall.value = q === 'saver' ? 60 : 170;
  resize(); syncPanel();
}
U.cullSmall.value = quality === 'saver' ? 60 : 170;

// a handle for scripted checks during development only
if (import.meta.env.DEV) (window as any).__wayu = { traces3d, shades, refreshShades, goToShade, PLACES, trMap, notice, openTrace, renderer, walker, cam, life, food, setSeason, setWeather, setHour: (h: number) => { hour = h; }, setFlow: (f: number) => { flow = f; }, pastime, floorY, pavs: PAVS, beginQuiz, save, types: TYPES, sceneLine,
  preview: (id: number) => { previewShot = true; if (id >= 0) showTypeScene(TYPES[id]); go(id >= 0 ? 'result' : 'title'); app.classList.add('previewShot'); },
  lineup: (from = 0, n = 6) => { const p = walker.s.pos; for (let i = from; i < from + n; i++) { const f = figure({ robe: 0, sash: 0, ty: i }); const k = i - from; f.root.position.set(p.x + (k - (n - 1) / 2) * 1.25, floorY(p.x, p.z), p.z - 3.2); f.root.rotation.y = .35; scene.add(f.root); } }, use, store, blockers, growAll, growing, light, world, scene, beacons, net, setQuality, post, camera };
