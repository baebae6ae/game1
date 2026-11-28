// The game: combat logic in metres, drawn as ink-wash on a 2D canvas.
import * as THREE from 'three';
import { clamp, lerp, rnd, eOut, eIn, TAU, reduceMotion } from '../core/util';
import { sfx, initAudio } from '../core/audio';
import { keys, take, press, release, releaseAll, KEYMAP, Action } from '../core/input';
import { BU } from '../ink/draw';
import { InkHero, HeroId, BOX } from '../ink/heroes';
import { POSES, Pose } from '../ink/rig';
import { InkFoe, TONE, HIT_TONE } from '../ink/foes';
import { InkFX, Pal } from '../ink/fx';
import { paperURL } from '../ink/stage';
import { buildWorld } from '../ink/world3d';
import { portrait } from '../ink/portrait';
import { PLAYERS, ORDER, ATK, ETYPE, EType, PlayerCfg } from './data';
import { Hud } from './hud';

const BOUND = 34, PIV = 1.3, TIME = 1.12;   // TIME > 1: everything runs a little quicker than real time

export type RunResult = { cleared: boolean; score: number; maxCombo: number; kills: number; time: number; hpLeft: number; char: string };
export type GameHooks = { onCharChange(id: string): void; onEnd(r: RunResult): void; onPauseRequest(): void };

// 제1장 「한양 거리」 — waves of the first night
const WAVES: { g: number; d: number; w: number; name: string }[] = [
  { g: 3, d: 0, w: 0, name: '저잣거리' }, { g: 3, d: 0, w: 2, name: '종루 앞' }, { g: 3, d: 1, w: 2, name: '육조 거리' },
  { g: 4, d: 1, w: 3, name: '광통교' }, { g: 4, d: 2, w: 3, name: '저승문 아래' },
];
const PAL: Record<string, Pal> = { gangrim: 'spirit', taeho: 'gold', seolhwa: 'fox' };
const KIND: Record<string, string> = { g1: 'cut1', a1: 'cut1', g2: 'cut2', a2: 'cut2', g3: 'thrust', a3: 'ring', spin: 'ring', g4: 'slam', a4: 'slam', up: 'rise' };
// metres → ink units (y down)
const X = (m: number) => m / BU, Y = (m: number) => -m / BU;

