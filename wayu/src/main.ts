// 와유(臥遊): wandering inside an ink landscape, with nothing that has to be done.
// Ties the highland, the walker, the animals, the air and the sound together; runs the camera, sitting and its pastimes,
// food by the paths, the time / season / weather controls, picture-taking, and remembers where you left off.
import './style.css';
import * as THREE from 'three';
import { buildWorld, blockers } from './world';
import { buildFlora } from './flora';
import { buildSky, Weather } from './sky';
import { buildWalker, figure, Act, ACTS, ROBES, SASHES } from './walker';
import { buildNet, netAvailable, PHRASES, EMOTES, whenFriendRoomFull } from './net';
import { buildBeacons } from './beacon';
import { showAd } from './ads';
import { TYPES, WType, NICK_A, NICK_B, nickName } from './types';
import { readInvite, inviteLink, runQuiz, showResult, composeCard, share, savePicture, sceneLine, callName, cleanName, Invite, Pair } from './quiz';
import { buildLife } from './life';
import { buildFx } from './fx';
import { buildFood } from './food';
import { buildPost } from './post';
import { pickPoem } from './poems';
import { U } from './mats';
import { initAudio, ambience, sfx, setSound, setMusic, setZither, setVolume, soundOn, musicIsOn } from './audio';
import { floorY, walkable, edgeR, rx, rw, POOL, PAVS, SPOT, GROVE, HUT, LAKE, MEADOW, FLOWER, FIELD, BRIDGE, FORD, WATER_Y } from './terrain';
import { Season } from './paint';
import { $, clamp, damp, angDiff, smooth, setTextureScale } from './util';

// ------------------------------------------------------------ renderer and scene
const app = $('#app'), cv = $<HTMLCanvasElement>('#gl');
const coarse = matchMedia('(pointer:coarse)').matches;
/** 'saver' (phones by default): 30 frames a second (20 while sitting), ~70% resolution, no cast shadows,
 *  small plants only near by, lighter anti-aliasing. 'high': everything at full. */
type Quality = 'saver' | 'high';
let quality: Quality = (() => { try { const q = JSON.parse(localStorage.getItem('wayu.v2') || '{}').quality; if (q === 'saver' || q === 'high') return q; } catch { /* nothing saved */ } return coarse ? 'saver' : 'high'; })();
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: quality === 'saver' ? 'low-power' : 'high-performance' });
renderer.shadowMap.enabled = quality === 'high'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, 16 / 9, .1, 2400);
const post = buildPost(renderer, quality === 'saver' ? 2 : 4);
// the paper grain of the ink pass stays full size; the landscape is painted smaller (see util.canvas)
setTextureScale(quality === 'saver' ? .5 : .75);
const sky = buildSky(scene);
if (coarse) sky.dir.shadow.mapSize.set(1024, 1024);
const world = buildWorld(scene);
const flora = buildFlora(scene, quality === 'saver' ? .6 : 1);
// how this walker looks to others: picked once and kept
// how this walker looks to others, with a nickname of two words from fixed lists: picked once and kept
const LOOK: { robe: number; sash: number; na: number; nb: number; ty: number } = (() => {
  const r = (n: number) => Math.floor(Math.random() * n);
  let l: any = null; try { l = JSON.parse(localStorage.getItem('wayu.look') || 'null'); } catch { /* none yet */ }
  const ok = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
  const out = { robe: ok(l?.robe, ROBES.length) ? l.robe : r(ROBES.length), sash: ok(l?.sash, SASHES.length) ? l.sash : r(SASHES.length), na: ok(l?.na, NICK_A.length) ? l.na : r(NICK_A.length), nb: ok(l?.nb, NICK_B.length) ? l.nb : r(NICK_B.length), ty: -1 };
  // the costume follows the saved 산수 유형
  try { const t = JSON.parse(localStorage.getItem('wayu.v2') || '{}').type; if (Number.isInteger(t) && t >= 0 && t < TYPES.length) out.ty = t; } catch { /* none yet */ }
  try { localStorage.setItem('wayu.look', JSON.stringify({ robe: out.robe, sash: out.sash, na: out.na, nb: out.nb })); } catch { /* storage blocked */ } return out; })();
