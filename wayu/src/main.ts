// 와유(臥遊): walking inside an ink landscape. Ties the valley, the walker, the animals, the air and the sound together,
// runs the camera, the 십장생 hunt and its 화첩, the time / season / weather controls and the picture-taking.
import './style.css';
import * as THREE from 'three';
import { buildWorld } from './world';
import { buildFlora } from './flora';
import { buildSky, Weather } from './sky';
import { buildWalker } from './walker';
import { buildLife } from './life';
import { buildFx } from './fx';
import { buildPost } from './post';
import { U } from './mats';
import { initAudio, ambience, sfx, setSound, setMusic, soundOn, musicIsOn } from './audio';
import { floorY, walkable, rx, rw, POOL, PAV, SPOT, GROVE, HUT, LAKE, MEADOW, BRIDGE, FORD, HILL, WATER_Y } from './terrain';
import { Season } from './paint';
import { $, clamp, damp, angDiff, smooth } from './util';

// ------------------------------------------------------------ renderer and scene
const app = $('#app'), cv = $<HTMLCanvasElement>('#gl');
const coarse = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, 16 / 9, .1, 2000);
const post = buildPost(renderer);
const sky = buildSky(scene);
if (coarse) sky.dir.shadow.mapSize.set(1024, 1024);
const world = buildWorld(scene);
const flora = buildFlora(scene);
const walker = buildWalker(scene);
const life = buildLife(scene);
const fx = buildFx(scene);
let DPR = 1;
function resize() {
  const w = innerWidth, h = innerHeight; DPR = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
  renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); post.setSize(w, h, DPR);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 48; camera.updateProjectionMatrix(); U.res.value.set(w * DPR, h * DPR);
}
addEventListener('resize', resize); resize();

// ------------------------------------------------------------ saved state
type Found = { at: number; img: string; when: string };
const KEY = 'wayu.v1';
const save: { found: Record<string, Found>; season: Season; weather: Weather; hour: number; flow: number; line: number; music: boolean; sound: boolean } =
  { found: {}, season: 'spring', weather: 'clear', hour: 7.2, flow: 1, line: 1, music: true, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode or nothing saved */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full or blocked */ } };

// ------------------------------------------------------------ 십장생
const TEN: { id: string; h: string; name: string; line: string; hint: string }[] = [
  { id: 'sun', h: '日', name: '해', line: '산 너머에서 붉은 해가 천천히 떠오른다.', hint: '해 뜰 무렵, 앉아서 하늘을 바라보면.' },
  { id: 'cloud', h: '雲', name: '구름', line: '발아래로 구름이 바다처럼 흐른다.', hint: '안개 낀 날이나 이른 아침, 높은 정자에 서면.' },
  { id: 'mountain', h: '山', name: '산', line: '정자에 오르니 골짜기가 한눈에 들어온다.', hint: '동쪽 언덕 꼭대기의 정자까지.' },
  { id: 'water', h: '水', name: '물', line: '폭포 소리가 마음속 먼지를 씻어 낸다.', hint: '물길을 거슬러 북쪽 끝까지.' },
  { id: 'stone', h: '石', name: '돌', line: '구멍 난 돌 사이로 바람이 지나간다.', hint: '물가 어딘가, 구멍이 숭숭 난 바위.' },
  { id: 'pine', h: '松', name: '소나무', line: '천 년을 서 있던 소나무가 그늘을 내어 준다.', hint: '징검다리 건너 북서쪽, 가장 큰 소나무.' },
  { id: 'herb', h: '芝', name: '불로초', line: '대숲 그늘 아래, 붉은 불로초가 은은히 빛난다.', hint: '서쪽 대숲 깊은 곳. 밤에 더 잘 보인다.' },
  { id: 'turtle', h: '龜', name: '거북', line: '바위 위의 거북이 느릿하게 고개를 든다.', hint: '호수 가운데 바위. 배를 타고 가 보자.' },
  { id: 'crane', h: '鶴', name: '학', line: '학이 달아나지 않고 가만히 너를 바라본다.', hint: '나무다리 아래 여울. 뛰지 말고 천천히.' },
  { id: 'deer', h: '鹿', name: '사슴', line: '사슴이 풀을 뜯다 말고 너를 바라본다.', hint: '강 동쪽 풀밭. 뛰지 말고 천천히.' },
];
const SEASON_K: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
const WEATHER_K: Record<Weather, string> = { clear: '맑음', cloudy: '흐림', mist: '안개', rain: '비', snow: '눈' };
function hourName(h: number) { return h < 4.5 ? '깊은 밤' : h < 6.2 ? '새벽' : h < 9 ? '아침' : h < 11.5 ? '오전' : h < 13.5 ? '한낮' : h < 17 ? '오후' : h < 19.2 ? '해질녘' : h < 21.5 ? '저녁' : '밤'; }