export function startGame(stage: HTMLElement, hooks: GameHooks) {
  const onCharChange = hooks.onCharChange;
  const cv = stage.querySelector('#gl') as HTMLCanvasElement, fxc = stage.querySelector('#fx') as HTMLCanvasElement;
  // 3D paper stage (WebGL) + one 2D "action pane" standing at z = 0 that carries every ink actor and effect
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0xebe3d1, 0);
  stage.style.backgroundImage = `url(${paperURL()})`;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 16 / 9, .1, 500);
  const world = buildWorld(scene);
  const pane = document.createElement('canvas'), g = pane.getContext('2d')!;
  const paneTex = new THREE.CanvasTexture(pane); paneTex.colorSpace = THREE.SRGBColorSpace; paneTex.generateMipmaps = false; paneTex.minFilter = THREE.LinearFilter;
  const paneMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: paneTex, transparent: true, depthWrite: false, fog: false }));
  paneMesh.renderOrder = 10; scene.add(paneMesh);
  // the world dims behind the fight during an ultimate
  const dimmer = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshBasicMaterial({ color: 0x15121b, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  dimmer.position.set(0, 0, -.6); dimmer.renderOrder = 5; scene.add(dimmer);
  const shadows: THREE.Mesh[] = [];
  const fx = new InkFX(), hud = new Hud(stage, fxc);
  let W = 1, H = 1, DPR = 1, U = 60;   // U: CSS px per metre on the z = 0 plane at the resting camera distance
  const PANE = { x0: 0, y0: -1, w: 30, h: 13, pp: 60 };   // pane rectangle in metres + pane px per metre

  // ------------------------------------------------------------ state
  const G = { t: 0, stop: 0, ts: 1, tsHold: 0, shake: 0, combo: 0, comboT: 0, gauge: 0, wave: 0, perfectT: 0, started: false, active: false, paused: false, over: false, intro: 0, ult: null as any, chain: null as any, kills: 0, score: 0, maxCombo: 0, runTime: 0, queue: [] as { type: string; at: number; side: number }[], nextAt: 0 };
  const heroes: Partial<Record<HeroId, InkHero>> = {};
  const heroOf = (id: string) => (heroes[id as HeroId] ||= new InkHero(id as HeroId));
  const pl = {
    cfg: PLAYERS.gangrim as PlayerCfg, x: -6, y: 0, vx: 0, vy: 0, face: 1, ground: true, jumps: 0, airBlinks: 0, airAtk: 0, st: 'move', t: 0, atk: null as string | null,
    hitSet: new Set<number>(), hitN: 0, fxDone: false, iframe: 0, flick: 0, blinkCd: 0, specCd: 0, hp: 90, rot: 0, rotV: 0, runP: 0, flash: 0,
    lastAtkEnd: -9, sq: 0, lastNext: null as string | null, launched: false, arcPending: null as any, hero: heroOf('gangrim'), down: 0,
  };
  const pal = (): Pal => PAL[pl.cfg.id];
  const ghostOf = (a = .45, life = .3) => { const h = pl.hero; fx.ghost(h.cv, X(pl.x) - BOX.x, Y(pl.y) - BOX.top, BOX.x * 2, BOX.top + BOX.bot, a, life, pal()); };

  type Enemy = { id: number; type: string; T: EType; x: number; y: number; vx: number; vy: number; face: number; hp: number; st: string; t: number; stun: number; foe: InkFoe; flash: number; shk: number; cd: number; rot: number; bounced: boolean; dead: boolean; fade: number; poise: number; spawnT: number; killed: boolean; hitDone?: boolean; seed: number };
  const enemies: Enemy[] = []; let eid = 0;
  const alive = () => enemies.filter(e => !e.dead && e.hp > 0);
  function spawnEnemy(type: string, x: number) {
    const T = ETYPE[type];
    const e: Enemy = { id: eid++, type, T, x: clamp(x, -BOUND, BOUND), y: T.fly ? T.hover! + 1.5 : 0, vx: 0, vy: 0, face: x > pl.x ? -1 : 1, hp: T.hp, st: 'idle', t: 0, stun: 0, foe: new InkFoe(T.kind), flash: 0, shk: 0, cd: rnd(.6, 1.6), rot: 0, bounced: false, dead: false, fade: 1, poise: 0, spawnT: .35, killed: false, seed: Math.random() * 100 };
    fx.smoke(X(e.x), Y(e.y + .6), 10, 1.2, .26); fx.soul(X(e.x), Y(e.y + 1.2), 6, 1, 'spirit'); enemies.push(e); return e;
  }
  function nextWave() {
    const Wv = WAVES[G.wave]; G.wave++;
    for (let i = 0; i < Wv.g; i++) G.queue.push({ type: 'grunt', at: G.t + .3 + i * .18, side: i % 2 ? 1 : -1 });
    for (let i = 0; i < Wv.d; i++) G.queue.push({ type: 'dokkaebi', at: G.t + .8 + i * .4, side: i % 2 ? -1 : 1 });
    for (let i = 0; i < Wv.w; i++) G.queue.push({ type: 'wraith', at: G.t + 1.4 + i * .5, side: i % 2 ? 1 : -1 });
    hud.banner(`${Wv.name} · ${G.wave} / ${WAVES.length}`);
  }
  function processQueue() {
    for (let i = G.queue.length - 1; i >= 0; i--) { const q = G.queue[i]; if (G.t >= q.at) { spawnEnemy(q.type, pl.x + q.side * rnd(8, 12)); G.queue.splice(i, 1); } }
  }
  const result = (cleared: boolean): RunResult => ({ cleared, score: Math.round(G.score), maxCombo: G.maxCombo, kills: G.kills, time: G.runTime, hpLeft: pl.hp / pl.cfg.hp, char: pl.cfg.id });

  // ------------------------------------------------------------ combat
  const addShake = (v: number) => { if (!reduceMotion) G.shake = Math.min(1.3, G.shake + v); };
  const hitstop = (t: number) => { G.stop = Math.max(G.stop, t); };
  const slowmo = (ts: number, hold: number) => { G.ts = ts; G.tsHold = hold; };
  function addCombo() { G.combo++; G.comboT = 2.2; G.gauge = Math.min(100, G.gauge + 1.5); G.maxCombo = Math.max(G.maxCombo, G.combo); hud.combo(G.combo); }
  type HitOpt = { dmg: number; kb: [number, number]; stop?: number; heavy?: boolean; launch?: boolean; shake?: number; dir?: number; pal?: Pal; hy?: number };
  function hitEnemy(e: Enemy, o: HitOpt) {
    if (e.dead) return; const dir = o.dir || pl.face;
    e.hp -= o.dmg; e.flash = .09; e.shk = o.stop || .06; G.score += o.dmg * (1 + G.combo / 40);
    const armored = e.T.armor && !o.heavy && !o.launch && e.st !== 'air' && e.st !== 'down' && (e.poise += o.dmg) < 40;
    if (!armored) {
      e.poise = 0; let kx = o.kb[0] * dir, ky = o.kb[1]; if (e.T.armor) { kx *= .6; ky *= .65; }
      const airborne = e.y > .05 || ky > 4 || e.st === 'air';
      if (e.T.fly && e.hp > 0) { e.vx = kx * .7; e.vy = clamp(ky * .25, -3, 4); e.st = 'hurt'; e.stun = o.heavy ? .55 : .35; e.t = 0; }
      else if (airborne) { e.vx = kx; e.st = 'air'; e.vy = ky !== 0 ? ky : Math.max(e.vy, 4.5); if (o.kb[1] < 0) e.vy = o.kb[1] * 4; e.bounced = false; }
      else { e.vx = kx; e.st = 'hurt'; e.stun = o.heavy ? .6 : .38; e.t = 0; }
    }
    e.face = -dir;
    const hx = e.x - dir * .2, hy = e.y + (o.hy || 1.4);
    fx.splat(X(hx), Y(hy), dir, o.heavy ? 22 : 12, o.heavy ? 1.45 : 1, o.pal || pal());
    hitstop(o.stop || .05); addShake((o.shake || .1) * .85);
    hud.number(hx, hy + .6, o.dmg, !!o.heavy); addCombo(); sfx.hit(o.heavy);
    if (e.hp <= 0 && !e.killed) { e.killed = true; if (e.st !== 'air') { e.st = 'air'; e.vy = Math.max(e.vy, 7); e.vx = dir * Math.max(Math.abs(e.vx), 6); } }
  }
  const boxHit = (e: Enemy, x0: number, x1: number, y0: number, y1: number) => e.x + e.T.w > x0 && e.x - e.T.w < x1 && e.y + e.T.h > y0 && e.y < y1;
  const aoe = (x: number, y: number, r: number, o: HitOpt) => { for (const e of alive()) if (Math.abs(e.x - x) < r && e.y < y + 3) hitEnemy(e, { dir: Math.sign(e.x - x) || pl.face, ...o }); };
  function hurtPlayer(d: number, dir: number) {
    if (pl.hp <= 0) return;
    if (pl.cfg.armor && pl.st === 'atk') { pl.hp = Math.max(1, pl.hp - Math.round(d * .5)); pl.flash = .08; addShake(.2); sfx.hurt(); fx.splat(X(pl.x), Y(pl.y + 1.3), -dir, 6, .7, 'blood'); hud.number(pl.x, pl.y + 2.8, d * .5, false, '#b3262b'); return; }
    pl.hp = Math.max(0, pl.hp - d); pl.st = 'hurt'; pl.t = 0; pl.vx = dir * 7; pl.vy = pl.ground ? 4 : pl.vy; pl.ground = false; pl.flash = .1; pl.iframe = .6; pl.flick = .6; pl.atk = null; pl.rot = 0;
    G.combo = 0; G.comboT = 0; hud.combo(0); addShake(.4); hitstop(.07); sfx.hurt(); fx.splat(X(pl.x), Y(pl.y + 1.3), dir, 14, 1, 'blood');
    hud.number(pl.x, pl.y + 2.8, d, false, '#b3262b');
    if (pl.hp <= 0 && !G.over) { G.over = true; G.active = false; releaseAll(); slowmo(.25, 1.2); hud.banner('쓰러졌다'); setTimeout(() => hooks.onEnd(result(false)), 1800); }
  }

  // projectiles (fox fire, sword wave)
  type Proj = { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; hit: Set<Enemy>; pierce: boolean; delay: number; orb: number; homing: boolean; spd: number; target: Enemy | null; glow: boolean; size: number; trail?: Pal; hitOpt: HitOpt };
  const projs: Proj[] = [];
  function spawnProj(o: Partial<Proj>) {
    const p: Proj = { x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1.6, r: .9, hit: new Set(), pierce: false, delay: 0, orb: 0, homing: false, spd: 16, target: null, glow: false, size: 1.1, hitOpt: { dmg: 5, kb: [2, 2] }, ...o };
    projs.push(p); return p;
  }
  function updProjs(dt: number) {
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i]; p.t += dt;
      if (p.delay > 0) { p.delay -= dt; const a = p.orb + G.t * 7; p.x = pl.x + Math.cos(a) * 1.4; p.y = pl.y + 1.7 + Math.sin(a) * 1.0; }
      else {
        if (p.homing) {
          let tg = p.target && !p.target.dead && p.target.hp > 0 ? p.target : null;
          if (!tg) { let best = 1e9; for (const e of alive()) { const d = Math.abs(e.x - p.x); if (d < best) { best = d; tg = e; } } p.target = tg; }
          if (tg) { const dx = tg.x - p.x, dy = tg.y + 1.3 - p.y, d = Math.hypot(dx, dy) || 1; p.vx = lerp(p.vx, dx / d * p.spd, 1 - Math.exp(-9 * dt)); p.vy = lerp(p.vy, dy / d * p.spd, 1 - Math.exp(-9 * dt)); }
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.trail && Math.random() < .5) fx.soul(X(p.x), Y(p.y), 1, .7, p.trail);
        for (const e of alive()) {
          if (p.hit.has(e)) continue;
          if (Math.abs(e.x - p.x) < p.r + e.T.w && p.y > e.y - .3 && p.y < e.y + e.T.h + .3) { p.hit.add(e); hitEnemy(e, { dir: Math.sign(p.vx) || pl.face, hy: p.y - e.y, ...p.hitOpt }); if (!p.pierce) { p.life = 0; break; } }
        }
      }
      if (p.life <= 0 || p.x < -BOUND - 6 || p.x > BOUND + 6) { if (p.glow) { fx.soul(X(p.x), Y(p.y), 8, 1, p.trail || 'fox'); fx.ring(X(p.x), Y(p.y), 2, 18, .25, p.trail || 'fox'); } projs.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------ player actions
  function setChar(id: string) {
    if (id === pl.cfg.id || G.ult || G.chain || pl.st === 'leap') return;
    const ratio = pl.hp / pl.cfg.hp; pl.cfg = PLAYERS[id]; pl.hp = Math.max(1, Math.round(ratio * pl.cfg.hp));
    pl.st = 'move'; pl.atk = null; pl.blinkCd = 0; pl.specCd = 0; pl.rot = 0; pl.hero = heroOf(id); pl.hero.face = pl.face;
    hud.setAccent(pl.cfg.accent, pl.cfg.name); onCharChange(id);
    if (G.started) { fx.smoke(X(pl.x), Y(pl.y + 1), 12, 1.2, .25); fx.soul(X(pl.x), Y(pl.y + 1.3), 14, 1.2, pal()); fx.ring(X(pl.x), Y(pl.y + .1), 6, 110, .4, pal(), .25); sfx.blink(); hud.banner(pl.cfg.name); }
  }
  function startAtk(name: string) {
    const A = ATK[name]; pl.st = 'atk'; pl.atk = name; pl.t = 0; pl.hitN = 0; pl.hitSet = new Set(); pl.launched = false; pl.fxDone = false;
    if (keys.left && !keys.right) pl.face = -1; else if (keys.right && !keys.left) pl.face = 1;
    if (A.air) { pl.vy = Math.max(pl.vy, 2.5); pl.airAtk++; }
    if (A.spin) pl.rotV = -pl.face * TAU * 3.2;
    sfx.swing(A.sfx); const [t, ay, sc] = A.arc; pl.arcPending = { type: t, y: ay, sc, at: A.hit[0] * .75 };
    pl.sq = -.6;
  }
  function doBlink() {
    const B = pl.cfg.blink; if (pl.blinkCd > 0) return false; if (!pl.ground && pl.airBlinks >= B.air) return false;
    let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.up ? 1 : 0) - (keys.down && !pl.ground ? 1 : 0); if (!dx && !dy) dx = pl.face;
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    const x0 = pl.x, y0 = pl.y, x1 = clamp(x0 + dx * B.dist, -BOUND, BOUND), y1 = Math.max(0, y0 + dy * B.dist);
    let perfect = false;
    for (const e of alive()) if (Math.abs(e.x - x0) < e.T.range + 1.2 && y0 < 2.5 && ((e.st === 'wind' && e.t > e.T.wind - .26) || (e.st === 'atk' && e.t < e.T.atk))) perfect = true;
    ghostOf(.55, .45); fx.smoke(X(x0), Y(y0 + 1.2), 5, 1, .14); fx.soul(X(x0), Y(y0 + 1.2), 9, 1.2, pal()); fx.streaks(X(x0), Y(y0), 10, 1, pal());
    let pierced = 0;
    if (!B.smash) for (const e of alive()) {
      const ex = e.x, ey = e.y + 1.2, t = clamp(((ex - x0) * (x1 - x0) + (ey - (y0 + 1.2)) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1), 0, 1);
      if (Math.hypot(ex - (x0 + (x1 - x0) * t), ey - (y0 + 1.2 + (y1 - y0) * t)) < 1.2) {
        pierced++; const ee = e;
        setTimeout(() => hitEnemy(ee, { dmg: pl.cfg.id === 'gangrim' ? 7 : 9, kb: [2, ee.y > .1 ? 5 : 2.5], stop: .06, dir: Math.sign(x1 - x0) || pl.face, shake: .18, hy: 1.2 }), 40 + pierced * 25);
      }
    }
    fx.line(X(x0), Y(y0 + 1.15), X(x1), Y(y1 + 1.15), pierced ? 9 : 5, pierced ? .4 : .26, 0, pal());
    pl.x = x1; pl.y = y1; if (dx) pl.face = Math.sign(dx);
    pl.vx = dx * 7; pl.vy = dy > 0 ? dy * 8 : (pl.ground ? 0 : Math.max(pl.vy, 1)); pl.ground = pl.y <= .001; if (!pl.ground) pl.airBlinks++;
    pl.st = 'blink'; pl.t = 0; pl.iframe = .26; pl.blinkCd = B.cd; pl.rot = 0;
    fx.soul(X(x1), Y(y1 + 1.2), 7, 1, pal()); fx.ring(X(x1), Y(y1 + 1.2), 30, 4, .2, pal()); sfx.blink(); addShake(.05);
    if (B.smash) { fx.quake(X(x1), 'gold', .7); addShake(.2); aoe(x1, y1, 2.8, { dmg: 8, kb: [5, 4], stop: .06, shake: .15, pal: 'gold' }); }
    if (perfect) { G.perfectT = 1.4; slowmo(.2, .22); G.gauge = Math.min(100, G.gauge + 15); sfx.perfect(); hud.flash = Math.max(hud.flash, .14); hud.banner('완벽 회피'); hud.vignette(true); }
    return true;
  }
  function doSpecial() {
    if (pl.specCd > 0 || G.ult || G.chain) return; const id = pl.cfg.special;
    if (id === 'chain') {
      const list = alive().filter(e => Math.abs(e.x - pl.x) < 17).sort((a, b) => Math.abs(a.x - pl.x) - Math.abs(b.x - pl.x)).slice(0, 6);
      if (!list.length) { doBlink(); return; }
      pl.specCd = 2.5; G.chain = { list, i: 0, t: 0, phase: 0, bombs: [] }; pl.st = 'chain'; pl.t = 0; pl.iframe = 9; pl.rot = 0; sfx.charge(); slowmo(.8, .4);
    } else if (id === 'leap') {
      let tg: Enemy | null = null, best = 1e9; for (const e of alive()) { const d = Math.abs(e.x - pl.x); if (d < best && d < 16) { best = d; tg = e; } }
      const tx = clamp(tg ? tg.x : pl.x + pl.face * 6, -BOUND, BOUND);
      pl.specCd = 3; pl.st = 'leap'; pl.t = 0; pl.iframe = 9; pl.vy = 19; pl.ground = false; pl.rot = 0; pl.vx = (tx - pl.x) / (2 * 19 / 44); pl.face = tx >= pl.x ? 1 : -1;
      sfx.roar(); fx.ring(X(pl.x), 0, 10, 140, .4, 'gold', .2); fx.dust(X(pl.x), 14, 1.4); aoe(pl.x, pl.y, 4.5, { dmg: 4, kb: [3, 3], stop: .03, pal: 'gold' });
    } else {
      pl.specCd = 2.2; sfx.fox(); const targets = alive().sort((a, b) => Math.abs(a.x - pl.x) - Math.abs(b.x - pl.x));
      for (let i = 0; i < 5; i++) spawnProj({ x: pl.x, y: pl.y + 1.7, orb: i * TAU / 5, delay: .25 + i * .07, homing: true, spd: 17, target: targets[i % Math.max(1, targets.length)] || null, glow: true, size: 1.1, trail: 'fox', life: 2.2, hitOpt: { dmg: 9, kb: [3, 6], stop: .05, shake: .15, pal: 'fox' } });
      fx.ring(X(pl.x), Y(pl.y + 1.4), 6, 70, .4, 'fox'); fx.soul(X(pl.x), Y(pl.y + 1.4), 16, 1.3, 'fox');
    }
  }
  function doUlt() {
    if (G.gauge < 100 || G.ult || G.chain || pl.st === 'leap') return;
    G.gauge = 0; G.ult = { id: pl.cfg.ult, t: 0, n: 0, stepT: 0, phase: 0, cam: { yaw: .78, d: 12.5, ty: 2.4 }, release: false };
    pl.st = 'ult'; pl.t = 0; pl.iframe = 99; pl.rot = 0;
    hud.cutin(pl.cfg.ultName, portrait(pl.cfg.id as HeroId, 'g4w', 240, 240));
    sfx.charge(); hud.flash = Math.max(hud.flash, .16);
  }

  // ------------------------------------------------------------ update: player
  function updatePlayer(dt: number) {
    let A = pl.atk ? ATK[pl.atk] : null; const cfg = pl.cfg;
    pl.blinkCd -= dt; pl.specCd -= dt; pl.iframe -= dt; pl.flash -= dt;
    const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const canAct = pl.st === 'move' || pl.st === 'blink' || (pl.st === 'atk' && pl.t > A!.hit[A!.hit.length - 1] + .02);
    const canCancel = pl.st !== 'chain' && pl.st !== 'ult' && pl.st !== 'hurt' && pl.st !== 'leap';
    if (canCancel && take('blink', 150)) { if (doBlink()) return; }
    if (canCancel && take('special')) { doSpecial(); if (pl.st === 'chain' || pl.st === 'leap') return; }
    if (canCancel && take('ult')) { doUlt(); if (pl.st === 'ult') return; }
    if ((pl.st === 'move' || pl.st === 'blink' || pl.st === 'atk') && (pl.st !== 'atk' || pl.t > A!.hit[0] + .04)) {
      if (take('jump', 160) && (pl.ground || pl.jumps < cfg.jumps)) {
        if (pl.st === 'atk') { pl.st = 'move'; pl.atk = null; }
        pl.vy = pl.ground ? cfg.jumpV : cfg.jumpV - 1.5;
        if (!pl.ground) { fx.ring(X(pl.x), Y(pl.y + .2), 4, 34, .25, pal(), .35); fx.soul(X(pl.x), Y(pl.y + .3), 5, .8, pal()); } else fx.dust(X(pl.x), 6);
        pl.jumps++; pl.ground = false; sfx.swing(.6);
      }
    }
    if (canAct && take('atk', 200)) {
      if (pl.ground) {
        if (keys.up) startAtk(cfg.up);
        else {
          const L = cfg.combo, ci = pl.atk ? L.indexOf(pl.atk) : -1; let n = L[0];
          if (pl.st === 'atk' && ci >= 0 && ci + 1 < L.length) n = L[ci + 1]; else if (pl.st !== 'atk' && G.t - pl.lastAtkEnd < .25 && pl.lastNext) n = pl.lastNext;
          startAtk(n);
        }
      } else if (keys.down) { pl.st = 'slam'; pl.atk = null; pl.t = 0; pl.vy = -36; pl.vx = pl.face * 3; pl.rot = 0; sfx.swing(.5); }
      else {
        const L = cfg.air, ci = pl.atk ? L.indexOf(pl.atk) : -1; let n: string | null = null;
        if (pl.st === 'atk' && ci >= 0) { if (ci + 1 < L.length) n = L[ci + 1]; } else if (pl.airAtk < L.length + 1) n = L[0];
        if (n) startAtk(n);
      }
    }
    const st = pl.st; A = pl.atk ? ATK[pl.atk] : null;
    if (st === 'move' || st === 'blink') {
      const max = cfg.spd * 1.08, acc = (pl.ground ? cfg.acc : cfg.acc * .55) * 1.15;
      if (ax) { pl.vx += ax * acc * dt; pl.face = ax; } else if (pl.ground) pl.vx *= Math.exp(-14 * dt); else pl.vx *= Math.exp(-2 * dt);
      pl.vx = clamp(pl.vx, -max - (st === 'blink' ? 4 : 0), max + (st === 'blink' ? 4 : 0));
      if (st === 'blink') { pl.t += dt; if (pl.t > .11) pl.st = 'move'; }
    } else if (st === 'atk' && A) {
      pl.t += dt; const k = pl.t / A.dur, f = pl.face;
      if (pl.arcPending && pl.t >= pl.arcPending.at) {
        const a = pl.arcPending; pl.arcPending = null; pl.sq = 1;
        ghostOf(.4, .16);
        if (pl.ground) fx.dust(X(pl.x - f * .4), 3, .6);
        const heavyPal: Pal = A.heavy && cfg.id === 'taeho' ? 'fire' : pal();
        const sc = clamp(a.sc * .82, .8, 1.5);
        let kind = KIND[a.type] || 'cut1'; if (A.flip) kind = kind === 'cut1' ? 'cut2' : kind === 'cut2' ? 'cut1' : kind;
        if (a.type === 'g3') for (let i = 0; i < 4; i++) { const yy = Y(pl.y + .9 + rnd(-.25, .45)); fx.line(X(pl.x + f * .3), yy, X(pl.x + f * (2.4 * sc)), yy + rnd(-4, 4), 6 * sc, .2, i * .055, heavyPal); }
        else fx.slash(kind, X(pl.x), Y(pl.y), f, heavyPal, sc, { life: A.heavy ? .4 : .28 });
      }
      if (A.lunge && pl.ground) pl.vx = f * A.lunge * Math.max(0, 1 - k * 1.6); else if (!A.air) pl.vx *= Math.exp(-10 * dt);
      if (A.air) { pl.vy = Math.max(pl.vy, A.spin ? 1 : -.5); pl.vx *= Math.exp(-6 * dt); }
      if (!pl.fxDone && pl.t >= A.hit[0]) {
        pl.fxDone = true;
        if (A.quake) {
          const qx = pl.x + f * 2; fx.quake(X(qx), 'fire', 1.3); fx.dust(X(qx), 16, 1.8);
          const bx = f > 0 ? pl.x + A.box[0] : pl.x - A.box[1], bx1 = f > 0 ? pl.x + A.box[1] : pl.x - A.box[0];
          for (const e of alive()) if (Math.abs(e.x - qx) < A.quake && e.y < 1.5 && !boxHit(e, bx, bx1, pl.y + A.box[2], pl.y + A.box[3])) hitEnemy(e, { dmg: 12, kb: [4, 8], stop: .06, heavy: true, launch: true, dir: Math.sign(e.x - pl.x) || f, shake: .2, pal: 'fire' });
        }
        if (A.wave) {
          sfx.fox(); spawnProj({ x: pl.x + f * 1.6, y: pl.y + 1.3, vx: f * 20, life: .55, r: 1.2, pierce: true, hitOpt: { dmg: 10, kb: [6, 3], stop: .06, shake: .15, pal: 'fox' } });
          fx.slash('wave', X(pl.x + f * 1.6), Y(pl.y + 1.3), f, 'fox', 1.1, { vx: X(f * 20), life: .55 });
        }
      }
      for (let h = 0; h < A.hit.length; h++) {
        const t0 = A.hit[h]; if (!(pl.t >= t0 && pl.hitN === h)) continue;
        const b = A.box, x0 = f > 0 ? pl.x + b[0] : pl.x - b[1], x1 = f > 0 ? pl.x + b[1] : pl.x - b[0];
        for (const e of alive()) {
          const key = e.id * 10 + h; if (pl.hitSet.has(key)) continue;
          if (boxHit(e, x0, x1, pl.y + b[2], pl.y + b[3])) { pl.hitSet.add(key); hitEnemy(e, { dmg: A.dmg, kb: A.kb, stop: A.stop, heavy: A.heavy, launch: A.launch, shake: A.shake, pal: A.heavy && cfg.id === 'taeho' ? 'fire' : pal() }); }
        }
        if (pl.t >= t0 + A.act) pl.hitN = h + 1;
      }
      if (A.launch && pl.t >= A.hit[0] + .02 && pl.ground && !pl.launched) { pl.vy = 19; pl.ground = false; pl.launched = true; pl.jumps = 1; pl.airAtk = 0; }
      if (pl.t >= A.dur) { pl.lastAtkEnd = G.t; const L = cfg.combo, ci = L.indexOf(pl.atk!); pl.lastNext = !A.air && ci >= 0 && ci + 1 < L.length ? L[ci + 1] : null; pl.st = 'move'; pl.atk = null; pl.launched = false; }
    } else if (st === 'slam') { pl.t += dt; pl.vy = -36; if (Math.random() < .5) fx.soul(X(pl.x), Y(pl.y + 1), 1, .8, pal()); if (pl.t > .02 && Math.random() < .5) ghostOf(.35, .18); }
    else if (st === 'leap') { pl.t += dt; if (Math.random() < .6) ghostOf(.35, .2); }
    else if (st === 'hurt') { pl.t += dt; pl.vx *= Math.exp(-6 * dt); if (pl.t > .32) pl.st = 'move'; }
    else if (st === 'chain') { updateChain(dt); return; }
    else if (st === 'ult') return;
    // physics
    const grav = pl.st === 'atk' && A && A.air ? 16 : pl.st === 'blink' ? 20 : 44;
    if (!pl.ground) { pl.vy -= grav * dt; pl.vy = Math.max(pl.vy, -42); }
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    if (pl.x < -BOUND) { pl.x = -BOUND; pl.vx = 0; } if (pl.x > BOUND) { pl.x = BOUND; pl.vx = 0; }
    if (pl.y <= 0) {
      if (!pl.ground) {
        if (pl.st === 'slam') {
          pl.st = 'move'; pl.vx = 0; const S = cfg.slam;
          fx.quake(X(pl.x), cfg.id === 'taeho' ? 'fire' : pal(), S.r / 4.5); fx.dust(X(pl.x), 14, 1.5); fx.flash(X(pl.x), -6, 16, pal());
          addShake(.4 + S.dmg / 40); hitstop(.08); sfx.hit(true);
          aoe(pl.x, 0, S.r * .8, { dmg: S.dmg, kb: [4, 10], stop: .09, heavy: true, launch: true, shake: .2, hy: .8 });
        } else if (pl.st === 'leap') {
          pl.st = 'move'; pl.vx = 0; pl.iframe = .3;
          fx.quake(X(pl.x), 'fire', 2); fx.dust(X(pl.x), 26, 2.2); fx.flash(X(pl.x), -10, 26, 'gold');
          for (let i = -1; i <= 1; i++) fx.line(X(pl.x + i * 1.1 - 1.2), Y(3.2), X(pl.x + i * 1.1 + .4), Y(.1), i ? 6 : 9, .35, 0, i ? 'gold' : 'fire');
          addShake(.9); hitstop(.14); sfx.boom(); hud.flash = Math.max(hud.flash, .1);
          aoe(pl.x, 0, 6, { dmg: 28, kb: [7, 12], stop: .12, heavy: true, launch: true, shake: .2, pal: 'fire', hy: 1 });
        } else fx.dust(X(pl.x), 5, .8);
        if (pl.st === 'atk' && A && A.air) { pl.st = 'move'; pl.atk = null; }
      }
      pl.y = 0; pl.vy = Math.max(0, pl.vy); pl.ground = true; pl.jumps = 0; pl.airBlinks = 0; pl.airAtk = 0;
    } else { pl.ground = false; if (pl.jumps === 0) pl.jumps = 1; }
    if (pl.st === 'atk' && A && A.spin) pl.rot += pl.rotV * dt; else pl.rot = 0;
    if (Math.abs(pl.vx) > 10 && Math.random() < .35) ghostOf(.2, .18);
  }
  function updateChain(dt: number) {
    const C = G.chain; C.t += dt;
    if (C.phase === 0) {
      if (C.t >= .07) {
        C.t = 0; const e: Enemy = C.list[C.i];
        if (e && !e.dead) {
          const side = (C.i % 2 ? 1 : -1) * (e.x > pl.x ? 1 : -1); ghostOf(.5, .25); const ox = pl.x, oy = pl.y;
          pl.x = clamp(e.x - side * 1.3, -BOUND, BOUND); pl.y = e.y; pl.face = e.x > pl.x ? 1 : -1;
          fx.line(X(ox), Y(oy + 1.2), X(pl.x), Y(pl.y + 1.2), 6, .2, 0, 'spirit');
          fx.slash(C.i % 2 ? 'cut2' : 'cut1', X(pl.x), Y(pl.y), pl.face, 'spirit', 1);
          hitEnemy(e, { dmg: 6, kb: [0, 0], stop: .02, shake: .12, dir: pl.face }); e.st = 'hurt'; e.stun = 2; e.vx = 0;
          C.bombs.push({ x: pl.x, y: pl.y, e }); ghostOf(.7, .6); sfx.blink();
        }
        C.i++; if (C.i >= C.list.length) { C.phase = 1; C.t = 0; }
      }
    } else if (C.phase === 1) {
      if (C.t > .26) {
        C.phase = 2; C.t = 0;
        for (const b of C.bombs) {
          const e: Enemy = b.e; fx.ring(X(b.x), Y(b.y + 1.2), 6, 70, .35, 'spirit'); fx.soul(X(b.x), Y(b.y + 1.2), 14, 1.4, 'spirit'); fx.flash(X(b.x), Y(b.y + 1.2), 18, 'spirit');
          if (!e.dead) hitEnemy(e, { dmg: 16, kb: [2, 11], stop: .1, heavy: true, launch: true, shake: .3, dir: Math.sign(e.x - b.x) || 1 });
        }
        sfx.boom(); hud.flash = Math.max(hud.flash, .12); addShake(.6);
      }
    } else if (C.t > .15) { G.chain = null; pl.st = 'move'; pl.iframe = .3; pl.vy = 6; pl.ground = false; }
  }

  // ------------------------------------------------------------ ultimates
  const endUlt = () => { G.ult = null; pl.st = 'move'; pl.iframe = .5; pl.y = Math.max(0, pl.y); pl.ground = pl.y <= 0; hud.cutEnd(); };
  const nearest = () => { let tg: Enemy | null = null, best = 1e9; for (const e of alive()) { const d = Math.abs(e.x - pl.x); if (d < best) { best = d; tg = e; } } return tg; };
  const ULTS: Record<string, (U: any, rdt: number) => void> = {
    moon(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); U.cam = { yaw: .55, d: 13, ty: 2.4 }; } }
      else if (U.phase === 1) {
        U.stepT -= rdt;
        if (U.stepT <= 0 && U.n < 16) {
          U.stepT = .075; U.n++; const al = alive(), e = al.length ? al[U.n % al.length] : null, ox = pl.x, oy = pl.y;
          ghostOf(.6, .4);
          if (e) { pl.x = clamp(e.x + rnd(-2.2, 2.2), -BOUND, BOUND); pl.y = Math.max(0, e.y + rnd(-.3, 1.8)); pl.face = e.x > pl.x ? 1 : -1; hitEnemy(e, { dmg: 5, kb: [0, 1.2], stop: .02, shake: .1, dir: pl.face }); e.st = 'air'; e.vy = Math.max(1.5, e.vy * .3); e.vx *= .2; }
          else { pl.x = clamp(pl.x + rnd(-5, 5), -BOUND, BOUND); pl.y = rnd(0, 3); }
          fx.line(X(ox), Y(oy + 1.2), X(pl.x), Y(pl.y + 1.2), 7, .3, 0, 'spirit');
          fx.slash(Math.random() < .5 ? 'cut1' : 'cut2', X(pl.x), Y(pl.y), pl.face, U.n % 3 ? 'spirit' : 'gold', 1.3, { rz: rnd(-.8, .8) });
          sfx.blink();
        }
        if (U.n >= 16 && U.stepT <= 0) { U.phase = 2; U.t = 0; pl.y = 0; U.cam = { yaw: .18, d: 11, ty: 2.4 }; }
      } else if (U.phase === 2) {
        if (U.t > .45) {
          U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 17.6, ty: 2.5 };
          fx.slash('big', X(pl.x), Y(pl.y), pl.face, 'gold', 1.2, { life: .5 });
          for (const e of alive()) hitEnemy(e, { dmg: 38, kb: [6, 13], stop: .18, heavy: true, launch: true, shake: .2, dir: Math.sign(e.x - pl.x) || 1, pal: 'fire' });
          hud.flash = .3; addShake(1.1); sfx.boom(); hitstop(.22); fx.ring(X(pl.x), 0, 20, 420, .6, 'gold', .2);
        }
      } else if (U.t > .8) endUlt();
    },
    tiger(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); sfx.roar(); fx.dust(X(pl.x), 20, 2); fx.ring(X(pl.x), 0, 10, 160, .4, 'gold', .2); } }
      else if (U.phase === 1) {
        pl.y = eOut(Math.min(1, U.t / .5)) * 7; U.cam = { yaw: -.55, d: 14.3, ty: 3.5 }; if (Math.random() < .7) ghostOf(.4, .3);
        if (U.t > .65) { U.phase = 2; U.t = 0; const tg = nearest(); if (tg) { pl.face = tg.x > pl.x ? 1 : -1; pl.x = clamp(lerp(pl.x, tg.x, .6), -BOUND, BOUND); } }
      } else if (U.phase === 2) {
        pl.y -= rdt * 60; U.cam = { yaw: -.2, d: 13.2, ty: 2.4 }; ghostOf(.45, .25);
        if (pl.y <= 0) {
          pl.y = 0; U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 18, ty: 2.8 };
          fx.quake(X(pl.x), 'fire', 4); fx.dust(X(pl.x), 40, 3); fx.flash(X(pl.x), -16, 40, 'gold');
          for (let i = -1; i <= 1; i++) fx.line(X(pl.x + i * 2.6 - 3), Y(4.5), X(pl.x + i * 2.6 + .8), Y(0), i ? 10 : 16, .5, 0, i ? 'gold' : 'fire');
          for (const e of alive()) hitEnemy(e, { dmg: 58, kb: [8, 15], stop: .25, heavy: true, launch: true, shake: .3, dir: Math.sign(e.x - pl.x) || 1, pal: 'fire' });
          hud.flash = .3; addShake(1.3); sfx.boom(); sfx.roar(); hitstop(.25);
        }
      } else if (U.t > .9) endUlt();
    },
    nine(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); } }
      else if (U.phase === 1) {
        U.stepT -= rdt; U.cam = { yaw: lerp(.9, -.9, Math.min(1, U.t / 1.05)), d: 13.2, ty: 2.6 };
        if (U.stepT <= 0 && U.n < 9) {
          U.stepT = .115; U.n++; const ang = U.n * TAU / 9;
          fx.slash(U.n % 2 ? 'cut1' : 'cut2', X(pl.x), Y(pl.y), U.n % 2 ? 1 : -1, 'fox', 1.5, { rz: ang });
          fx.soul(X(pl.x + Math.cos(ang) * 3), Y(1.6 + Math.sin(ang) * 1.5), 10, 1.3, 'fox'); sfx.swing(.8);
          for (const e of alive()) if (Math.abs(e.x - pl.x) < 10) { hitEnemy(e, { dmg: 5, kb: [0, 1.5], stop: .02, shake: .1, dir: Math.sign(e.x - pl.x) || 1, pal: 'fox' }); e.st = 'air'; e.vy = Math.max(2, e.vy * .3); e.vx *= .2; }
        }
        if (U.n >= 9 && U.stepT <= 0) { U.phase = 2; U.t = 0; U.cam = { yaw: .25, d: 11.5, ty: 2.4 }; }
      } else if (U.phase === 2) {
        if (U.t > .4) {
          U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 17.6, ty: 2.5 };
          for (const e of alive()) { fx.ring(X(e.x), Y(e.y + 1.2), 6, 90, .45, 'fox'); fx.soul(X(e.x), Y(e.y + 1.2), 20, 1.6, 'fox'); hitEnemy(e, { dmg: 42, kb: [6, 13], stop: .2, heavy: true, launch: true, shake: .2, dir: Math.sign(e.x - pl.x) || 1, pal: 'fox' }); }
          fx.ring(X(pl.x), 0, 20, 380, .6, 'fox', .2); hud.flash = .3; addShake(1.1); sfx.boom(); hitstop(.22);
        }
      } else if (U.t > .8) endUlt();
    },
  };

  // ------------------------------------------------------------ update: enemies
  function updateEnemies(dt: number) {
    let attackers = enemies.filter(e => e.st === 'wind' || e.st === 'atk').length;
    const freeze = G.ult && !G.ult.release ? .1 : 1;
    for (const e of enemies) {
      const T = e.T, edt = dt * (G.perfectT > 0 ? .35 : 1) * freeze;
      if (e.spawnT > 0) e.spawnT -= dt; e.flash -= dt; e.shk -= dt;
      if (e.dead) { e.fade -= dt * 1.8; if (Math.random() < .5) fx.soul(X(e.x + rnd(-.4, .4)), Y(e.y + rnd(.2, 1.4)), 1, 1, 'spirit'); continue; }
      if (T.fly && e.st !== 'air' && e.st !== 'down') {
        if (e.st === 'idle' || e.st === 'walk') {
          e.cd -= edt; e.st = 'idle'; e.face = pl.x > e.x ? 1 : -1;
          const side = Math.sign(e.x - pl.x) || 1, tx = pl.x + side * 3.8 + Math.sin(G.t * .8 + e.seed) * 1.2, ty = T.hover! + Math.sin(G.t * 2 + e.seed) * .45;
          e.vx = lerp(e.vx, clamp((tx - e.x) * 2.2, -T.spd, T.spd), 1 - Math.exp(-4 * edt)); e.vy = lerp(e.vy, clamp((ty - e.y) * 2.5, -4, 4), 1 - Math.exp(-4 * edt));
          if (G.started && !G.ult && e.cd <= 0 && attackers < 3 && pl.hp > 0 && Math.abs(pl.x - e.x) < T.range) { e.st = 'wind'; e.t = 0; attackers++; }
        } else if (e.st === 'wind') {
          e.t += edt; e.vx *= Math.exp(-6 * edt); e.vy = lerp(e.vy, 1.2, 1 - Math.exp(-6 * edt));
          if (e.t >= T.wind) { const dx = pl.x - e.x, dy = pl.y + 1.1 - (e.y + 1), d = Math.hypot(dx, dy) || 1; e.st = 'atk'; e.t = 0; e.hitDone = false; e.vx = dx / d * 15; e.vy = dy / d * 15; e.face = dx > 0 ? 1 : -1; }
        } else if (e.st === 'atk') {
          e.t += edt;
          if (!e.hitDone && Math.hypot(pl.x - e.x, pl.y + 1.1 - (e.y + 1)) < 1.3 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && pl.st !== 'leap') { e.hitDone = true; hurtPlayer(T.dmg, e.face); }
          if (e.y < .4) e.vy = Math.max(e.vy, 0);
          if (Math.random() < .5) fx.soul(X(e.x), Y(e.y + 1.2), 1, .8, 'blood');
          if (e.t >= T.atk) { e.st = 'rec'; e.t = 0; }
        } else if (e.st === 'rec') { e.t += edt; e.vx *= Math.exp(-3 * edt); e.vy = lerp(e.vy, 4, 1 - Math.exp(-3 * edt)); if (e.t >= T.rec) { e.st = 'idle'; e.cd = rnd(1.3, 2.8); } }
        else if (e.st === 'hurt') { e.stun -= edt; e.vx *= Math.exp(-5 * edt); e.vy *= Math.exp(-5 * edt); if (e.stun <= 0) { e.st = 'idle'; e.cd = rnd(.5, 1.2); } }
        if (G.stop <= 0 || e.shk <= 0) { e.x = clamp(e.x + e.vx * edt, -BOUND - 1, BOUND + 1); e.y = clamp(e.y + e.vy * edt, .2, 7.5); }
        e.foe.update(e.st, 0, edt, e.vx / BU * e.face);
        continue;
      }
      if (e.st === 'idle' || e.st === 'walk') {
        e.cd -= edt; const dx = pl.x - e.x, ad = Math.abs(dx);
        if (G.started && !G.ult) {
          e.face = dx > 0 ? 1 : -1; let sep = 0;
          for (const o of enemies) if (o !== e && !o.dead && Math.abs(o.x - e.x) < 1.5) sep += Math.sign(e.x - o.x || rnd(-1, 1)) * 2;
          if (ad > T.range * .85) { e.vx = lerp(e.vx, Math.sign(dx) * T.spd + sep, 1 - Math.exp(-6 * edt)); e.st = 'walk'; }
          else { e.vx = lerp(e.vx, sep * .5, 1 - Math.exp(-8 * edt)); e.st = 'idle'; if (e.cd <= 0 && attackers < 2 && pl.hp > 0) { e.st = 'wind'; e.t = 0; attackers++; } }
        } else e.vx *= Math.exp(-6 * edt);
      } else if (e.st === 'wind') { e.t += edt; e.vx *= Math.exp(-10 * edt); if (e.t >= T.wind) { e.st = 'atk'; e.t = 0; e.hitDone = false; e.vx = e.face * T.lunge; fx.slash(e.type === 'dokkaebi' ? 'slam' : 'thrust', X(e.x), Y(e.y), e.face, 'blood', e.type === 'dokkaebi' ? 1.2 : .8, { life: .22 }); } }
      else if (e.st === 'atk') {
        e.t += edt; e.vx *= Math.exp(-7 * edt);
        if (!e.hitDone && e.t < T.atk) {
          const x0 = e.face > 0 ? e.x : e.x - T.range, x1 = e.face > 0 ? e.x + T.range : e.x;
          if (pl.x + .45 > x0 && pl.x - .45 < x1 && pl.y < 2.4 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && pl.st !== 'leap') { e.hitDone = true; hurtPlayer(T.dmg, e.face); }
        }
        if (e.t >= T.atk) { e.st = 'rec'; e.t = 0; }
      } else if (e.st === 'rec') { e.t += edt; e.vx *= Math.exp(-8 * edt); if (e.t >= T.rec) { e.st = 'idle'; e.cd = rnd(.9, 2.2); } }
      else if (e.st === 'hurt') { e.stun -= edt; e.vx *= Math.exp(-5 * edt); if (e.stun <= 0) { e.st = e.killed ? 'air' : 'idle'; e.cd = rnd(.4, 1); } }
      else if (e.st === 'down') { e.t += edt; e.vx *= Math.exp(-6 * edt); if (e.killed) { e.dead = true; inkDeath(e); } else if (e.t > .9) { e.st = 'idle'; e.cd = rnd(.5, 1.2); } }
      if (G.stop <= 0 || e.shk <= 0) {
        if (e.st === 'air') { e.vy -= (G.ult && !G.ult.release ? 6 : 30) * edt; e.rot += (-e.face) * edt * (Math.abs(e.vx) * .8 + 2); }
        e.x += e.vx * edt; e.y += e.vy * edt; if (e.st !== 'air' && e.y > 0) e.vy -= 30 * edt;
        if (e.x < -BOUND - 1) { e.x = -BOUND - 1; e.vx = Math.abs(e.vx) * .4; } if (e.x > BOUND + 1) { e.x = BOUND + 1; e.vx = -Math.abs(e.vx) * .4; }
        if (e.y <= 0) {
          e.y = 0;
          if (e.st === 'air') {
            if (e.vy < -9 && !e.bounced) { e.vy = -e.vy * .38; e.bounced = true; fx.dust(X(e.x), 8, 1); addShake(.12); }
            else { e.vy = 0; e.st = 'down'; e.t = 0; e.rot = 0; fx.dust(X(e.x), 6, 1); }
          } else e.vy = 0;
        }
      }
      e.foe.update(e.st, 0, edt, e.vx / BU * e.face);
    }
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead && enemies[i].fade <= 0) enemies.splice(i, 1);
  }
  function inkDeath(e: Enemy) {
    fx.smoke(X(e.x), Y(e.y + .6), 12, 1.4, .3); fx.soul(X(e.x), Y(e.y + 1), 20, 1.5, 'spirit'); fx.ring(X(e.x), Y(e.y + 1), 6, 60, .4, 'spirit'); G.kills++;
    G.score += e.T.armor ? 400 : 100;
    if (!alive().length && !G.queue.length && G.started && !G.over) {
      slowmo(.2, .7); addShake(.3);
      if (G.wave >= WAVES.length) { G.over = true; G.active = false; releaseAll(); G.score += Math.round(pl.hp / pl.cfg.hp * 2000); hud.banner('한양 거리 돌파'); setTimeout(() => hooks.onEnd(result(true)), 2200); }
      else { hud.banner('돌파'); G.nextAt = G.t + 1.4; }
    }
  }

  // ------------------------------------------------------------ hero pose for the current action
  function heroTarget(): [Pose, number] {
    const D = pl.hero.def, st = pl.st, Pz = D.poses;
    if (st === 'atk' && pl.atk) {
      const A = ATK[pl.atk], ph = D.atk[A.pose] || D.atk.g1, last = A.hit[A.hit.length - 1];
      if (pl.t < A.hit[0] * .75) return [ph.w, 34];
      if (pl.t < last + .07) return [ph.s, 75];
      if (pl.t < A.dur * .92) return [ph.f, 18];
      return [pl.ground ? D.idle(G.t) : Pz.fall, 14];
    }
    if (st === 'blink') return [Pz.dash, 60];
    if (st === 'slam') return [Pz.slam, 30];
    if (st === 'hurt') return [Pz.hurt, 40];
    if (st === 'leap') return [pl.vy > 0 ? D.atk.g4.w : D.atk.g4.s, 30];
    if (st === 'chain') return G.chain && G.chain.phase === 0 ? [G.chain.i % 2 ? D.atk.g2.s : D.atk.g1.s, 80] : [Pz.charge, 20];
    if (st === 'ult') {
      const Ul = G.ult; if (!Ul || Ul.phase === 0) return [Pz.charge, 20];
      if (Ul.id === 'tiger') return [Ul.phase === 1 ? D.atk.g4.w : D.atk.g4.s, 40];
      if (Ul.id === 'nine') return Ul.phase === 1 ? [Ul.n % 2 ? D.atk.g2.s : D.atk.g1.s, 70] : [Pz.charge, 20];
      return Ul.phase >= 2 ? [Pz.charge, 20] : [Ul.n % 2 ? D.atk.g2.s : D.atk.g3.s, 80];
    }
    if (G.over && pl.hp <= 0) return [Pz.down, 10];
    if (!pl.ground) return [pl.vy > 1 ? Pz.jump : Pz.fall, 14];
    if (Math.abs(pl.vx) > 1) return [D.run(pl.runP * 1.75), 30];
    return [D.idle(G.t), 26];
  }

  // ------------------------------------------------------------ camera + rendering
  const DEF_D = 16.2;   // resting camera distance: about ten metres of the z = 0 plane fill the screen height
  const cam = { x: -3.4, y: 2.6, d: DEF_D, yaw: 0 };
  function updateCamera(rdt: number) {
    let tx = pl.x + pl.face * 1.4 + pl.vx * .12, ty = 2.6 + pl.y * .45, td = G.combo > 8 ? DEF_D - 1.4 : DEF_D, yawT = 0;
    if (G.chain) { td = DEF_D - 2.6; yawT = .22; }
    if (G.ult) { const c = G.ult.cam; yawT = c.yaw; td = c.d; ty = c.ty + pl.y * .3; }
    if (!G.started) { yawT = Math.sin(performance.now() / 3800) * .3; td = DEF_D - .6; tx = -3.4; ty = 2.6; }
    if (G.intro > 0) { yawT = 1.05 * eIn(G.intro); td = DEF_D + G.intro * 6; G.intro = Math.max(0, G.intro - rdt * .6); }
    if (G.perfectT > 0) td -= 1.3;
    cam.x = lerp(cam.x, tx, 1 - Math.exp(-6 * rdt)); cam.y = lerp(cam.y, ty, 1 - Math.exp(-5 * rdt)); cam.d = lerp(cam.d, td, 1 - Math.exp(-4 * rdt));
    cam.yaw = lerp(cam.yaw, yawT, 1 - Math.exp(-(G.ult ? 5 : 3) * rdt));
    camera.position.set(cam.x + Math.sin(cam.yaw) * cam.d, cam.y + 1.9, Math.cos(cam.yaw) * cam.d); camera.lookAt(cam.x, cam.y + .75, 0);
    const sh = G.shake * G.shake; if (sh > 0) { camera.position.x += rnd(-1, 1) * sh * .6; camera.position.y += rnd(-1, 1) * sh * .45; camera.rotateZ(rnd(-1, 1) * sh * .03); }
    G.shake = Math.max(0, G.shake - rdt * 2.4);
  }
  /** pane px per ink unit */
  const kz = () => PANE.pp * BU;
  function worldTf() { const k = kz(); g.setTransform(k, 0, 0, k, -X(PANE.x0) * k, (PANE.y0 + PANE.h) / BU * k); }
  const V3 = new THREE.Vector3();
  const toScreen = (x: number, y: number) => { V3.set(x, y, 0).project(camera); return { x: (V3.x * .5 + .5) * W * DPR, y: (-V3.y * .5 + .5) * H * DPR, ok: V3.z < 1 }; };
  function blitHero(h: InkHero, x: number, y: number, rot: number, sq: number, alpha = 1, tint?: string) {
    h.render(tint);
    g.save(); g.translate(X(x), Y(y));
    if (rot) { g.translate(0, Y(PIV)); g.rotate(-rot); g.translate(0, -Y(PIV)); }
    if (sq) g.scale(1 + sq * .1, 1 - sq * .06);
    g.globalAlpha = alpha; g.drawImage(h.cv, -BOX.x, -BOX.top, BOX.x * 2, BOX.top + BOX.bot); g.restore();
  }
  function drawFoe(e: Enemy) {
    const f = e.foe, s = f.scale;
    g.save(); g.translate(X(e.x + (e.shk > 0 && G.stop > 0 ? rnd(-.1, .1) : 0)), Y(e.y));
    let rot = e.st === 'air' ? e.rot * .6 : 0, piv = PIV;
    if (e.st === 'down' || e.dead) { rot = e.face * Math.PI / 2; piv = .45; }
    if (rot) { g.translate(0, Y(piv)); g.rotate(-rot); g.translate(0, -Y(piv)); }
    const sy = e.dead ? Math.max(.01, e.fade) : e.spawnT > 0 ? 1 - e.spawnT / .35 * .6 : 1;
    g.globalAlpha = e.dead ? Math.max(0, e.fade) : 1;
    g.scale(e.face * s, s * sy);
    const tone = e.flash > 0 ? HIT_TONE : TONE;
    const wst = e.T.fly ? (e.st === 'wind' ? 1 : e.st === 'atk' ? 2 : e.st === 'hurt' || e.st === 'air' ? 3 : 0) : 0;
    f.draw(g, tone, wst);
    f.eyes(g, tone, kz(), e.st === 'wind' ? Math.min(1, e.t / e.T.wind) : 0);
    g.restore(); g.globalAlpha = 1;
  }
  const extras: Partial<Record<string, InkHero>> = {};
  function render(rdt: number, dt: number) {
    // the pane follows the camera; it is a little wider than the view so a swinging camera never sees its edge
    const viewW = 2 * cam.d * Math.tan(THREE.MathUtils.degToRad(17)) * (W / H);
    PANE.w = clamp(viewW * 1.55, 20, 42); PANE.x0 = cam.x - PANE.w / 2;
    const pp = Math.min(U * DPR, 2600 / PANE.w);
    if (Math.abs(pp - PANE.pp) > .5 || !pane.width) { PANE.pp = pp; }
    const pw = Math.round(PANE.w * PANE.pp), ph = Math.round(PANE.h * PANE.pp);
    if (pane.width !== pw || pane.height !== ph) { pane.width = pw; pane.height = ph; paneTex.dispose(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pane.width, pane.height);
    const k = kz();
    worldTf();
    // dry-brush line where the feet meet the ground
    g.strokeStyle = 'rgba(27,24,32,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(PANE.x0), .6); g.lineTo(X(PANE.x0 + PANE.w), .6); g.stroke();
    fx.px = k; fx.drawParts(g, 'back');
    for (const e of enemies) drawFoe(e);
    fx.drawGhosts(g);
    // title-screen companions
    for (const id of ORDER) {
      if (id === pl.cfg.id || G.started) continue;
      const h = extras[id] ||= new InkHero(id as HeroId); h.setScale(k); h.face = 1; h.update(h.def.idle(G.t + id.length), 20, rdt);
      blitHero(h, id === 'taeho' ? -9.6 : id === 'seolhwa' ? -2.6 : -6.2, 0, 0, 0);
    }
    // player
    const h = pl.hero; h.setScale(k); h.face = pl.face;
    const [tp, rate] = heroTarget();
    h.update(tp, rate, Math.max(dt, rdt * .15), pl.vx / BU, -pl.vy / BU);
    pl.sq = lerp(pl.sq, 0, .25);
    const down = G.over && pl.hp <= 0; if (down) pl.down = lerp(pl.down, pl.face * Math.PI / 2, .1);
    const vis = !(pl.flick > 0 && pl.st !== 'ult' && pl.st !== 'chain' && Math.floor(performance.now() / 40) % 2);
    pl.flick -= rdt;
    if (vis) blitHero(h, pl.x, pl.y, down ? pl.down : pl.rot, pl.sq, 1, pl.flash > 0 ? 'rgba(207,58,44,.45)' : undefined);
    // spirit orbs
    for (const p of projs) if (p.glow) fx.orb(g, X(p.x), Y(p.y), 4.2 * p.size, p.trail || 'fox', G.t + p.orb);
    fx.drawStrokes(g); fx.drawParts(g, 'front');
    // place the pane, shadows and the mist, then draw the 3D stage
    paneTex.needsUpdate = true;
    paneMesh.scale.set(PANE.w, PANE.h, 1); paneMesh.position.set(PANE.x0 + PANE.w / 2, PANE.y0 + PANE.h / 2, 0); paneMesh.rotation.y = cam.yaw * .6;
    const feet: [number, number, number][] = [[pl.x, pl.y, 1]];
    if (!G.started) for (const id of ORDER) if (id !== pl.cfg.id) feet.push([id === 'taeho' ? -9.6 : id === 'seolhwa' ? -2.6 : -6.2, 0, 1]);
    for (const e of enemies) if (!e.dead) feet.push([e.x, e.y, e.type === 'dokkaebi' ? 1.5 : 1]);
    while (shadows.length < feet.length) shadows.push(world.shadow());
    shadows.forEach((m, i) => { const f = feet[i]; m.visible = !!f; if (!f) return; const s = Math.max(.3, 1 - f[1] / 7) * f[2]; m.position.set(f[0], .02, .05); m.scale.set(s, s, 1); (m.material as THREE.MeshBasicMaterial).opacity = s; });
    const dimT = G.ult && !G.ult.release ? .28 : G.perfectT > 0 ? .1 : 0; const dm = dimmer.material as THREE.MeshBasicMaterial; dm.opacity = lerp(dm.opacity, dimT, .15); dimmer.position.x = cam.x; dimmer.rotation.y = cam.yaw * .6;
    world.update(cam.x);
    renderer.render(scene, camera);
  }

  // ------------------------------------------------------------ loop
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    W = w; H = h; DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    fxc.width = Math.round(w * DPR); fxc.height = Math.round(h * DPR);
    U = h / (2 * DEF_D * Math.tan(THREE.MathUtils.degToRad(17)));
  }
  new ResizeObserver(resize).observe(stage); resize();
  let last = performance.now(), visible = true;
  function frame(now: number) {
    requestAnimationFrame(frame); if (!visible) { last = now; return; }
    const rdt = G.paused ? 0 : Math.min(.05, (now - last) / 1000) * TIME; last = now;
    if (G.tsHold > 0) G.tsHold -= rdt; else G.ts = lerp(G.ts, 1, 1 - Math.exp(-5 * rdt));
    let dt = rdt * G.ts; const stopped = G.stop > 0; if (stopped) { G.stop -= rdt; dt = 0; }
    G.t += dt;
    if (G.started) {
      if (G.ult) { G.ult.t += stopped ? 0 : rdt; ULTS[G.ult.id](G.ult, stopped ? 0 : rdt); }
      if (!G.over) { updatePlayer(dt); G.runTime += rdt / TIME; }
      processQueue();
      if (G.nextAt && G.t >= G.nextAt) { G.nextAt = 0; nextWave(); }
    }
    pl.runP += Math.abs(pl.vx) * dt;
    updateEnemies(dt); updProjs(dt); fx.update(dt || rdt * .05);
    updateCamera(rdt);
    render(rdt, dt);
    hud.overlay(rdt, toScreen, {
      speed: !!((G.ult && !G.ult.release && G.ult.phase >= 1) || (G.chain && G.chain.phase === 0)), letterbox: !!(G.ult || G.chain),
      marks: enemies.filter(e => e.st === 'wind' && !e.dead).map(e => ({ x: e.x, y: e.y + e.T.h + .9, k: e.t / e.T.wind })),
    });
    hud.bars(pl.hp, pl.cfg.hp, G.gauge);
    if (G.comboT > 0) { G.comboT -= rdt; if (G.comboT <= 0) { G.combo = 0; hud.combo(0); } }
    if (G.perfectT > 0) { G.perfectT -= rdt; if (G.perfectT <= 0) hud.vignette(false); }
    hud.tick(rdt);
  }

  // ------------------------------------------------------------ input & lifecycle
  window.addEventListener('keydown', e => {
    if (!G.active || e.defaultPrevented) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); hooks.onPauseRequest(); return; }
    const a = KEYMAP[e.code]; if (!a) return;
    e.preventDefault(); if (e.repeat) return;
    if (a === 'c1' || a === 'c2' || a === 'c3') { setChar(ORDER[+a[1] - 1]); return; }
    press(a as Action);
  });
  window.addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a && a[0] !== 'c') release(a as Action); });
  window.addEventListener('blur', () => { releaseAll(); if (G.active) hooks.onPauseRequest(); });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (document.hidden && G.active) hooks.onPauseRequest(); });
  stage.querySelectorAll<HTMLButtonElement>('#pad button').forEach(b => {
    const a = b.dataset.k!;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); if (!G.active) return; b.setPointerCapture(e.pointerId);
      if (a === 'swap') setChar(ORDER[(ORDER.indexOf(pl.cfg.id) + 1) % 3]); else if (a === 'pause') hooks.onPauseRequest(); else press(a as Action);
      b.classList.add('hot');
    });
    const up = () => { if (a !== 'swap' && a !== 'pause') release(a as Action); b.classList.remove('hot'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });

  // floating joystick: touch anywhere on the left side, drag to move (up/down feed ↑+J, ↓+J and blink direction)
  const joy = stage.querySelector('#joy') as HTMLElement | null, stick = stage.querySelector('#stick') as HTMLElement | null, knob = stage.querySelector('#knob') as HTMLElement | null;
  if (joy && stick && knob) {
    let id: number | null = null, ox = 0, oy = 0; const RJ = 50;
    const held: Partial<Record<Action, boolean>> = {};
    const set = (a: Action, on: boolean) => { if (on && !held[a]) { held[a] = true; press(a); } else if (!on && held[a]) { held[a] = false; release(a); } };
    const end = () => { id = null; (['left', 'right', 'up', 'down'] as Action[]).forEach(a => set(a, false)); stick.classList.remove('on'); stick.style.left = stick.style.top = stick.style.bottom = ''; knob.style.transform = ''; };
    joy.addEventListener('pointerdown', e => {
      if (!G.active || id !== null) return; e.preventDefault(); id = e.pointerId; joy.setPointerCapture(id);
      const r = stage.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
      stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.style.bottom = 'auto'; stick.style.marginTop = '-60px'; stick.classList.add('on');
    });
    joy.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; e.preventDefault();
      const r = stage.getBoundingClientRect(); let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const d = Math.hypot(dx, dy);
      if (d > RJ) { ox += dx * (1 - RJ / d) * .6; oy += dy * (1 - RJ / d) * .6; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; dx = e.clientX - r.left - ox; dy = e.clientY - r.top - oy; }
      const kk = Math.min(1, RJ / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * kk}px,${dy * kk}px)`;
      set('right', dx > 14); set('left', dx < -14); set('up', dy < -28); set('down', dy > 28);
    });
    joy.addEventListener('pointerup', e => { if (e.pointerId === id) end(); });
    joy.addEventListener('pointercancel', e => { if (e.pointerId === id) end(); });
    joy.addEventListener('lostpointercapture', e => { if (e.pointerId === id) end(); });
  }

  function clearField() { enemies.length = 0; projs.length = 0; G.queue.length = 0; G.nextAt = 0; fx.clear(); }
  function attract() {
    clearField();
    spawnEnemy('grunt', 2.5); spawnEnemy('grunt', 6); spawnEnemy('wraith', 4.5); spawnEnemy('dokkaebi', 10);
    for (const e of enemies) { e.spawnT = 0; e.face = -1; }
    fx.clear();
  }
  /** Start chapter 1 with the chosen hero. */
  function newRun(id: string) {
    initAudio(); clearField();
    Object.assign(G, { started: true, active: true, paused: false, over: false, wave: 0, kills: 0, score: 0, maxCombo: 0, runTime: 0, gauge: 0, combo: 0, comboT: 0, ult: null, chain: null, intro: 1, ts: 1, tsHold: 0, perfectT: 0 });
    hud.combo(0); hud.vignette(false); hud.cutEnd();
    if (id !== pl.cfg.id) { pl.cfg = PLAYERS[id]; pl.hero = heroOf(id); hud.setAccent(pl.cfg.accent, pl.cfg.name); onCharChange(id); }
    Object.assign(pl, { x: -6, y: 0, vx: 0, vy: 0, face: 1, ground: true, st: 'move', atk: null, hp: pl.cfg.hp, iframe: 1, flick: 0, blinkCd: 0, specCd: 0, rot: 0, down: 0 });
    releaseAll(); G.nextAt = G.t + 2.4; stage.focus({ preventScroll: true });
  }
  function toTitle() { Object.assign(G, { started: false, active: false, paused: false, over: false, ult: null, chain: null }); hud.combo(0); hud.cutEnd(); hud.vignette(false); pl.x = -6; pl.y = 0; pl.vx = 0; pl.st = 'move'; pl.face = 1; pl.hp = pl.cfg.hp; pl.down = 0; attract(); }
  function setPaused(p: boolean) { G.paused = p; G.active = !p && G.started && !G.over; releaseAll(); if (!p) stage.focus({ preventScroll: true }); }

  attract();
  hud.setAccent(pl.cfg.accent, pl.cfg.name);
  requestAnimationFrame(frame);
  const api = { G, pl, enemies, newRun, toTitle, setPaused, setChar: (id: string) => setChar(id), waves: WAVES.length, debugEnd: (c: boolean) => hooks.onEnd(result(c)), spawn: (t: string, x: number) => spawnEnemy(t, x), fx, cam };
  (window as any).__janyeong = api;
  return api;
}