const walker = buildWalker(scene, LOOK);
// friends whose links I opened, with the names they chose: shown over them when we walk together (kept on this device)
type Known = { na: number; nb: number; ty: number; name: string };
let known: Known[] = [];
try { const k = JSON.parse(localStorage.getItem('wayu.friends') || '[]'); if (Array.isArray(k)) known = k.filter(x => x && Number.isInteger(x.na) && Number.isInteger(x.nb) && Number.isInteger(x.ty) && typeof x.name === 'string').map(x => ({ ...x, name: cleanName(x.name) })).filter(x => x.name).slice(0, 30); } catch { /* nothing kept */ }
function rememberFriend(v: Invite) {
  if (!v.name) return; const ty = v.type ? v.type.id : -1;
  known = [{ na: v.na, nb: v.nb, ty, name: v.name }, ...known.filter(k => !(k.na === v.na && k.nb === v.nb && k.ty === ty))].slice(0, 30);
  try { localStorage.setItem('wayu.friends', JSON.stringify(known)); } catch { /* blocked */ }
}
const nameOf = (na: number, nb: number, ty: number) => known.find(k => k.na === na && k.nb === nb && (k.ty === ty || k.ty < 0 || ty < 0))?.name || '';
const net = buildNet(scene, LOOK, n => { const el = document.getElementById('others'); if (el) el.textContent = n ? `곁에 ${n}명` : ''; }, spots => arriveNear(spots), nameOf);
const beacons = buildBeacons(scene);
/** arriving on a highland where others already are: start a few steps from one of them (anyone), facing them */
let arriveUntil = 0, arrivedNear = false; const arriveFrom = new THREE.Vector3();
function arriveNear(spots: { x: number; y: number; z: number }[]) {
  if (performance.now() > arriveUntil || !spots.length || walker.s.mode !== 'walk' || walker.s.pos.distanceTo(arriveFrom) > 1.5) return;
  arriveUntil = 0;
  const order = spots.slice().sort(() => Math.random() - .5);
  for (const o of order) for (const r of [3, 4, 5, 6.5, 8, 10, 12]) {
    const a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < 12; k++) {
      const a = a0 + k / 12 * Math.PI * 2, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r;
      if (!walkable(x, z) || !walker.free(x, z)) continue;
      walker.s.pos.set(x, floorY(x, z), z); walker.s.yaw = Math.atan2(o.x - x, o.z - z); walker.s.vel = 0;
      cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; camBlend = 0;
      arrivedNear = true; toast('', save.friend ? '벗의 곁에서 걸음을 시작한다' : '누군가의 곁에서 걸음을 시작한다', 2800);
      return;
    }
  }
}
const life = buildLife(scene);
const fx = buildFx(scene);
const food = buildFood(scene);
let DPR = 1;
function resize() {
  const w = innerWidth, h = innerHeight; DPR = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75) * (quality === 'saver' ? .7 : 1); DPR = Math.max(DPR, .75);
  renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); post.setSize(w, h, DPR);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 48; camera.updateProjectionMatrix(); U.res.value.set(w * DPR, h * DPR);
}
addEventListener('resize', resize); resize();
// a phone can drop the graphics context while the page sits in the background: when that happens, start afresh
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); try { store(); } catch { /* not ready yet */ } setTimeout(() => report(new Error('그래픽 화면이 끊겼습니다 (WebGL context lost)')), 0); }, false);
cv.addEventListener('webglcontextrestored', () => location.reload(), false);

// ------------------------------------------------------------ remembered between visits: where you were, and how you like it
const KEY = 'wayu.v2';
const save: { pos: { x: number; z: number; yaw: number } | null; season: Season; weather: Weather; hour: number; flow: number; line: number; music: boolean; sound: boolean; seen: boolean; together: boolean; volume: number; quality: Quality; look: 'grab' | 'look'; type: number; code: string; friend: string; name: string } =
  { pos: null, season: 'spring', weather: 'clear', hour: 7.2, flow: 1, line: 1, music: true, sound: true, seen: false, together: true, volume: .6, quality, look: 'grab', type: -1, code: '', friend: '', name: '' };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode or nothing saved */ }
// my own friends' code (the room my invitation links lead to)
if (!/^[a-z0-9]{6}$/.test(save.code)) save.code = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
if (!/^[a-z0-9]{4,8}$/.test(save.friend)) save.friend = '';
if (!TYPES[save.type]) save.type = -1;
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
type Screen = 'title' | 'intro' | 'walk' | 'quiz' | 'result';
let screen: Screen = 'title', season: Season = save.season, weather: Weather = save.weather, hour = save.hour, flow = save.flow;
let camBlend = 0, tNow = 0, sittingFor = 0, placeName = '', pendingPhoto = false, toastTO = 0, saveT = 0, actT = 0;
const cam = { yaw: 0, pitch: .3, dist: 9, tYaw: 0, tPitch: .3, tDist: 9, target: new THREE.Vector3(), lastTouch: -99, orbit: 0 };
function go(s: Screen) {
  screen = s; app.dataset.screen = s;
  if (s === 'title') showAd('adTitle');
  if (s === 'result') showAd('adResult');
  if (s === 'walk') {
    arriveUntil = performance.now() + 8000; arriveFrom.copy(walker.s.pos);
    net.setRoom(save.friend ? 'f-' + save.friend : 1);
    net.setEnabled(save.together);
    // start the walk clean: nothing held down, no joystick, and focus off the button that was just pressed
    keys.clear(); releaseAll();
    try { (document.activeElement as HTMLElement | null)?.blur?.(); } catch { /* nothing focused */ }
  }
}