// ------------------------------------------------------------ state
type Screen = 'title' | 'intro' | 'walk' | 'album';
let screen: Screen = 'title', season: Season = save.season, weather: Weather = save.weather, hour = save.hour, flow = save.flow;
let camBlend = 0, tNow = 0, sittingFor = 0, placeName = '', pendingThumb: string | null = null, pendingPhoto = false, toastTO = 0, foundTO = 0, inBoatSince = 0;
const cam = { yaw: 0, pitch: .32, dist: 9, tYaw: 0, tPitch: .32, tDist: 9, target: new THREE.Vector3(), lastTouch: -99, orbit: 0 };
function go(s: Screen) { screen = s; app.dataset.screen = s; }

// ------------------------------------------------------------ input
const keys = new Set<string>();
addEventListener('keydown', e => {
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  keys.add(e.code);
  if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { start(); return; }
  if (screen === 'intro' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')) { nextIntro(); return; }
  if (screen === 'album' && (e.code === 'Escape' || e.code === 'KeyB')) { go('walk'); return; }
  if (screen !== 'walk') return;
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); use(); }
  if (e.code === 'KeyP') pendingPhoto = true;
  if (e.code === 'KeyH') app.classList.toggle('bare');
  if (e.code === 'KeyB') openAlbum();
  if (e.code === 'KeyT') togglePanel();
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'Escape') { $('#timePanel').hidden = true; app.classList.remove('bare'); }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const joy = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }, drag = new Map<number, { x: number; y: number }>();
let pinch0 = 0;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && joy.id < 0 && e.clientX < innerWidth * .42 && screen === 'walk') { joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; joy.dx = joy.dy = 0; const j = $('#joy'); j.style.left = joy.x + 'px'; j.style.top = joy.y + 'px'; j.classList.add('on'); return; }
  drag.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (drag.size === 2) { const [a, b] = [...drag.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) { joy.dx = clamp((e.clientX - joy.x) / 50, -1.3, 1.3); joy.dy = clamp((e.clientY - joy.y) / 50, -1.3, 1.3); $('#knob').style.transform = `translate(${joy.dx * 34}px,${joy.dy * 34}px)`; return; }
  const p = drag.get(e.pointerId); if (!p) return;
  if (drag.size === 2) { const [a, b] = [...drag.values()]; p.x = e.clientX; p.y = e.clientY; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.tDist = clamp(cam.tDist * pinch0 / d, 2.5, 34); pinch0 = d; return; }
  cam.tYaw -= (e.clientX - p.x) * .006; cam.tPitch = clamp(cam.tPitch + (e.clientY - p.y) * .004, -.05, 1.25); p.x = e.clientX; p.y = e.clientY; cam.lastTouch = tNow;
});
const up = (e: PointerEvent) => { if (e.pointerId === joy.id) { joy.id = -1; joy.dx = joy.dy = 0; $('#joy').classList.remove('on'); $('#knob').style.transform = ''; } drag.delete(e.pointerId); pinch0 = 0; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); cam.tDist = clamp(cam.tDist * (1 + Math.sign(e.deltaY) * .1), 2.5, 34); cam.lastTouch = tNow; }, { passive: false });