// ------------------------------------------------------------ input
const keys = new Set<string>();
addEventListener('keydown', e => {
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  keys.add(e.code);
  if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { if (!invite) start(); else if (TYPES[save.type]) showMine(); else beginQuiz(); return; }
  if (screen === 'intro' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')) { nextIntro(); return; }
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
  seg('flowSeg', 'flow', String(flow)); seg('seasonSeg', 'season', season); seg('weatherSeg', 'weather', weather); seg('musicSeg', 'music', musicIsOn() ? '1' : '0'); seg('lineSeg', 'line', String(save.line)); seg('togetherSeg', 'together', save.together ? '1' : '0'); seg('qualitySeg', 'quality', quality); seg('lookSeg', 'look', save.look); seg('roomSeg', 'room', save.friend ? 'friend' : 'pub'); ($('#friendRoomBtn') as HTMLButtonElement).disabled = !save.friend;
  ($('#hour') as HTMLInputElement).value = String(hour);
  ($('#vol') as HTMLInputElement).value = String(Math.round(save.volume * 100)); $('#volOut').textContent = String(Math.round(save.volume * 100));
}
function togglePanel() { const p = $('#timePanel'); p.hidden = !p.hidden; if (!p.hidden) syncPanel(); }
function toggleSound() { setSound(!soundOn()); save.sound = soundOn(); store(); $('#soundBtn').setAttribute('aria-pressed', String(soundOn())); }
function setSeason(s: Season) { season = s; flora.setSeason(s); world.ground.paint(s); food.setSeason(s); store(); syncPanel(); }
function setWeather(w: Weather) { weather = w; store(); syncPanel(); }
$('#timePanel').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.dataset.flow) flow = +b.dataset.flow;
  if (b.dataset.season) setSeason(b.dataset.season as Season);
  if (b.dataset.weather) setWeather(b.dataset.weather as Weather);
  if (b.dataset.music) { setMusic(b.dataset.music === '1'); save.music = musicIsOn(); }
  if (b.dataset.line) save.line = +b.dataset.line;
  if (b.dataset.reset) { if (confirm('저장된 자리와 설정을 지우고 처음부터 시작할까요?')) { try { localStorage.removeItem(KEY); localStorage.removeItem('wayu.look'); } catch { /* blocked */ } location.reload(); } return; }
  if (b.dataset.look) save.look = b.dataset.look as 'grab' | 'look';
  if (b.dataset.quality) { setQuality(b.dataset.quality as Quality); toast('', quality === 'saver' ? '절전 모드: 배터리를 아낍니다' : '고화질', 1800); }
  if (b.dataset.room) { if (b.dataset.room === 'pub') { save.friend = ''; net.setRoom(1); toast('', '모두의 고원으로 왔다', 1800); } else if (save.friend) { net.setRoom('f-' + save.friend); toast('', '벗의 고원으로 왔다', 1800); } }
  if (b.dataset.together) { save.together = b.dataset.together === '1'; net.setEnabled(save.together); toast('', save.together ? '함께 걷는다' : '홀로 걷는다', 1800); }
  store(); syncPanel();
});
$('#hour').addEventListener('input', e => { hour = +(e.target as HTMLInputElement).value; });
$('#vol').addEventListener('input', e => { save.volume = +(e.target as HTMLInputElement).value / 100; setVolume(save.volume); $('#volOut').textContent = String(Math.round(save.volume * 100)); });
$('#vol').addEventListener('change', () => store());
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'start') start();
  else if (a === 'time') togglePanel();
  else if (a === 'photo') pendingPhoto = true;
  else if (a === 'sound') toggleSound();
  else if (a === 'use') use();
  else if (a === 'pastime') pastime(b.dataset.a as Act);
  else if (a === 'greet') toggleGreet();
  else if (a === 'emote') { greet(+b.dataset.k!); toggleGreet(false); }
  else if (a === 'phrase') { net.phrase(+b.dataset.k!); toggleGreet(false); }
  else if (a === 'quiz') { if (invite && TYPES[save.type]) showMine(); else beginQuiz(); }
  else if (a === 'retake') beginQuiz();
  else if (a === 'enter') enterFromResult();
  else if (a === 'shareType') inviteFriends(true);
  else if (a === 'invite') { toggleGreet(false); inviteFriends(false); }
  else if (a === 'saveCard') cardWanted = 'save';
  else if (a === 'renick') { LOOK.na = Math.floor(Math.random() * NICK_A.length); LOOK.nb = Math.floor(Math.random() * NICK_B.length); try { localStorage.setItem('wayu.look', JSON.stringify({ robe: LOOK.robe, sash: LOOK.sash, na: LOOK.na, nb: LOOK.nb })); } catch { /* blocked */ } $('#myNick').textContent = nickName(LOOK.na, LOOK.nb);
 net.renick(); }
});
$('#sIntro').addEventListener('click', () => nextIntro());

// ------------------------------------------------------------ title, intro
const INTRO = ['옛사람은 산수화를 방에 걸어 두고\n누워서 그 속을 거닐었다.', '이를 와유(臥遊)라 한다.', '여기엔 해야 할 일이 없다.\n걷다가, 앉았다가, 쉬어 가면 된다.'];
let introI = 0, introTO = 0;
function start() {
  if (screen !== 'title') return;
  startSound();
  if (invite) { save.friend = invite.code; save.together = true; history.replaceState(null, '', location.pathname); }
  if (save.seen) { go('walk'); toast('', invite ? '벗의 고원에 왔다' : '다시 왔다', 2200); return; }
  save.seen = true; store(); go('intro'); introI = -1; nextIntro();
}
function nextIntro() {
  clearTimeout(introTO); introI++;
  if (introI >= INTRO.length) { go('walk'); return; }
  const p = $('#introLine'); p.classList.remove('in'); setTimeout(() => { p.textContent = INTRO[introI]; p.classList.add('in'); }, introI ? 500 : 50);
  introTO = window.setTimeout(nextIntro, 4800);
}