// ------------------------------------------------------------ UI
function toast(k: string, t: string, ms = 3200) { $('#toastK').textContent = k; $('#toastT').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastTO); toastTO = window.setTimeout(() => $('#toast').classList.remove('on'), ms); }
function seg(id: string, attr: string, val: string) { document.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === val))); }
function syncPanel() {
  seg('flowSeg', 'flow', String(flow)); seg('seasonSeg', 'season', season); seg('weatherSeg', 'weather', weather); seg('musicSeg', 'music', musicIsOn() ? '1' : '0'); seg('lineSeg', 'line', String(save.line));
  ($('#hour') as HTMLInputElement).value = String(hour);
}
function togglePanel() { const p = $('#timePanel'); p.hidden = !p.hidden; if (!p.hidden) syncPanel(); }
function toggleSound() { setSound(!soundOn()); save.sound = soundOn(); store(); $('#soundBtn').setAttribute('aria-pressed', String(soundOn())); }
function setSeason(s: Season) { season = s; save.season = s; flora.setSeason(s); world.ground.paint(s); store(); syncPanel(); }
function setWeather(w: Weather) { weather = w; save.weather = w; store(); syncPanel(); }
$('#timePanel').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.dataset.flow) { flow = +b.dataset.flow; save.flow = flow; store(); }
  if (b.dataset.season) setSeason(b.dataset.season as Season);
  if (b.dataset.weather) setWeather(b.dataset.weather as Weather);
  if (b.dataset.music) { setMusic(b.dataset.music === '1'); save.music = musicIsOn(); store(); }
  if (b.dataset.line) { save.line = +b.dataset.line; store(); }
  syncPanel();
});
$('#hour').addEventListener('input', e => { hour = +(e.target as HTMLInputElement).value; });
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'start') start();
  else if (a === 'album') openAlbum();
  else if (a === 'time') togglePanel();
  else if (a === 'photo') pendingPhoto = true;
  else if (a === 'sound') toggleSound();
  else if (a === 'use') use();
  else if (a === 'close') go('walk');
  else if (a === 'reset') { if (confirm('화첩을 비울까요? 찾은 십장생과 그림이 모두 지워집니다.')) { save.found = {}; store(); openAlbum(); updateCount(); life.cranes.forEach(c => c.s.met = false); life.deer.forEach(d => d.s.met = false); } }
});
$('#sIntro').addEventListener('click', () => nextIntro());
function updateCount() { $('#foundN').textContent = String(Object.keys(save.found).length); }
function openAlbum() {
  const el = $('#pages'); el.innerHTML = '';
  for (const t of TEN) {
    const f = save.found[t.id], d = document.createElement('div'); d.className = 'page' + (f ? ' got' : ''); d.dataset.h = t.h;
    d.innerHTML = `<div class="pic" ${f?.img ? `style="background-image:url(${f.img})"` : ''}>${f ? '' : t.h}</div><b>${t.name}<i>${t.h}</i></b><p>${f ? t.line + '<br><span style="color:var(--mute)">' + f.when + '</span>' : t.hint}</p>`;
    el.appendChild(d);
  }
  $('#timePanel').hidden = true; go('album');
}
function find(id: string) {
  if (save.found[id]) return;
  const t = TEN.find(x => x.id === id)!;
  save.found[id] = { at: Date.now(), img: '', when: `${SEASON_K[season]} · ${hourName(hour)} · ${WEATHER_K[weather]}` }; pendingThumb = id; store(); updateCount();
  $('#foundH').textContent = t.h; $('#foundName').textContent = t.name; $('#foundLine').textContent = t.line;
  $('#found').classList.add('on'); clearTimeout(foundTO); foundTO = window.setTimeout(() => $('#found').classList.remove('on'), 5200);
  sfx.found();
  if (Object.keys(save.found).length === TEN.length) setTimeout(() => toast('화첩이 다 찼다', '십장생을 모두 만났다'), 6000);
}