// ------------------------------------------------------------ sitting, and what to do while sitting
const nearPav = (p: THREE.Vector3, pad = 0) => PAVS.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r + pad);
function sitDown(a: Act = 'look') {
  const p = walker.s.pos, pv = nearPav(p, 1.5);
  if (pv && walker.s.mode === 'walk') {
    // settle in the middle of the pavilion, facing outward to the view
    // take the free seat: six places around the pavilion floor, the one farthest from anyone already sitting there
    const taken = net.positions(); let best = { x: pv.x, z: pv.z, a: 0 }, bd = -1;
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + Math.PI / 6, x = pv.x + Math.sin(a) * 1.35, z = pv.z + Math.cos(a) * 1.35;
      const d = taken.reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.z - z)), 99) + (Math.sin(a) * pv.x + Math.cos(a) * pv.z > 0 ? .5 : 0);
      if (d > bd) { bd = d; best = { x, z, a }; }
    }
    p.set(best.x, pv.y, best.z); walker.s.yaw = best.a; cam.tYaw = walker.s.yaw + Math.PI + .5;
  }
  walker.sit(a); sittingFor = 0; pastime(a);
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
function standUp() { walker.stand(); setZither(false); hidePoem(); }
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
function toggleGreet(v?: boolean) { const p = $('#greet'); p.hidden = v === undefined ? !p.hidden : !v; }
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
const PLACES: { name: string; k: string; x: number; z: number; r: number }[] = [
  ...PAVS.map(p => ({ name: p.name, k: '亭', x: p.x, z: p.z, r: 7 })),
  { name: '폭포', k: '瀑布', x: POOL.x, z: POOL.z + 4, r: 16 },
  { name: '대숲', k: '竹林', x: GROVE.x, z: GROVE.z, r: GROVE.r },
  { name: '사슴 풀밭', k: '鹿苑', x: MEADOW.x, z: MEADOW.z, r: 14 },
  { name: '꽃동산', k: '花', x: FLOWER.x, z: FLOWER.z, r: FLOWER.r * .8 },
  { name: '들꽃 들판', k: '野', x: FIELD.x, z: FIELD.z, r: FIELD.r },
  { name: '초당', k: '草堂', x: HUT.x, z: HUT.z, r: 12 },
  { name: '호수', k: '湖', x: LAKE.x, z: LAKE.z, r: 30 },
  { name: '나무다리', k: '橋', x: rx(BRIDGE.z), z: BRIDGE.z, r: 8 },
  { name: '징검다리', k: '磴', x: rx(FORD.z), z: FORD.z, r: 7 },
  { name: '천년송', k: '松', x: SPOT.pine.x, z: SPOT.pine.z, r: 10 },
];
function placeAt(p: THREE.Vector3) {
  const pl = PLACES.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r); if (pl) return pl;
  if (Math.hypot(p.x, p.z) > edgeR(Math.atan2(p.z, p.x)) - 14) return { name: '구름 바다', k: '雲海', x: 0, z: 0, r: 0 };
  return null;
}

// ------------------------------------------------------------ main loop
const clock = new THREE.Clock(), v3 = new THREE.Vector3(), camPos = new THREE.Vector3(), headV = new THREE.Vector3();
let lastSeason: Season | null = null, gust = 0;
const WHITE = new THREE.Color(1, 1, 1);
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
showAd('adTitle');
  // in battery-saving mode draw at most 30 times a second, 20 while sitting still
  if (quality === 'saver') { const gap = 1000 / (walker.s.mode === 'sit' ? 20 : 30) - 2; if (now - lastDraw < gap) return; lastDraw = now; }
  guard(tick);
  guard(() => post.render(scene, camera));
  if (pendingPhoto) { pendingPhoto = false; guard(photo); }
  if (cardWanted) { const w = cardWanted; cardWanted = null; guard(() => { void cardReady(w, cardShot()); }); }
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
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (joy.on && Math.hypot(joy.dx, joy.dy) > 1.05);
  const step = walker.update(dt, walker.s.mode === 'sit' ? 0 : ix, walker.s.mode === 'sit' ? 0 : iz, run, cam.yaw, tNow);
  if (step.stepped) sfx.step(step.surface, season === 'winter');
  if (walker.s.mode === 'boat' && Math.abs(walker.s.boatV) > .5 && Math.sin(walker.s.phase * 2.2) > .98) sfx.oar();
  const p = walker.s.pos;
  // never let a bad number freeze the walk: put the walker (or the camera) back somewhere sane
  if (!Number.isFinite(p.x + p.y + p.z + walker.s.yaw)) { homeSpot(); cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; }
  if (!Number.isFinite(cam.yaw + cam.tYaw + cam.pitch + cam.tPitch + cam.dist + cam.tDist)) { cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; cam.tPitch = cam.pitch = .3; cam.tDist = cam.dist = 9; }

  // ---- camera: follows behind; drifts back behind the walker when left alone; sitting pulls out wide and turns slowly
  const idle = tNow - cam.lastTouch > 2.5;
  if (screen === 'result' && resultSpot) {
    // the walker in the type's clothes, in the type's landscape, slowly circled; the picture is lifted so they stand
    // above the card (which covers the lower part of the screen)
    cam.orbit += dt * .05; cam.target.set(resultSpot.x, floorY(resultSpot.x, resultSpot.z) + 1.3, resultSpot.z);
    const R = innerWidth < innerHeight ? 7.5 : 9;
    camPos.set(resultSpot.x + Math.sin(cam.orbit + walker.s.yaw) * R, cam.target.y + 1.6 + Math.sin(cam.orbit * .6) * .5, resultSpot.z + Math.cos(cam.orbit + walker.s.yaw) * R);
    const lift = previewShot ? 0 : Math.round(innerHeight * (innerWidth < innerHeight ? .3 : .18) * DPR);
    if (camera.view?.offsetY !== lift) camera.setViewOffset(innerWidth * DPR, innerHeight * DPR, 0, lift, innerWidth * DPR, innerHeight * DPR);
    const gy = Math.max(floorY(camPos.x, camPos.z), WATER_Y) + 1.5; if (camPos.y < gy) camPos.y = gy;
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 2)); camera.lookAt(cam.target);
  } else if (screen === 'title' || screen === 'intro' || screen === 'quiz') {
    if (camera.view) camera.clearViewOffset();
    cam.orbit += dt * .025; cam.target.set(0, 4, 10); camPos.set(Math.sin(cam.orbit) * 150, 46 + Math.sin(cam.orbit * .7) * 8, 10 + Math.cos(cam.orbit) * 150);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 1.5)); camera.lookAt(cam.target);
    cam.yaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z); cam.tYaw = cam.yaw;
  } else {
    if (camera.view) camera.clearViewOffset();
    if (walker.s.mode === 'sit' || (walker.s.mode === 'boat' && !ix && !iz)) { if (idle) { cam.tYaw += dt * .04; cam.tDist = damp(cam.tDist, nap ? 22 : 15, .3, dt); cam.tPitch = damp(cam.tPitch, nap ? .35 : .14, .3, dt); } }
    else if (idle && (ix || iz) && Math.abs(iz) > .2) cam.tYaw += angDiff(cam.tYaw, walker.s.yaw + Math.PI) * dt * .6;
    cam.yaw = damp(cam.yaw, cam.tYaw, 6, dt); cam.pitch = damp(cam.pitch, cam.tPitch, 6, dt); cam.dist = damp(cam.dist, cam.tDist, 4, dt);
    headV.set(p.x, p.y + 1.45 - walker.s.sitK * .5, p.z);
    cam.target.lerp(headV, 1 - Math.exp(-dt * 8));
    camPos.set(cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
    // keep the line of sight above the ground: if a slope is in the way, come in closer
    for (let k = 2; k <= 10; k++) { const f = k / 10; const x = cam.target.x + (camPos.x - cam.target.x) * f, z = cam.target.z + (camPos.z - cam.target.z) * f, y = cam.target.y + (camPos.y - cam.target.y) * f; if (Math.max(floorY(x, z), WATER_Y) + .45 > y) { camPos.lerp(cam.target, 1 - (f - .1)); break; } }
    const gy = Math.max(floorY(camPos.x, camPos.z), WATER_Y) + .7; if (camPos.y < gy) camPos.y = gy;
    camBlend = Math.min(1, camBlend + dt * .45);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * (1.2 + camBlend * camBlend * 60))); camera.lookAt(cam.target);
  }

  // ---- the air
  const nightK = sky.st.night;
  const baseWind = weather === 'rain' ? .75 : weather === 'snow' ? .5 : weather === 'mist' ? .15 : weather === 'cloudy' ? .45 : .3;
  gust = Math.max(0, Math.sin(tNow * .13) * Math.sin(tNow * .31 + 1.3)) * .9;
  U.wind.value = damp(U.wind.value, baseWind + gust * .6, 1.5, dt);
  U.snow.value = damp(U.snow.value, season === 'winter' ? .9 : weather === 'snow' ? .7 : 0, .3, dt);
  sky.update(hour, weather, p, camera.position, dt);
  flora.setTint(sky.st.tint);
  const L = sky.st.light;
  const wu = world.water.uniforms; wu.uLight.value = .35 + L * .7; wu.uSky.value.copy(sky.st.fog);
  (world.fall.uniforms.uLight as any).value = .45 + L * .6;
  const dawn = smooth(4, 5.5, hour) * (1 - smooth(7.5, 9.5, hour));
  world.mist.forEach((m, i) => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uOp.value = m.userData.base * clamp(sky.st.mist + dawn * .9 - i * .1, 0, 1.6) * .7; u.uCol.value.copy(sky.st.fog).lerp(WHITE, .35 * (1 - nightK)); u.uOff.value.set(tNow * .006 * (i + 1), tNow * .004); });
  world.clouds.forEach(m => { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uCol.value.copy(sky.st.fog).lerp(WHITE, .45 * (1 - nightK)); u.uShade.value.copy(sky.st.fog).multiplyScalar(.82); });
  fx.target.rain = weather === 'rain' ? 1 : 0; fx.target.snow = weather === 'snow' ? 1 : 0;
  fx.target.petals = season === 'spring' && weather !== 'rain' ? .55 : 0; fx.target.leaves = season === 'autumn' && weather !== 'snow' ? .45 : 0;
  fx.target.flies = season === 'summer' && weather !== 'rain' ? nightK : 0;
  fx.update(camera.position, dt, sky.st.fog, sky.fog.far, L);
  post.mat.uniforms.uNight.value = nightK; post.mat.uniforms.uLine.value = [.6, 1, 1.35][save.line] ?? 1; post.mat.uniforms.uInkNear.value = [.18, .4, .62][save.line] ?? .4; post.mat.uniforms.uInkFar.value = [.55, .85, 1][save.line] ?? .85; post.mat.uniforms.uFade.value = nap ? .12 * Math.min(1, actT / 3) : 0;

  // ---- creatures, food
  let ev: string[] = []; guard(() => { ev = life.update(dt, tNow, p, walking && walker.s.running, nightK, weather !== 'rain' && weather !== 'snow', season); });
  if (walking) for (const e of ev) if (e === 'crane-fly') { sfx.flutter(); setTimeout(() => sfx.crane(), 500); }
  guard(() => food.update(dt, tNow));
  guard(() => net.update(dt, tNow, walker.s, camera, innerWidth, innerHeight, screen === 'walk'));
  // pavilions where someone sits (anyone, me included) light a lantern and send up tea smoke
  guard(() => beacons.update(dt, tNow, walker.s.mode === 'sit' ? [...net.sitters(), walker.s.pos] : net.sitters(), sky.st.light, nightK, U.wind.value));

  if (walking) {
    // place names as you arrive
    const pl = placeAt(p), nm = pl ? pl.name : '';
    if (nm !== placeName) { placeName = nm; if (pl) toast(pl.k, pl.name, 2600); $('#place').textContent = nm; }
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
  const fallK = Math.pow(clamp(1 - Math.hypot(p.x - POOL.x, p.z - POOL.z) / 70, 0, 1), 1.6);
  const edgeK = smooth(-40, -5, Math.hypot(p.x, p.z) - edgeR(Math.atan2(p.z, p.x)));
  guard(() => ambience({ wind: clamp(U.wind.value + edgeK * .5, 0, 1.4), river: Math.max(riverK, lakeK), fall: fallK, rain: weather === 'rain' ? 1 : 0, night: nightK,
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
  void fontsFor(`${SEASON_K[season]}${hourName(hour)}${placeName}臥遊`).then(() => finishPhoto(c, g));
}
function finishPhoto(c: HTMLCanvasElement, g: CanvasRenderingContext2D) {
  const s = c.height / 900, x = c.width - 70 * s, title = `${SEASON_K[season]} ${hourName(hour)}${placeName ? ' ' + placeName : ''}`.replace(/ /g, '');
  g.fillStyle = 'rgba(27,24,32,.82)'; g.font = `${46 * s}px "Nanum Brush Script", serif`; g.textAlign = 'center';
  [...title].forEach((ch, i) => g.fillText(ch, x, 90 * s + i * 46 * s));
  const sy = 90 * s + title.length * 46 * s + 10 * s;
  g.fillStyle = '#b3262b'; g.fillRect(x - 22 * s, sy, 44 * s, 76 * s);
  g.fillStyle = '#f2ead6'; g.font = `700 ${30 * s}px "Gowun Batang", serif`; g.fillText('臥', x, sy + 32 * s); g.fillText('遊', x, sy + 66 * s);
  const a = document.createElement('a'); a.download = `와유-${SEASON_K[season]}-${Date.now()}.png`; a.href = c.toDataURL('image/png'); a.click();
  $('#app').animate([{ background: 'rgba(255,255,255,.6)' }, { background: 'transparent' }], { duration: 400 });
  toast('畵', '그림으로 남겼다', 1800);
}

/** the usual starting place: on the lake path, facing north up the stream */
function homeSpot() {
  let sx = 12, sz = 44; for (let r = 0; r < 30 && !walkable(sx, sz); r++) sx += 1;
  walker.s.mode = 'walk'; walker.s.pos.set(sx, floorY(sx, sz), sz); walker.s.yaw = Math.PI; walker.s.vel = 0;
}
// ------------------------------------------------------------ 나의 산수 유형, invitations, walking with friends
const invite: Invite | null = readInvite();
if (invite) { rememberFriend(invite); net.relabel(); }
let resultType: WType | null = null, resultSpot: { x: number; z: number } | null = null, resultPair: Pair | null = null;
let cardWanted: 'save' | 'share' | null = null, shareAfterCard: { url: string; text: string } | null = null;
whenFriendRoomFull(() => { save.friend = ''; toast('', '벗의 고원이 가득 차서 모두의 고원으로 왔다', 3000); });
/** where a type (or a pair) likes to be: a pavilion by name, or one of a few named places; nudged onto walkable ground */
const typeSpot = (t: WType) => placeSpot(t.place);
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
  go('quiz'); runQuiz(t => {
    resultType = t; save.type = t.id; store();
    showTypeScene(t); net.renick();
    resultPair = showResult(t, invite); syncName();
    go('result');
  });
}
/** someone who already knows their type opens a friend's link: straight to the two of them, no questions again */
function showMine() {
  const t = TYPES[save.type]; if (!t) { beginQuiz(); return; }
  $('#timePanel').hidden = true; toggleGreet(false);
  if (walker.s.mode === 'sit') standUp();
  resultType = t; showTypeScene(t);
  resultPair = showResult(t, invite); syncName();
  go('result');
}
/** the type's landscape with the walker standing in it in the type's clothes (behind the result card) */
function showTypeScene(t: WType) {
  LOOK.ty = t.id; walker.setLook(LOOK);
  resultSpot = typeSpot(t); cam.orbit = 0;
  walker.s.mode = 'walk'; walker.s.vel = 0; walker.s.pos.set(resultSpot.x, floorY(resultSpot.x, resultSpot.z), resultSpot.z);
  { const pv = PAVS.find(q => q.name === t.place); walker.s.yaw = pv ? Math.atan2(pv.x - resultSpot.x, pv.z - resultSpot.z) : 0; }
  setSeason(t.season); setWeather(t.weather); hour = t.hour;
}
let previewShot = false;   // development only: no lift, for the link-preview pictures
/** go walking after the test: in the type's own landscape, beside the friend who sent the link if they are here */
function enterFromResult() {
  const t = resultType; if (!t) return;
  if (invite) { save.friend = invite.code; save.together = true; }
  // with a friend's link: the landscape the two of them make together; otherwise the type's own
  const meet = resultPair?.meet, scene = meet || t;
  setSeason(scene.season); setWeather(scene.weather); hour = scene.hour;
  const sp = placeSpot(scene.place); walker.s.mode = 'walk'; walker.s.pos.set(sp.x, floorY(sp.x, sp.z), sp.z);
  const pv = PAVS.find(p => p.name === scene.place); walker.s.yaw = pv ? Math.atan2(pv.x - sp.x, pv.z - sp.z) : Math.atan2(sp.x, sp.z);
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI; camBlend = 0;
  if (!save.seen) save.seen = true;
  startSound(); store();
  history.replaceState(null, '', location.pathname);
  go('walk');
  if (meet && resultPair) toast('伴', `${resultPair.with} 님과 나의 풍경`, 3200); else toast(t.seal, `${t.name}의 풍경`, 3200);
  arrivedNear = false;
  setTimeout(() => { if (screen === 'walk') toast('', `${meet ? meet.name : sceneLine(t)}${invite && !arrivedNear ? ' · 벗이 오면 곁에 나타납니다' : ''}`, 4200); }, 3400);
}
/** share an invitation; from the result card it carries the picture too. Sharing also moves me to my own friends'
 *  highland so whoever opens the link finds me there. */
/** the friends' highland my links lead to: the one I came to through a link, or am already in, or else my own */
const myRoom = () => invite ? invite.code : save.friend || save.code;
function inviteFriends(withCard: boolean) {
  const url = inviteLink(myRoom(), save.type >= 0 ? save.type : null, LOOK.na, LOOK.nb, save.name);
  const me = TYPES[save.type];
  const text = me ? `나는 「${me.name}」래. 너는 어떤 풍경이야? 와유에서 같이 거닐자` : '와유에서 같이 거닐자. 너는 어떤 풍경이야?';
  if (withCard && resultType) { shareAfterCard = { url, text }; cardWanted = 'share'; }
  else void share(url, text).then(r => afterShare(r));
}
function afterShare(r: string) {
  if (r === 'cancelled') return;
  if (r === 'copied') toast('', '링크를 복사했다. 벗에게 붙여 보내자', 2600);
  if (netAvailable) { const room = myRoom(), moved = save.friend !== room; save.friend = room; save.together = true; store(); if (screen === 'walk' && moved) { net.setRoom('f-' + room); net.setEnabled(true); toast('', '벗의 고원에서 기다린다', 2600); } }
}
/** called right after a frame is drawn, so the canvas holds the landscape */
/** Web fonts arrive in slices of characters, and a canvas does not wait for a missing slice: it quietly draws that
 *  character in another font (a stray '풍'). Fetch just the characters a picture will use, then draw. */
async function fontsFor(text: string) {
  try { await Promise.all(['48px "Nanum Brush Script"', '48px "Gowun Batang"', '700 48px "Gowun Batang"'].map(f => document.fonts.load(f, text))); } catch { /* draw anyway */ }
}
/** The landscape for the result card, drawn as a frame of its own: the card's shape, a wider view, the walker a
 *  little below the middle with their place behind them. It is copied off the canvas and the usual view is drawn
 *  straight back, all before the screen updates, so nobody sees it happen. */
function cardShot() {
  const AW = 1080, AH = 860, W = cv.width, H = cv.height, out = document.createElement('canvas'); out.width = AW; out.height = AH;
  let cw = W, ch = Math.round(W * AH / AW); if (ch > H) { ch = H; cw = Math.round(H * AW / AH); }
  const sp = resultSpot; if (!sp) { out.getContext('2d')!.drawImage(cv, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, AW, AH); return out; }
  const keep = { fov: camera.fov, view: camera.view ? { ...camera.view } : null, pos: camera.position.clone(), q: camera.quaternion.clone() };
  camera.clearViewOffset();
  camera.fov = 2 * Math.atan(Math.tan(23 * Math.PI / 180) * H / ch) * 180 / Math.PI; camera.updateProjectionMatrix();   // 46° across the card
  // from behind and to one side of the walker, looking past them toward where they face
  const y0 = floorY(sp.x, sp.z), R = 7.5, fx = Math.sin(walker.s.yaw), fz = Math.cos(walker.s.yaw);
  const look = new THREE.Vector3(sp.x + fx * 3, y0 + 1.15, sp.z + fz * 3), pos = new THREE.Vector3();
  // try a few angles around the back of the walker; take the first with open ground between, else the least blocked
  let best = -1;
  for (const da of [-.6, .6, -.3, .3, -1, 1, 0, -1.5, 1.5]) {
    const a = walker.s.yaw + Math.PI + da, x1 = sp.x + Math.sin(a) * R, z1 = sp.z + Math.cos(a) * R, y1 = Math.max(y0 + 2.4, Math.max(floorY(x1, z1), WATER_Y) + 1.4);
    let clear = 1;
    for (let k = 1; k <= 12; k++) { const f = k / 12, x = sp.x + (x1 - sp.x) * f, z = sp.z + (z1 - sp.z) * f; if (Math.max(floorY(x, z), WATER_Y) + .3 > y0 + 1 + (y1 - y0 - 1) * f || (f > .15 && f < .95 && !walker.free(x, z))) { clear = f; break; } }
    if (clear > best) { best = clear; pos.set(x1, y1, z1); }
    if (clear === 1) break;
  }
  camera.position.copy(pos); camera.lookAt(look); camera.updateMatrixWorld();
  const ps = U.pScreen.value.clone(), pd = U.pDepth.value;
  v3.copy(walker.s.pos).setY(walker.s.pos.y + 1).project(camera);
  U.pScreen.value.set((v3.x * .5 + .5) * U.res.value.x, (v3.y * .5 + .5) * U.res.value.y); U.pDepth.value = camera.position.distanceTo(walker.s.pos);
  post.render(scene, camera);
  out.getContext('2d')!.drawImage(cv, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, AW, AH);
  // and back to the usual view
  camera.fov = keep.fov; camera.position.copy(keep.pos); camera.quaternion.copy(keep.q);
  if (keep.view) camera.setViewOffset(keep.view.fullWidth, keep.view.fullHeight, keep.view.offsetX, keep.view.offsetY, keep.view.width, keep.view.height); else camera.updateProjectionMatrix();
  camera.updateMatrixWorld(); U.pScreen.value.copy(ps); U.pDepth.value = pd;
  post.render(scene, camera);
  return out;
}
async function cardReady(what: 'save' | 'share', shot: HTMLCanvasElement) {
  if (!resultType) return;
  const t = resultType; await fontsFor(t.name + t.line + t.seal + sceneLine(t) + t.keys.join('#') + '나의 산수 유형와유臥遊 너는 어떤 풍경이야?·님과 나●○둘이 만나는 풍경' + (resultPair ? resultPair.with + resultPair.title + resultPair.meet.name : ''));
  const card = composeCard(resultType, shot, resultPair);
  if (what === 'save') { savePicture(card); toast('畵', '결과 그림을 저장했다', 1800); }
  else if (shareAfterCard) { const s2 = shareAfterCard; shareAfterCard = null; void share(s2.url, s2.text, card).then(r => afterShare(r)); }
}
function startSound() {
  setVolume(save.volume); const heard = initAudio(); setSound(save.sound); setMusic(save.music); $('#soundBtn').setAttribute('aria-pressed', String(save.sound && heard));
  if (!heard) setTimeout(() => toast('音', '소리를 켤 수 없어 조용히 걷습니다. 브라우저를 다시 열면 소리가 돌아와요.', 4200), 2600);
}
$('#myNick').textContent = nickName(LOOK.na, LOOK.nb);
/** the name friends will see on their card (only in my links, never sent to the meeting place) */
const nameBox = $('#myName') as HTMLInputElement;
function syncName() { nameBox.value = save.name; }
nameBox.addEventListener('input', () => { save.name = cleanName(nameBox.value); });
nameBox.addEventListener('change', () => { save.name = cleanName(nameBox.value); nameBox.value = save.name; store(); });
nameBox.addEventListener('keydown', e => { if (e.key === 'Enter') nameBox.blur(); });

if (invite) {
  $('#invite').hidden = false; $('#inviteName').textContent = callName(invite);
  $('.titleBtns').classList.add('invited');
  if (TYPES[save.type]) {
    // I already know my type: one tap to see the two of us
    $('#inviteHow').textContent = `나는 「${TYPES[save.type].name}」. 바로 궁합을 볼 수 있어요`;
    $('#quizBtn').textContent = '벗과 나의 궁합 보기'; $('#startBtn').textContent = '바로 함께 거닐기';
  } else $('#startBtn').textContent = '유형 없이 바로 함께 거닐기';
}

// ------------------------------------------------------------ boot: back where you left off, or on the lake path facing north
{
  const sp = save.pos, ok = sp && Number.isFinite(sp.x) && Number.isFinite(sp.z) && walkable(sp.x, sp.z) && walker.free(sp.x, sp.z);
  if (ok) { walker.s.pos.set(sp.x, floorY(sp.x, sp.z), sp.z); walker.s.yaw = Number.isFinite(sp.yaw) ? sp.yaw : Math.PI; }
  else homeSpot();
  cam.tYaw = cam.yaw = walker.s.yaw + Math.PI;
}
if (save.seen && !invite) $('#startBtn').textContent = '다시 거닐기';
camera.position.set(0, 60, 160); syncPanel();
$('#soundBtn').setAttribute('aria-pressed', String(save.sound));
requestAnimationFrame(frame);
showAd('adTitle');

// ------------------------------------------------------------ quality
function setQuality(q: Quality) {
  quality = q; save.quality = q; store();
  renderer.shadowMap.enabled = q === 'high'; sky.dir.castShadow = q === 'high';
  scene.traverse(o => { const mm = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(x => x.needsUpdate = true); });
  post.setSamples(q === 'saver' ? 2 : 4);
  U.cullSmall.value = q === 'saver' ? 60 : 170;
  resize(); syncPanel();
}
sky.dir.castShadow = quality === 'high'; U.cullSmall.value = quality === 'saver' ? 60 : 170;

// a handle for scripted checks during development only
if (import.meta.env.DEV) (window as any).__wayu = { renderer, walker, cam, life, food, setSeason, setWeather, setHour: (h: number) => { hour = h; }, setFlow: (f: number) => { flow = f; }, pastime, floorY, pavs: PAVS, beginQuiz, save, types: TYPES, sceneLine,
  preview: (id: number) => { previewShot = true; if (id >= 0) showTypeScene(TYPES[id]); go(id >= 0 ? 'result' : 'title'); app.classList.add('previewShot'); },
  lineup: (from = 0, n = 6) => { const p = walker.s.pos; for (let i = from; i < from + n; i++) { const f = figure({ robe: 0, sash: 0, ty: i }); const k = i - from; f.root.position.set(p.x + (k - (n - 1) / 2) * 1.25, floorY(p.x, p.z), p.z - 3.2); f.root.rotation.y = .35; scene.add(f.root); } }, use, store, blockers, scene, beacons, net, setQuality, post, camera };