// ------------------------------------------------------------ title, intro
const INTRO = ['옛사람은 산수화를 방에 걸어 두고\n누워서 그 속을 거닐었다.', '이를 와유(臥遊)라 한다.', '이 그림 어딘가에\n오래 사는 열 가지가 숨어 있다.', '서두를 것 없다.\n천천히 걸으면 된다.'];
let introI = 0, introTO = 0;
function start() {
  if (screen !== 'title') return;
  initAudio(); setSound(save.sound); setMusic(save.music); $('#soundBtn').setAttribute('aria-pressed', String(save.sound));
  if (Object.keys(save.found).length) { go('walk'); return; }
  go('intro'); introI = -1; nextIntro();
}
function nextIntro() {
  clearTimeout(introTO); introI++;
  if (introI >= INTRO.length) { go('walk'); return; }
  const p = $('#introLine'); p.classList.remove('in'); setTimeout(() => { p.textContent = INTRO[introI]; p.classList.add('in'); }, introI ? 500 : 50);
  introTO = window.setTimeout(nextIntro, 4800);
}

// ------------------------------------------------------------ what the action key does here
type Act = { label: string; run: () => void } | null;
function context(): Act {
  const p = walker.s.pos, near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r, m = walker.s.mode;
  if (m === 'boat') {
    if (life.turtleNear(p) && !save.found.turtle) return { label: '거북에게 다가간다', run: () => find('turtle') };
    return { label: '배에서 내린다', run: () => { if (walker.land()) sfx.splash(); else toast('', '여기서는 내릴 곳이 없다', 1800); } };
  }
  if (m === 'sit') return { label: '일어선다', run: () => walker.stand() };
  if (walker.nearBoat()) return { label: '배에 오른다', run: () => { walker.board(); inBoatSince = tNow; sfx.splash(); } };
  if (near(SPOT.rock.x, SPOT.rock.z, 3.4)) return { label: '괴석을 쓰다듬는다', run: () => { find('stone'); walker.sit(); } };
  if (near(SPOT.pine.x, SPOT.pine.z, 4.5)) return { label: '천년송 아래 쉬어 간다', run: () => { find('pine'); walker.sit(); } };
  if (near(SPOT.herb.x, SPOT.herb.z, 2.6)) return { label: '불로초를 들여다본다', run: () => { find('herb'); walker.sit(); } };
  if (near(HUT.x, HUT.z, 6)) return { label: '툇마루에 앉는다', run: () => walker.sit() };
  if (near(PAV.x, PAV.z, PAV.r)) return { label: '정자에 앉아 쉰다', run: () => walker.sit() };
  return { label: '앉아서 바라본다', run: () => walker.sit() };
}
let act: Act = null;
function use() { if (screen === 'walk' && act) act.run(); }

// ------------------------------------------------------------ places
const PLACES: { name: string; k: string; x: number; z: number; r: number }[] = [
  { name: '폭포', k: '瀑布', x: POOL.x, z: POOL.z + 4, r: 18 },
  { name: '대숲', k: '竹林', x: GROVE.x, z: GROVE.z, r: GROVE.r },
  { name: '사슴 풀밭', k: '鹿苑', x: MEADOW.x, z: MEADOW.z, r: 14 },
  { name: '정자 언덕', k: '亭', x: HILL.x, z: HILL.z, r: 16 },
  { name: '초당', k: '草堂', x: HUT.x, z: HUT.z, r: 12 },
  { name: '호수', k: '湖', x: LAKE.x, z: LAKE.z, r: 34 },
  { name: '나무다리', k: '橋', x: rx(BRIDGE.z), z: BRIDGE.z, r: 9 },
  { name: '징검다리', k: '磴', x: rx(FORD.z), z: FORD.z, r: 8 },
  { name: '천년송', k: '松', x: SPOT.pine.x, z: SPOT.pine.z, r: 10 },
];

// ------------------------------------------------------------ main loop
const clock = new THREE.Clock(), v3 = new THREE.Vector3(), camPos = new THREE.Vector3(), headV = new THREE.Vector3();
let lastSeason: Season | null = null, gust = 0;
const WHITE = new THREE.Color(1, 1, 1);
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20); tNow += dt; U.time.value = tNow;
  const walking = screen === 'walk';
  if (lastSeason !== season) { setSeason(season); lastSeason = season; }
  // time flows; sitting lets it run faster, like watching the day turn from a bench
  const sit = walker.s.mode === 'sit';
  if (walking && flow) hour = (hour + dt * flow * (sit ? 8 : 1) / 60 * (24 / 18)) % 24;   // ~18 minutes a day, ~2 while sitting
  if (walking && sit) sittingFor += dt; else sittingFor = 0;
  // input
  let ix = 0, iz = 0;
  if (walking) {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (joy.id >= 0) { ix += joy.dx; iz -= joy.dy; }
    if ((ix || iz) && walker.s.mode === 'sit' && sittingFor > .4) walker.stand();
  }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.dx, joy.dy) > 1.05;
  const step = walker.update(dt, ix, iz, run, cam.yaw, tNow);
  if (step.stepped) sfx.step(step.surface, season === 'winter');
  if (walker.s.mode === 'boat' && Math.abs(walker.s.boatV) > .5 && Math.sin(walker.s.phase * 2.2) > .98) sfx.oar();
  const p = walker.s.pos;

  // ---- camera: follows behind; drifts back behind the walker when left alone; sitting pulls out wide and turns slowly
  const idle = tNow - cam.lastTouch > 2.5;
  if (screen === 'title' || screen === 'intro') {
    cam.orbit += dt * .03; cam.target.set(4, 6, -10); camPos.set(Math.sin(cam.orbit) * 70, 26 + Math.sin(cam.orbit * .7) * 6, -10 + Math.cos(cam.orbit) * 70 + 30);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 1.5)); camera.lookAt(cam.target);
    cam.yaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z); cam.tYaw = cam.yaw;
  } else {
    if (walker.s.mode === 'sit' || (walker.s.mode === 'boat' && !ix && !iz)) { if (idle) { cam.tYaw += dt * .05; cam.tDist = damp(cam.tDist, 16, .3, dt); cam.tPitch = damp(cam.tPitch, .16, .3, dt); } }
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
  (world.herb.glow.material as THREE.SpriteMaterial).opacity = .25 + nightK * .7;
  fx.target.rain = weather === 'rain' ? 1 : 0; fx.target.snow = weather === 'snow' ? 1 : 0;
  fx.target.petals = season === 'spring' && weather !== 'rain' ? .55 : 0; fx.target.leaves = season === 'autumn' && weather !== 'snow' ? .45 : 0;
  fx.target.flies = season === 'summer' && weather !== 'rain' ? nightK : 0;
  fx.update(camera.position, dt, sky.st.fog, sky.fog.far, L);
  post.mat.uniforms.uNight.value = nightK; post.mat.uniforms.uLine.value = [.45, 1, 1.5][save.line] ?? 1; post.mat.uniforms.uFade.value = 0;

  // ---- creatures and the 십장생 that are found by being somewhere
  const ev = life.update(dt, tNow, p, walking && walker.s.running, nightK, weather !== 'rain' && weather !== 'snow', season);
  if (walking) {
    for (const e of ev) { if (e === 'crane') { find('crane'); sfx.crane(); } else if (e === 'deer') { find('deer'); sfx.deer(); } else if (e === 'crane-fly') { sfx.flutter(); setTimeout(() => sfx.crane(), 500); } }
    if (Math.hypot(p.x - POOL.x, p.z - POOL.z) < 15) find('water');
    const atPav = Math.hypot(p.x - PAV.x, p.z - PAV.z) < PAV.r + 1.5;
    if (atPav) find('mountain');
    if (atPav && (weather === 'mist' || dawn > .3)) find('cloud');
    if (sit && sittingFor > 2 && hour > 5.4 && hour < 7.6 && weather !== 'rain' && weather !== 'snow') find('sun');
    if (walker.s.mode === 'boat' && life.turtleNear(p) && tNow - inBoatSince > 1) find('turtle');
    // place names as you arrive
    const pl = PLACES.find(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r);
    const nm = pl ? pl.name : ''; if (nm !== placeName) { placeName = nm; if (pl) toast(pl.k, pl.name, 2600); $('#place').textContent = nm; }
    act = context(); const pr = $('#prompt'); $('#promptT').textContent = act ? act.label : ''; pr.classList.toggle('off', !act);
    $('#whenS').textContent = SEASON_K[season]; $('#whenT').textContent = hourName(hour);
    if (!$('#timePanel').hidden) { ($('#hour') as HTMLInputElement).value = String(hour); $('#hourOut').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`; }
    if (tNow > 40) $('#keys').classList.add('gone');
  }

  // ---- sound follows the place
  const rd = Math.abs(p.x - rx(p.z)) - rw(p.z), riverK = p.z < 80 ? clamp(1 - rd / 28, 0, 1) : clamp(1 - (Math.hypot((p.x - LAKE.x) / LAKE.rx, (p.z - LAKE.z) / LAKE.rz) - 1) * 3, 0, .35);
  const fallK = Math.pow(clamp(1 - Math.hypot(p.x - POOL.x, p.z - POOL.z) / 75, 0, 1), 1.6);
  ambience({ wind: clamp(U.wind.value, 0, 1.2), river: riverK, fall: fallK, rain: weather === 'rain' ? 1 : 0, night: nightK,
    birds: (1 - nightK) * (weather === 'rain' ? .1 : weather === 'snow' ? .2 : 1) * (season === 'winter' ? .35 : 1) * smooth(4.8, 6, hour),
    insects: nightK * (season === 'summer' ? 1 : season === 'autumn' ? .9 : season === 'spring' ? .35 : 0) * (weather === 'rain' ? .2 : 1) });

  // ---- foliage between camera and walker thins out
  v3.copy(p).setY(p.y + 1).project(camera);
  U.pScreen.value.set((v3.x * .5 + .5) * U.res.value.x, (v3.y * .5 + .5) * U.res.value.y); U.pDepth.value = camera.position.distanceTo(p);

  post.render(scene, camera);
  if (pendingThumb) { const id = pendingThumb; pendingThumb = null; const f = save.found[id]; if (f) { f.img = snapshot(320, 200, .72); store(); } }
  if (pendingPhoto) { pendingPhoto = false; photo(); }
}

// ------------------------------------------------------------ pictures
function snapshot(w: number, h: number, q: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const sw = cv.width, sh = cv.height, k = Math.max(w / sw, h / sh), dw = sw * k, dh = sh * k;
  g.drawImage(cv, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', q);
}
/** a picture with a 화제 (title line) and the seal, saved as PNG */
function photo() {
  sfx.shutter();
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d')!;
  g.drawImage(cv, 0, 0);
  const s = c.height / 900, x = c.width - 70 * s, title = `${SEASON_K[season]} ${hourName(hour)}${placeName ? ' ' + placeName : ''}`;
  g.fillStyle = 'rgba(27,24,32,.82)'; g.font = `${46 * s}px "Nanum Brush Script", serif`; g.textAlign = 'center';
  [...title.replace(/ /g, '')].forEach((ch, i) => g.fillText(ch, x, 90 * s + i * 46 * s));
  const sy = 90 * s + title.replace(/ /g, '').length * 46 * s + 10 * s;
  g.fillStyle = '#b3262b'; g.fillRect(x - 22 * s, sy, 44 * s, 76 * s);
  g.fillStyle = '#f2ead6'; g.font = `700 ${30 * s}px "Gowun Batang", serif`; g.fillText('臥', x, sy + 32 * s); g.fillText('遊', x, sy + 66 * s);
  const a = document.createElement('a'); a.download = `와유-${SEASON_K[season]}-${Date.now()}.png`; a.href = c.toDataURL('image/png'); a.click();
  $('#app').animate([{ background: 'rgba(255,255,255,.6)' }, { background: 'transparent' }], { duration: 400 });
  toast('畵', '그림으로 남겼다', 1800);
}

// ------------------------------------------------------------ boot
// start on the east bank below the bridge, facing up the valley toward the waterfall
{ let sx = rx(34) + 12, sz = 34; for (let r = 0; r < 20 && !walkable(sx, sz); r++) sx += 1; walker.s.pos.set(sx, floorY(sx, sz), sz); }
walker.s.yaw = Math.PI; cam.tYaw = cam.yaw = 0;
camera.position.set(0, 40, 80); updateCount(); syncPanel();
$('#soundBtn').setAttribute('aria-pressed', String(save.sound));
frame();
// a handle for scripted checks during development only
if (import.meta.env.DEV) (window as any).__wayu = { renderer, walker, cam, life, setSeason, setWeather, setHour: (h: number) => { hour = h; }, setFlow: (f: number) => { flow = f; }, find, floorY };
