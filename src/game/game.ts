// The game: combat logic in metres, drawn as ink-wash on a 2D canvas.
import * as THREE from 'three';
import { clamp, lerp, rnd, eOut, eIn, TAU, reduceMotion } from '../core/util';
import { sfx, initAudio, music } from '../core/audio';
import { keys, take, press, release, releaseAll, KEYMAP, Action } from '../core/input';
import { BU } from '../ink/draw';
import { InkHero, HeroId, BOX } from '../ink/heroes';
import { POSES, Pose } from '../ink/rig';
import { InkFoe, TONE, HIT_TONE } from '../ink/foes';
import { InkBoss, BossKind } from '../ink/bosses';
import { InkFX, Pal } from '../ink/fx';
import { paperURL } from '../ink/stage';
import { buildWorld } from '../ink/world3d';
import { portrait } from '../ink/portrait';
import { SpriteHero, useSprite, onSpritesReady, drawSprite, cutinPortrait } from '../ink/sprites';
import { PLAYERS, ORDER, ATK, ETYPE, EType, PlayerCfg, CHAPTERS, UPGRADES, Upgrade, RANKS, WaveDef, Objective, LETTER, OBJ_NAME } from './data';
import { Hud } from './hud';
import { buildStage, Stage, Zone, Plat, NodeKind } from './levels';
import { drawPlat, drawJar, drawCake, drawBarrier, drawExit, drawPit, drawFire, drawTile, drawSecret, drawChest } from '../ink/props';

const BOUND = 34, PIV = 1.3, TIME = 1.12;
let LO = -BOUND, HI = BOUND;   // walkable span: the title yard, the whole road, or a sealed 결계 arena   // TIME > 1: everything runs a little quicker than real time

export type RunResult = { cleared: boolean; score: number; maxCombo: number; kills: number; time: number; hpLeft: number; char: string; chapter: number };
export type GameHooks = { onCharChange(id: string): void; onEnd(r: RunResult): void; onPauseRequest(): void; onChapterClear(n: number, last: boolean): void; onStageClear(kind: NodeKind, lastChapter: boolean): void };
const CLONE: EType = { kind: 'baekmyeon', name: '목소리', hp: 1, spd: 6, range: 9, wind: .9, atk: .5, rec: .2, dmg: 9, w: 1.3, h: 2.6, armor: false, lunge: 0 };
const MOD0 = { atk: 1, hp: 1, blink: 1, gauge: 1, drain: 0, special: 1, flow: 1, counter: 1, guard: 1 };
const VOICES = ['형…?', '덕춘이다, 강림아', '설화야…', '여기야…', '왜 날 두고 갔어'];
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
  // the fighters and every effect are painted on a 2D canvas laid over the 3D stage, mapped through the camera onto
  // the z = 0 plane — nothing is uploaded to the GPU per frame, which is what made the old version stutter
  const act = document.createElement('canvas'); act.id = 'act'; act.style.pointerEvents = 'none'; cv.insertAdjacentElement('afterend', act);
  const g = act.getContext('2d')!;
  let dim = 0;
  const shadows: THREE.Mesh[] = [];
  const fx = new InkFX(), hud = new Hud(stage, fxc);
  let W = 1, H = 1, DPR = 1, U = 60;   // U: CSS px per metre on the z = 0 plane at the resting camera distance
  const TF = [1, 0, 0, 1, 0, 0]; let KZ = 1;   // ink units → device px on the action canvas

  // ------------------------------------------------------------ state
  const G = { t: 0, stop: 0, ts: 1, tsHold: 0, shake: 0, combo: 0, comboT: 0, gauge: 0, wave: 0, perfectT: 0, started: false, active: false, paused: false, over: false, intro: 0, ult: null as any, chain: null as any, kills: 0, score: 0, maxCombo: 0, runTime: 0, queue: [] as { type: string; at: number; side: number }[], nextAt: 0,
    chapter: 0, style: 0, counterReady: false, swapCd: 0, mod: { ...MOD0 }, picked: [] as string[], boss: null as Enemy | null,
    hazards: [] as { x: number; r: number; t: number; life: number; tick: number }[], arrows: [] as { x: number; y: number; vx: number; vy: number; life: number }[],
    says: [] as { e: Enemy; text: string }[], obj: null as Obj | null, captives: [] as Captive[],
    killcam: 0, killSide: 1, swoop: 0, yawKick: 0, stage: null as Stage | null, zone: null as Zone | null, soul: 0, barrierA: 0,
    pickups: [] as { x: number; y: number; vx: number; vy: number; kind: string; t: number }[], jarFlash: new Map<number, number>(),
    falling: [] as { x: number; y: number; t: number; warn: number; vy: number; rot: number }[], tileT: 0, wallTip: false, secretFlash: 0, gone: '' as string,
    eproj: [] as { x: number; y: number; vx: number; vy: number; t: number; life: number; kind: string; grav: number; homing: number; dmg: number }[],
    gwaves: [] as { x: number; dir: number; spd: number; life: number; h: number; kind: string; hit: boolean }[],
    lanes: [] as { y0: number; y1: number; t: number; warn: number; dir: number; hit: boolean }[], splats: [] as { x: number; y: number; t: number; r: number; blobs: number[][] }[] };
  type Obj = { kind: Objective; n: number; t: number; el: number; tt: number; trickle: string[]; every: number; cap: number; done: boolean; sealed: number; elite: Enemy | null;
    bonus: { k: string; n: number; prog: number; fail: boolean } | null };
  type Captive = { x: number; prog: number; freed: boolean; fade: number; dir: number; seed: number; guarded: boolean };
  const waves = () => CHAPTERS[G.chapter].waves;
  /** Each hero keeps their own health; whoever waits on the bench slowly recovers. */
  const team: Record<string, { hp: number; max: number; ko: boolean }> = {};
  const fillTeam = () => { for (const id of ORDER) team[id] = { hp: PLAYERS[id].hp * G.mod.hp, max: Math.round(PLAYERS[id].hp * G.mod.hp), ko: false }; };
  const BENCH_REGEN = .007, KO_REGEN = .0035, REVIVE = .35;   // fraction of max HP per second
  type Hero = InkHero | SpriteHero;
  const heroes: Record<string, Hero> = {};
  /** The hero's look: hand-picked pixel sprites when chosen and loaded, otherwise the rigged ink silhouette. */
  const heroOf = (id: string): Hero => { const k = (useSprite(id) ? 'dot:' : 'ink:') + id; return (heroes[k] ||= useSprite(id) ? new SpriteHero(id as HeroId) : new InkHero(id as HeroId)); };
  const refreshHeroes = () => { pl.hero = heroOf(pl.cfg.id); pl.hero.face = pl.face; for (const k in extras) delete extras[k]; };
  onSpritesReady(() => refreshHeroes());
  const pl = {
    cfg: PLAYERS.gangrim as PlayerCfg, x: -6, y: 0, vx: 0, vy: 0, face: 1, ground: true, jumps: 0, airBlinks: 0, airAtk: 0, st: 'move', t: 0, atk: null as string | null,
    hitSet: new Set<number>(), hitN: 0, fxDone: false, iframe: 0, flick: 0, blinkCd: 0, specCd: 0, hp: 90, rot: 0, rotV: 0, runP: 0, flash: 0,
    lastAtkEnd: -9, sq: 0, lastNext: null as string | null, launched: false, arcPending: null as any, hero: heroOf('gangrim') as Hero, down: 0,
    sealT: 0, recent: [] as string[], hurtV: 0, maxHp: 90,
    holdT: 0, chLv: 0, dropY: -1, dropT: 0, wallT: 0, wallDir: 0, wallLock: 0, kickT: 0, safeX: 4, fireT: 0, blinkAt: -9, blinkFromAtk: false, foxN: 0, foxHits: 0, pulseT: 0,
  };
  const pal = (): Pal => PAL[pl.cfg.id];
  const ghostOf = (a = .45, life = .3) => { const h = pl.hero; fx.ghost(h.cv, X(pl.x) - BOX.x, Y(pl.y) - BOX.top, BOX.x * 2, BOX.top + BOX.bot, a, life, pal()); };

  type Enemy = { wd?: number; id: number; type: string; T: EType; x: number; y: number; vx: number; vy: number; face: number; hp: number; st: string; t: number; stun: number; foe: InkFoe; boss?: InkBoss; move?: string; shell?: number; phase?: number; fake?: boolean; tx?: number; flash: number; shk: number; cd: number; rot: number; bounced: boolean; dead: boolean; fade: number; poise: number; spawnT: number; killed: boolean; hitDone?: boolean; hitDone2?: boolean; acc?: number; seed: number; mark?: number; markP?: number; markT?: number; z: number; vz: number; ent?: { z0: number; x0: number; x1: number; t: number; dur: number } };
  const enemies: Enemy[] = []; let eid = 0;
  const alive = () => enemies.filter(e => !e.dead && e.hp > 0);
  function spawnEnemy(type: string, x: number, T: EType = ETYPE[type]) {
    const boss = T.boss || type === 'clone';
    const e: Enemy = { id: eid++, type, T, x: clamp(x, LO, HI), y: T.fly ? T.hover! + 1.5 : 0, vx: 0, vy: 0, face: x > pl.x ? -1 : 1, hp: T.hp, st: 'idle', t: 0, stun: 0, foe: boss || T.gate ? (null as any) : new InkFoe(T.kind as any), flash: 0, shk: 0, cd: rnd(.6, 1.6), rot: 0, bounced: false, dead: false, fade: 1, poise: 0, spawnT: .5, killed: false, seed: Math.random() * 100, z: 0, vz: 0 };
    if (boss) { e.boss = new InkBoss(T.kind as BossKind); e.phase = 1; }
    // ink blooms out of the paper, then the figure stands up out of it
    fx.smoke(X(e.x), Y(e.y + .5), 14, 1.3, .42); fx.soul(X(e.x), Y(e.y + 1.2), 6, 1, 'spirit'); enemies.push(e); return e;
  }
  function spawnBoss(kind: string) {
    const e = spawnEnemy(kind, pl.x + 9); e.shell = kind === 'cheolsik' ? 340 : 0; e.cd = 2.2; e.spawnT = 1; G.boss = e;
    hud.boss(e.T.name, 1, e.shell ? 1 : 0); sfx.gong(); sfx.roar(); music.play('boss');
    hud.banner(e.T.name); G.intro = .55; addShake(.6); fx.quake(X(e.x), 'fire', 2);
  }
  function beginWave(Wv: WaveDef) {
    G.wave++; G.swoop = .7;
    world.setWeather(Wv.weather || G.stage?.weather || 'clear');
    let k = 0; const add = (type: string, n = 0, at = .3, gap = .2) => { for (let i = 0; i < n; i++) G.queue.push({ type, at: G.t + at + i * gap, side: (k++ % 2) ? 1 : -1 }); };
    add('grunt', Wv.g); add('shield', Wv.s, .6, .35); add('dokkaebi', Wv.d, .8, .4); add('archer', Wv.a, 1.1, .4); add('wraith', Wv.w, 1.4, .5); add('bomber', Wv.b, 2.2, .7); add('guard', Wv.k, .7, .45); add('drowned', Wv.m, .5, .3); add('jailer', Wv.j, .9, .5);
    startObjective(Wv);
    hud.banner(`${Wv.name} · ${OBJ_NAME[G.obj!.kind]}`);
  }
  // ------------------------------------------------------------ the road
  /** Highest platform top under x that is not above `y` (one-way: only landed on from above). */
  const pitAt = (x: number) => !!G.stage && G.stage.pits.some(p => x > p.x0 + .25 && x < p.x1 - .25);
  function floorAt(x: number, y: number, skip = -1) {
    let f = pitAt(x) ? -99 : 0; const P = G.stage?.plats; if (!P) return f;
    for (const p of P) if (x >= p.x0 - .2 && x <= p.x1 + .2 && p.y <= y + .14 && p.y > f && p !== (skip as any) && p.y !== skip) f = p.y;
    return f;
  }
  /** Solid walls push bodies back out to the side they came from. Returns the wall's direction if touched. */
  function wallPush(o: { x: number; y: number; vx: number }, px: number, r: number) {
    const P = G.stage?.plats; if (!P) return 0;
    for (const p of P) {
      if (!p.solid || o.y >= p.y - .05 || o.x <= p.x0 - r || o.x >= p.x1 + r) continue;
      const left = px < (p.x0 + p.x1) / 2; o.x = left ? p.x0 - r : p.x1 + r; if ((left && o.vx > 0) || (!left && o.vx < 0)) o.vx = 0;
      return left ? 1 : -1;
    }
    return 0;
  }
  function fallRespawn() {
    const d = Math.round(pl.maxHp * .12); sfx.hurt(); addShake(.4); hud.flash = Math.max(hud.flash, .1);
    fx.soul(X(pl.x), Y(.2), 14, 1.4, G.stage?.pits.find(p => pl.x > p.x0 && pl.x < p.x1)?.water ? 'spirit' : 'blood');
    pl.hp = Math.max(1, pl.hp - d); hud.number(pl.safeX, 2.8, d, false, '#b3262b');
    pl.x = pl.safeX; pl.y = floorAt(pl.x, 50); pl.vx = 0; pl.vy = 0; pl.ground = true; pl.st = 'move'; pl.atk = null; pl.iframe = 1.2; pl.flick = 1.2;
    if (G.obj?.bonus?.k === 'nohit' && !G.obj.done) G.obj.bonus.fail = true;
    hud.banner('떨어졌다');
  }
  const zoneLocked = () => !!G.zone && !G.zone.done;
  function enterZone(z: Zone) {
    G.zone = z; LO = z.x0; HI = z.x1; sfx.seal(); sfx.gong(); addShake(.3);
    hud.wipe();
    for (const x of [z.x0, z.x1]) { fx.ring(X(x), Y(2), 10, 120, .5, 'spirit'); fx.soul(X(x), Y(2), 14, 2, 'spirit'); }
    if (z.boss) { G.obj = null; hud.objective(null); world.setWeather(z.wave.weather || 'moon'); hud.banner(z.wave.name); setTimeout(() => { if (G.started && !G.over) spawnBoss(z.boss!); }, 900); return; }
    beginWave(z.wave);
  }
  function leaveZone() {
    const z = G.zone; if (!z) return; z.done = true; G.zone = null; LO = 0; HI = G.stage!.len;
    G.soul += 6; sfx.wipe(); hud.banner('결계 해제 · 앞으로'); setTimeout(() => { if (!G.zone) G.obj = null; }, 1600);
  }
  /** Ghost packs along the road wake up as the hero nears them. */
  function updRoad(dt: number) {
    const S = G.stage; if (!S || !G.started || G.over) return;
    for (const p of S.plats) if (p.bob) p.y = p.base! + Math.sin(G.t * 1.3 + p.seed) * p.bob;
    // burning ground
    pl.fireT -= dt;
    for (const f of S.fires) {
      const c = (G.t + f.ph) % 3.6; if (c < .9 || c > 2.5) continue;
      if (pl.fireT <= 0 && pl.x > f.x0 && pl.x < f.x1 && pl.y < .4 && pl.iframe <= 0) { pl.fireT = .5; hurtPlayer(7, pl.vx >= 0 ? -1 : 1); fx.soul(X(pl.x), Y(.5), 6, .8, 'fire'); }
      for (const e of alive()) if (!e.T.fly && !e.T.boss && !e.T.gate && e.x > f.x0 && e.x < f.x1 && e.y < .4 && Math.random() < dt * 2) { e.hp -= 6; e.flash = .09; fx.soul(X(e.x), Y(.6), 4, .8, 'fire'); if (e.hp <= 0 && !e.killed) { e.killed = true; e.st = 'air'; e.vy = 6; } }
    }
    // loose roofs drop tiles where the hero is heading
    const tz = S.tiles.find(z => pl.x > z.x0 - 1 && pl.x < z.x1 + 1 && pl.y < 3.5);
    if (tz) { G.tileT -= dt; if (G.tileT <= 0) { G.tileT = rnd(.7, 1.3); const x = clamp(pl.x + pl.vx * .55 + rnd(-1.4, 1.6), tz.x0 + .4, tz.x1 - .4); G.falling.push({ x, y: 4.4, t: 0, warn: .65, vy: 0, rot: rnd(-1, 1) }); fx.dust(X(x), 3, .6); } }
    for (let i = G.falling.length - 1; i >= 0; i--) {
      const q = G.falling[i]; q.t += dt; if (q.t < q.warn) continue;
      q.vy -= 34 * dt; q.y += q.vy * dt; q.rot += dt * 9;
      if (q.y <= 0) {
        G.falling.splice(i, 1); sfx.clank(); fx.dust(X(q.x), 8, 1); fx.streaks(X(q.x), Y(.2), 6, .8, 'blood');
        if (Math.abs(pl.x - q.x) < .8 && pl.y < 2 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(10, Math.sign(pl.x - q.x) || 1);
        for (const e of alive()) if (!e.T.fly && !e.T.gate && Math.abs(e.x - q.x) < .9 && e.y < 2) hitEnemy(e, { dmg: 16, kb: [3, 8], stop: .05, heavy: true, dir: Math.sign(e.x - q.x) || 1, src: 'tile' });
      }
    }
    if (!G.wallTip && S.plats.some(p => p.solid && p.x0 - pl.x < 9 && p.x0 > pl.x)) { G.wallTip = true; hud.banner('벽에 붙어 점프 · 벽 차기로 오른다'); }
    for (const gp of S.groups) {
      if (gp.done || gp.x - pl.x > 17 || zoneLocked()) continue; gp.done = true;
      gp.types.forEach((t, i) => {
        const e = spawnEnemy(t, gp.x + i * 1.3); e.cd = rnd(.6, 1.6);
        if (gp.y) { e.y = gp.y; e.spawnT = .5; }
        else if (!e.T.fly && Math.random() < .55) depthEnter(e, 1);
      });
    }
    if (!zoneLocked()) for (const z of S.zones) if (!z.done && pl.x > z.x0 + 4 && pl.x < z.x1) { enterZone(z); break; }
    // the 홍살문 at the end
    if (!clearing && S.zones.every(z => z.done) && pl.x > S.len - 6) stageClear();
    // pickups fall, bounce, then drift to the hero
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const q = G.pickups[i]; q.t += dt;
      const d = Math.hypot(pl.x - q.x, pl.y + 1 - q.y);
      if (q.t > .45 && d < 3.2) { q.x = lerp(q.x, pl.x, 1 - Math.exp(-9 * dt)); q.y = lerp(q.y, pl.y + 1, 1 - Math.exp(-9 * dt)); }
      else { q.vy -= 28 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-2 * dt); const f = floorAt(q.x, q.y + .2); if (q.y < f) { q.y = f; q.vy = Math.abs(q.vy) > 3 ? -q.vy * .4 : 0; } }
      if (q.t > .45 && d < .9) { collect(q.kind); G.pickups.splice(i, 1); }
      else if (q.t > 20) G.pickups.splice(i, 1);
    }
    if (!zoneLocked() && !G.obj) hud.objective(G.stage!.zones.every(z => z.done) ? '홍살문으로 →' : '앞으로 나아가라 →', `남은 길 ${Math.max(0, Math.round(S.len - 6 - pl.x))}m · 넋 ${G.soul}`, '');
  }
  function collect(kind: string) {
    if (kind === 'soul') { G.soul += 3; sfx.blink(); fx.soul(X(pl.x), Y(pl.y + 1.2), 6, .8, 'spirit'); }
    else if (kind === 'cake') { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * .14); sfx.perfect(); fx.soul(X(pl.x), Y(pl.y + 1.2), 10, 1, 'gold'); hud.number(pl.x, pl.y + 2.6, pl.maxHp * .14, false, '#2f7d4a'); }
    else { G.gauge = Math.min(100, G.gauge + 18); sfx.fox(); fx.soul(X(pl.x), Y(pl.y + 1.2), 10, 1, pal()); }
  }
  function breakJar(j: { x: number; y: number; broken?: boolean; loot: string }) {
    j.broken = true; sfx.clank(); sfx.hit(false); addShake(.15); hitstop(.03);
    fx.smoke(X(j.x), Y(j.y + .5), 8, 1, .25); fx.streaks(X(j.x), Y(j.y + .4), 8, 1, 'blood');
    if (j.loot === 'chest') { G.soul += 12; G.gauge = Math.min(100, G.gauge + 25); for (let i = 0; i < 6; i++) G.pickups.push({ x: j.x, y: j.y + .6, vx: rnd(-3, 3), vy: rnd(5, 9), kind: 'soul', t: 0 }); G.pickups.push({ x: j.x, y: j.y + .6, vx: 0, vy: 7, kind: 'cake', t: 0 }); sfx.gong(); hud.banner('함 · 넋 +12'); return; }
    const n = j.loot === 'soul' ? 3 : 1;
    for (let i = 0; i < n; i++) G.pickups.push({ x: j.x, y: j.y + .6, vx: rnd(-2.5, 2.5), vy: rnd(5, 8), kind: j.loot, t: 0 });
    if (j.loot !== 'soul') G.pickups.push({ x: j.x, y: j.y + .6, vx: rnd(-2, 2), vy: rnd(5, 8), kind: 'soul', t: 0 });
    G.score += 30;
  }
  function hitSecrets(x0: number, x1: number, y0: number, y1: number, dmg: number) {
    for (const q of G.stage?.secrets || []) {
      if (q.open || q.x + 1 < x0 || q.x - 1 > x1 || q.y + 2.5 < y0 || q.y > y1) continue;
      q.hp -= dmg; G.secretFlash = .08; sfx.clank(); fx.dust(X(q.x), 4, .7);
      if (q.hp <= 0) {
        q.open = true; sfx.perfect(); sfx.boom(); addShake(.3); fx.smoke(X(q.x), Y(q.y + 1), 14, 1.4, .3); hud.banner('숨겨진 광을 찾았다');
        for (let i = 0; i < 4; i++) G.stage!.jars.push({ x: q.x - 1.4 + i * .95, y: q.y, seed: q.seed + i, loot: i === 1 ? 'chest' : i === 3 ? 'cake' : 'soul' });
      }
    }
  }
  function hitJars(x0: number, x1: number, y0: number, y1: number) {
    for (const j of G.stage?.jars || []) if (!j.broken && j.x + .4 > x0 && j.x - .4 < x1 && j.y + 1 > y0 && j.y < y1) breakJar(j);
  }
  function stageClear() {
    clearing = true; G.active = false; releaseAll(); slowmo(.25, .9); music.play('calm'); syncTeam();
    const S = G.stage!; hud.banner(S.kind === 'boss' ? CHAPTERS[G.chapter].title + ' 돌파' : S.name + ' 돌파'); hud.objective(null);
    G.score += Math.round(teamRatio() * 600); if (S.kind === 'battle') { G.soul += 15; setTimeout(() => hud.banner('넋 +15'), 700); }
    setTimeout(() => { G.over = true; hooks.onStageClear(S.kind, G.chapter >= CHAPTERS.length - 1); }, S.kind === 'boss' ? 2600 : 1700);
  }

  // ------------------------------------------------------------ missions
  const spread = (i: number, base: number) => clamp(pl.x + (i % 2 ? -1 : 1) * (base + Math.floor(i / 2) * 4.5), LO + 2, HI - 2);
  function startObjective(Wv: WaveDef) {
    const kind = Wv.obj || 'kill', b = Wv.bonus;
    G.obj = { kind, n: Wv.n || 0, t: Wv.n || 0, el: 0, tt: 2.5, trickle: (Wv.trickle || '').split('').map(c => LETTER[c]), every: Wv.every || 3, cap: Wv.cap || 6, done: false, sealed: 0, elite: null,
      bonus: b ? { k: b[0], n: b[1] || 0, prog: 0, fail: false } : null };
    G.captives.length = 0;
    if (kind === 'seal') for (let i = 0; i < G.obj.n; i++) { const e = spawnEnemy('gate', spread(i, 7)); e.spawnT = 1; e.cd = 2 + i; e.face = 1; fx.ring(X(e.x), Y(1.6), 10, 120, .6, 'spirit'); }
    if (kind === 'rescue') for (let i = 0; i < G.obj.n; i++) G.captives.push({ x: spread(i, 6.5), prog: 0, freed: false, fade: 1, dir: 1, seed: Math.random() * 9, guarded: false });
    if (kind === 'elite' && Wv.elite) {
      const [type, name] = Wv.elite, T0 = ETYPE[type]; (G.obj as any).eliteName = name;
      const T = { ...T0, name, elite: true, armor: true, hp: T0.hp * (T0.fly ? 5 : 3.2), dmg: Math.round(T0.dmg * 1.35), spd: T0.spd * 1.12 };
      setTimeout(() => { if (!G.obj || G.obj.done) return; const e = spawnEnemy(type, pl.x + 9, T); e.foe.boost = 1.16; e.spawnT = .8; G.obj.elite = e; (G.obj as any).eliteName = name; hud.boss(name, 1, 0); sfx.roar(); fx.quake(X(e.x), 'blood', 1.2); }, 900);
    }
  }
  function objText(): [string | null, string, string] {
    const O = G.obj; if (!O) return [null, '', ''];
    let m = '';
    if (O.kind === 'kill') m = `적 섬멸 · 남은 ${alive().length + G.queue.length}`;
    else if (O.kind === 'seal') m = `귀문 봉인 ${O.sealed} / ${O.n}`;
    else if (O.kind === 'rescue') m = `묶인 백성 풀어주기 ${G.captives.filter(c => c.freed).length} / ${O.n}`;
    else if (O.kind === 'survive') m = `버티기 ${Math.max(0, Math.ceil(O.t))}초`;
    else if (O.kind === 'elite') m = `${(O as any).eliteName || '정예'} 처치`;
    const B = O.bonus; if (!B) return [m, '', ''];
    const ok = bonusMet(), st = B.fail ? 'fail' : O.done && ok ? 'ok' : B.k === 'air' && ok ? 'ok' : '';
    const t = B.k === 'nohit' ? '도전 · 한 대도 맞지 않기' : B.k === 'air' ? `도전 · 공중 처치 ${Math.min(B.prog, B.n)} / ${B.n}` : `도전 · ${B.n}초 안에 (${Math.max(0, Math.ceil(B.n - O.el))})`;
    return [m, t, st];
  }
  function bonusMet() { const B = G.obj?.bonus; if (!B || B.fail) return false; return B.k === 'nohit' ? true : B.k === 'air' ? B.prog >= B.n : G.obj!.el <= B.n; }
  function freeCaptive(c: Captive) {
    c.freed = true; c.dir = c.x > pl.x ? 1 : -1; sfx.perfect(); G.score += 500; G.style = Math.min(100, G.style + 10);
    pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * .1); fx.soul(X(c.x), Y(1), 18, 1.4, 'gold'); fx.ring(X(c.x), Y(.8), 8, 80, .5, 'gold'); fx.flash(X(c.x), Y(1), 18, 'gold');
    const n = G.captives.filter(q => q.freed).length; hud.banner(`구출 ${n} / ${G.obj!.n}`);
  }
  function gateDown(e: Enemy) {
    e.killed = true; e.dead = true; e.fade = 1.2; G.obj && G.obj.sealed++; sfx.gong(); sfx.boom(); addShake(.7); hitstop(.12); slowmo(.35, .35); hud.flash = Math.max(hud.flash, .12);
    fx.ring(X(e.x), Y(1.8), 10, 160, .6, 'spirit'); fx.flash(X(e.x), Y(1.8), 34, 'spirit'); fx.soul(X(e.x), Y(1.8), 30, 2.4, 'spirit'); fx.smoke(X(e.x), Y(1.5), 18, 2, .4);
    G.score += 800; if (G.obj) hud.banner(`귀문 봉인 ${G.obj.sealed} / ${G.obj.n}`);
  }
  /** Gates never move; they tear open and push out a new ghost every few seconds. */
  function updateGate(e: Enemy, edt: number) {
    e.vx = e.vy = 0; e.t += edt; e.cd -= edt; const O = G.obj;
    if (O && !O.done && e.cd <= 0 && G.started && alive().filter(q => !q.T.gate).length < O.cap) {
      e.cd = O.every * rnd(.85, 1.2); const type = O.trickle[Math.floor(Math.random() * O.trickle.length)] || 'grunt';
      const q = spawnEnemy(type, e.x + rnd(-.6, .6)); q.spawnT = .6; fx.ring(X(e.x), Y(1.6), 6, 70, .4, 'spirit'); fx.soul(X(e.x), Y(1.6), 8, 1.2, 'spirit');
    }
  }
  function dissolveRest() {
    for (const e of alive()) { if (e.T.boss) continue; e.hp = 0; e.dead = true; e.killed = true; e.fade = .9; fx.smoke(X(e.x), Y(e.y + 1), 8, 1.2, .3); fx.soul(X(e.x), Y(e.y + 1.2), 8, 1.2, 'spirit'); }
    G.queue.length = 0;
  }
  function updObjective(dt: number) {
    for (const c of G.captives) if (c.freed) { c.x += c.dir * 5 * dt; c.fade -= dt * .6; }
    const O = G.obj; if (!O || O.done || !G.started || G.over) { hud.objective(...objText()); return; }
    O.el += dt; if (O.kind === 'survive') O.t -= dt;
    if (O.trickle.length && O.kind !== 'seal' && O.kind !== 'kill') {
      O.tt -= dt;
      if (O.tt <= 0 && alive().length + G.queue.length < O.cap) { O.tt = O.every * rnd(.8, 1.2); G.queue.push({ type: O.trickle[Math.floor(Math.random() * O.trickle.length)], at: G.t, side: Math.random() < .5 ? 1 : -1 }); }
    }
    for (const c of G.captives) {
      if (c.freed) continue;
      c.guarded = alive().some(e => !e.T.gate && Math.abs(e.x - c.x) < 2.6 && e.y < 1.5);
      const near = Math.abs(pl.x - c.x) < 1.6 && pl.y < 1 && pl.st !== 'hurt';
      c.prog = near && !c.guarded ? Math.min(1, c.prog + dt / 1.1) : Math.max(0, c.prog - dt * .6);
      if (c.prog >= 1) freeCaptive(c);
    }
    if (O.elite) { hud.bossHp(O.elite.hp / O.elite.T.hp, 0); if (O.elite.hp <= 0 || O.elite.dead) { O.elite = null; hud.boss(null, 0, 0); (O as any).eliteDown = true; } }
    if (O.bonus && O.bonus.k === 'fast' && O.el > O.bonus.n) O.bonus.fail = true;
    hud.objective(...objText());
    checkClear();
  }
  function objDone() {
    const O = G.obj!;
    if (O.kind === 'seal') return O.sealed >= O.n;
    if (O.kind === 'rescue') return G.captives.length > 0 && G.captives.every(c => c.freed);
    if (O.kind === 'survive') return O.t <= 0;
    if (O.kind === 'elite') return !!(O as any).eliteDown;
    return !alive().length && !G.queue.length;
  }
  /** 2.5D entrance: the ghost leaps in from a back alley (or from right in front of the camera) onto the fighting line. */
  function depthEnter(e: Enemy, side: number) {
    const front = Math.random() < .22, z0 = front ? rnd(3.2, 4.4) : -rnd(6, 10), x1 = clamp(pl.x + side * rnd(3.5, 7), LO, HI);
    let xx = x1; for (let k = 0; k < 30 && pitAt(xx); k++) xx -= side * .8;
    e.ent = { z0, x0: xx + side * rnd(0, 2.5), x1: xx, t: 0, dur: front ? .6 : .85 }; e.z = z0; e.x = e.ent.x0; e.st = 'enter'; e.spawnT = 0; e.face = pl.x > x1 ? 1 : -1;
  }
  function processQueue() {
    for (let i = G.queue.length - 1; i >= 0; i--) {
      const q = G.queue[i]; if (G.t < q.at) continue; G.queue.splice(i, 1);
      let sx = clamp(pl.x + q.side * rnd(8, 12), LO, HI); for (let k = 0; k < 30 && pitAt(sx); k++) sx -= q.side * .8;
      const e = spawnEnemy(q.type, sx);
      if (G.started && !e.T.fly && !e.T.boss && !e.T.elite && Math.random() < .65) depthEnter(e, q.side);
    }
  }
  const result = (cleared: boolean): RunResult => ({ cleared, score: Math.round(G.score), maxCombo: G.maxCombo, kills: G.kills, time: G.runTime, hpLeft: teamRatio(), char: pl.cfg.id, chapter: G.chapter + 1 });
  const teamRatio = () => { syncTeam(); let a = 0, b = 0; for (const id of ORDER) { a += team[id].hp; b += team[id].max; } return a / b; };
  const syncTeam = () => { if (team[pl.cfg.id]) team[pl.cfg.id].hp = pl.hp; };

  // ------------------------------------------------------------ combat
  const addShake = (v: number) => { if (!reduceMotion) G.shake = Math.min(1.3, G.shake + v); };
  const hitstop = (t: number) => { G.stop = Math.max(G.stop, t); };
  const slowmo = (ts: number, hold: number) => { G.ts = ts; G.tsHold = hold; };
  function addCombo() { G.combo++; G.comboT = 2.2 * (G.mod.flow > 1 ? 2 : 1); G.gauge = Math.min(100, G.gauge + 1.5 * G.mod.gauge); G.maxCombo = Math.max(G.maxCombo, G.combo); hud.combo(G.combo); }
  /** Style rises faster for varied moves, air hits and counters; it drains when you idle or get hit. */
  function addStyle(src: string, base: number) {
    let v = base * G.mod.flow; if (!pl.recent.includes(src)) v *= 2; if (!pl.ground) v *= 1.4;
    G.style = Math.min(100, G.style + v); pl.recent.push(src); if (pl.recent.length > 4) pl.recent.shift();
  }
  type HitOpt = { dmg: number; kb: [number, number]; stop?: number; heavy?: boolean; launch?: boolean; shake?: number; dir?: number; pal?: Pal; hy?: number; src?: string; air?: boolean };
  function hitEnemy(e: Enemy, o: HitOpt) {
    if (e.dead || Math.abs(e.z) > .6) return; const dir = o.dir || pl.face;
    let dmg = o.dmg * G.mod.atk;
    // 방패귀: blocks anything light that comes from the front
    if (e.T.shield && !o.heavy && !o.launch && e.st !== 'air' && e.st !== 'hurt' && (pl.x - e.x) * e.face > 0) {
      e.flash = .05; e.vx = dir * 2.5; sfx.clank(); fx.flash(X(e.x + e.face * .6), Y(e.y + 1.3), 9, 'gold'); fx.streaks(X(e.x + e.face * .6), Y(e.y + .2), 4, .6, 'gold'); hitstop(.03);
      hud.number(e.x, e.y + 2.6, 0, false, '#6d6676'); return;
    }
    if (e.T.gate) {
      if (e.spawnT > 0) return;
      e.hp -= dmg; e.flash = .09; e.shk = o.stop || .06; G.score += dmg; addStyle(o.src || pl.atk || 'hit', 2);
      fx.splat(X(e.x - dir * .3), Y(1.6 + rnd(-.6, .6)), dir, o.heavy ? 16 : 8, 1, 'spirit'); hitstop(.03); addShake((o.shake || .1) * .6);
      hud.number(e.x, 3.4, dmg, !!o.heavy, '#2f6f86'); addCombo(); sfx.hit(o.heavy);
      if (e.hp <= 0 && !e.killed) gateDown(e); return;
    }
    if (e.T.boss) { dmg = bossDamage(e, dmg, o); if (dmg <= 0) return; }
    if (e.fake) { e.hp = 0; e.dead = true; e.fade = .6; fx.smoke(X(e.x), Y(e.y + 1), 16, 1.6, .35); fx.soul(X(e.x), Y(e.y + 1.4), 12, 1.4, 'spirit'); G.says = G.says.filter(s => s.e !== e); sfx.hit(false); addCombo(); return; }
    e.hp -= dmg; e.flash = .09; e.shk = o.stop || .06; G.score += dmg * (1 + G.combo / 40) * (1 + G.style / 60);
    addStyle(o.src || pl.atk || 'hit', 3.5 + (o.heavy ? 3 : 0));
    // 강림 혼표: every second cut leaves a mark (max 5). 설화 호화: every third hit adds a circling fox flame (max 5).
    if (pl.cfg.id === 'gangrim' && o.src !== 'reap' && o.src !== 'chainB' && (e.markP = (e.markP || 0) + 1) >= 2) { e.markP = 0; e.mark = Math.min(5, (e.mark || 0) + 1); e.markT = 7; }
    if (pl.cfg.id === 'seolhwa' && o.src !== 'foxv' && ++pl.foxHits >= 3) { pl.foxHits = 0; if (pl.foxN < 5) { pl.foxN++; fx.soul(X(pl.x), Y(pl.y + 1.6), 5, .8, 'fox'); } }
    const armored = e.T.armor && !o.heavy && !o.launch && e.st !== 'air' && e.st !== 'down' && (e.poise += dmg) < 40;
    if (e.T.boss) { /* bosses never fly; they flinch */ }
    else if (!armored) {
      e.poise = 0; let kx = o.kb[0] * dir, ky = o.kb[1]; if (e.T.armor) { kx *= .6; ky *= .65; }
      const airborne = e.y > .05 || ky > 4 || e.st === 'air';
      if (e.T.fly && e.hp > 0) { e.vx = kx * .7; e.vy = clamp(ky * .25, -3, 4); e.st = 'hurt'; e.stun = o.heavy ? .55 : .35; e.t = 0; }
      else if (airborne) { e.vx = kx; e.st = 'air'; e.vy = ky !== 0 ? ky : Math.max(e.vy, 4.5); if (o.kb[1] < 0) e.vy = o.kb[1] * 4; if (o.air && e.y > .3) e.vy = Math.max(e.vy, 4.2); e.bounced = false; }
      else { e.vx = kx; e.st = 'hurt'; e.stun = o.heavy ? .6 : .38; e.t = 0; }
    }
    if (!e.T.boss) e.face = -dir;
    const hx = e.x - dir * .2, hy = e.y + (o.hy || (e.T.boss ? 1.9 : 1.4));
    fx.splat(X(hx), Y(hy), dir, o.heavy ? 22 : 12, o.heavy ? 1.45 : 1, o.pal || pal());
    hitstop(Math.min(.11, (o.stop || .05) * (o.heavy ? .8 : .55))); addShake((o.shake || .1) * .85); if (o.heavy) G.yawKick = clamp(G.yawKick - dir * .05, -.12, .12);
    hud.number(hx, hy + .6, dmg, !!o.heavy); addCombo(); sfx.hit(o.heavy);
    if (e.T.boss) { e.flash = .09; if (e.hp <= 0 && !e.killed) bossDown(e); return; }
    if (e.hp <= 0 && !e.killed && G.obj?.bonus?.k === 'air' && (e.y > .4 || e.st === 'air' || !pl.ground)) G.obj.bonus.prog++;
    if (e.hp <= 0 && !e.killed) { e.killed = true; if (G.mod.drain) { pl.hp = Math.min(pl.maxHp, pl.hp + G.mod.drain); } if (e.T.bomb) { bomberBurst(e, false); return; } if (e.st !== 'air') { e.st = 'air'; e.vy = Math.max(e.vy, 7); e.vx = dir * Math.max(Math.abs(e.vx), 6); }
      // 2.5D: heavy finishers knock the body deep into the scenery, or straight into the camera
      if (!e.T.fly && !e.T.elite && (o.heavy || o.launch)) {
        const lastOne = G.obj?.kind === 'kill' && alive().length + G.queue.length <= 0;
        if (lastOne || Math.random() < .2) { e.vz = rnd(19, 23); e.vy = 8.5; e.vx *= .35; slowmo(.35, .25); }
        else if (Math.random() < .6) { e.vz = -rnd(9, 15); e.vy = Math.max(e.vy, 9); }
      }
    }
  }
  const boxHit = (e: Enemy, x0: number, x1: number, y0: number, y1: number) => e.x + e.T.w > x0 && e.x - e.T.w < x1 && e.y + e.T.h > y0 && e.y < y1;
  const aoe = (x: number, y: number, r: number, o: HitOpt) => { for (const e of alive()) if (Math.abs(e.x - x) < r && e.y < y + 3) hitEnemy(e, { dir: Math.sign(e.x - x) || pl.face, ...o }); };
  function hurtPlayer(d: number, dir: number) {
    if (pl.hp <= 0) return; d = Math.round(d * G.mod.guard); G.style *= .4; if (G.obj?.bonus?.k === 'nohit' && !G.obj.done) G.obj.bonus.fail = true;
    if (pl.cfg.armor && (pl.st === 'atk' || pl.st === 'charge')) { pl.hp = Math.max(1, pl.hp - Math.round(d * .5)); pl.flash = .08; addShake(.2); sfx.hurt(); fx.splat(X(pl.x), Y(pl.y + 1.3), -dir, 6, .7, 'blood'); hud.number(pl.x, pl.y + 2.8, d * .5, false, '#b3262b'); return; }
    pl.hp = Math.max(0, pl.hp - d); pl.st = 'hurt'; pl.t = 0; pl.hurtV = (pl.hurtV + 1) % 2; pl.vx = dir * 7; pl.vy = pl.ground ? 4 : pl.vy; pl.ground = false; pl.flash = .1; pl.iframe = .6; pl.flick = .6; pl.atk = null; pl.rot = 0;
    G.combo = 0; G.comboT = 0; hud.combo(0); addShake(.4); hitstop(.07); sfx.hurt(); fx.splat(X(pl.x), Y(pl.y + 1.3), dir, 14, 1, 'blood');
    hud.number(pl.x, pl.y + 2.8, d, false, '#b3262b');
    if (pl.hp <= 0 && !G.over) {
      const me = pl.cfg.id; team[me].hp = 0; team[me].ko = true;
      const next = ORDER.map((_, i) => ORDER[(ORDER.indexOf(me) + i + 1) % 3]).find(id => !team[id].ko && id !== G.gone);
      if (next) { slowmo(.3, .5); const name = pl.cfg.name; G.swapCd = 0; setChar(next, true); hud.banner(`${name} 쓰러짐 · ${pl.cfg.name} 교대`); pl.iframe = 1.4; pl.flick = 1; return; }
      G.over = true; G.active = false; releaseAll(); slowmo(.25, 1.2); hud.banner('모두 쓰러졌다'); setTimeout(() => hooks.onEnd(result(false)), 1800);
    }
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
      if (p.life <= 0 || p.x < LO - 6 || p.x > HI + 6) { if (p.glow) { fx.soul(X(p.x), Y(p.y), 8, 1, p.trail || 'fox'); fx.ring(X(p.x), Y(p.y), 2, 18, .25, p.trail || 'fox'); } projs.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------ player actions
  function swapStep(d: number) {
    for (let i = 1; i < 3; i++) { const id = ORDER[(ORDER.indexOf(pl.cfg.id) + d * i + 3) % 3]; if (!team[id]?.ko && id !== G.gone) { setChar(id); return; } }
  }
  function setChar(id: string, forced = false) {
    if (id === pl.cfg.id || (!forced && (G.ult || G.chain || pl.st === 'leap' || (G.started && G.swapCd > 0)))) return;
    if (id === G.gone && !forced) { hud.banner(PLAYERS[id].name + '은(는) 떠났다'); return; }
    if (G.started && team[id]?.ko) { hud.banner(PLAYERS[id].name + ' 회복 중'); return; }
    syncTeam(); pl.cfg = PLAYERS[id]; pl.maxHp = team[id].max; pl.hp = Math.max(1, team[id].hp);
    if (forced) { pl.st = 'move'; G.ult = null; G.chain = null; hud.cutEnd(); }
    pl.st = 'move'; pl.atk = null; pl.blinkCd = 0; pl.specCd = 0; pl.rot = 0; pl.hero = heroOf(id); pl.hero.face = pl.face;
    hud.setAccent(pl.cfg.accent, pl.cfg.name); onCharChange(id);
    if (G.started) {
      fx.smoke(X(pl.x), Y(pl.y + 1), 12, 1.2, .25); fx.soul(X(pl.x), Y(pl.y + 1.3), 14, 1.2, pal()); fx.ring(X(pl.x), Y(pl.y + .1), 6, 110, .4, pal(), .25); sfx.swap();
      // 교대 연계: the incoming hero enters swinging
      G.swapCd = 1.6; pl.iframe = .35; ghostOf(.6, .35);
      fx.slash(id === 'taeho' ? 'slam' : 'cut1', X(pl.x), Y(pl.y), pl.face, id === 'taeho' ? 'fire' : pal(), 1.25, { life: .32 });
      aoe(pl.x + pl.face * 1.4, pl.y, 2.8, { dmg: 12, kb: [5, 8], stop: .08, heavy: true, launch: true, shake: .3, pal: pal(), src: 'tag' });
      hud.banner(pl.cfg.name + ' · 교대');
    }
  }
  /** 반격: right after a perfect dodge, the next attack becomes a teleport strike behind the nearest foe. */
  function doCounter() {
    let tg: Enemy | null = null, best = 10; for (const e of alive()) { const d = Math.abs(e.x - pl.x); if (d < best) { best = d; tg = e; } }
    if (!tg) return false;
    G.counterReady = false; ghostOf(.7, .45);
    const side = Math.sign(tg.x - pl.x) || pl.face, ox = pl.x;
    pl.x = clamp(tg.x + side * (tg.T.w + .9), LO, HI); pl.y = Math.max(0, tg.y); pl.face = -side;
    fx.line(X(ox), Y(pl.y + 1.2), X(pl.x), Y(pl.y + 1.2), 10, .4, 0, 'gold');
    startAtk(pl.cfg.combo[pl.cfg.combo.length - 1]);
    hitEnemy(tg, { dmg: 26 * G.mod.counter, kb: [7, 10], stop: .16, heavy: true, launch: true, shake: .5, dir: pl.face, pal: 'gold', src: 'counter' });
    fx.slash('cut1', X(pl.x), Y(pl.y), pl.face, 'gold', 1.5, { life: .4 }); fx.flash(X(tg.x), Y(tg.y + 1.5), 24, 'gold');
    G.style = Math.min(100, G.style + 25); sfx.gong(); slowmo(.3, .3); hud.banner('반격'); hud.flash = Math.max(hud.flash, .1);
    return true;
  }
  function startAtk(name: string) {
    const A = ATK[name]; pl.st = 'atk'; pl.atk = name; pl.t = 0; pl.hitN = 0; pl.hitSet = new Set(); pl.launched = false; pl.fxDone = false;
    if (keys.left && !keys.right) pl.face = -1; else if (keys.right && !keys.left) pl.face = 1;
    if (A.air) { pl.vy = Math.max(pl.vy, 2.5); pl.airAtk++; }
    if (A.spin) pl.rotV = -pl.face * TAU * 3.2;
    sfx.slash(pl.cfg.id, !!A.heavy); const [t, ay, sc] = A.arc; pl.arcPending = { type: t, y: ay, sc, at: A.hit[0] * .75 };
    pl.sq = -.6;
  }
  function doBlink() {
    const B = pl.cfg.blink; if (pl.blinkCd > 0) return false; if (!pl.ground && pl.airBlinks >= B.air) return false;
    let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.up ? 1 : 0) - (keys.down && !pl.ground ? 1 : 0); if (!dx && !dy) dx = pl.face;
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    const x0 = pl.x, y0 = pl.y; let x1 = clamp(x0 + dx * B.dist, LO, HI); const y1 = Math.max(floorAt(x1, y0 + dy * B.dist) < -50 ? y0 + dy * B.dist : 0, y0 + dy * B.dist);
    for (const p of G.stage?.plats || []) if (p.solid && Math.max(y0, y1) < p.y && Math.min(x0, x1) < p.x1 + .4 && Math.max(x0, x1) > p.x0 - .4) x1 = x0 < p.x0 ? p.x0 - .4 : p.x1 + .4;
    pl.blinkFromAtk = pl.st === 'atk' && !!pl.atk && pl.cfg.combo.includes(pl.atk);
    if (pl.blinkFromAtk && pl.cfg.id === 'gangrim') { const L = pl.cfg.combo, ci = L.indexOf(pl.atk!); pl.lastNext = L[Math.min(L.length - 1, ci + 1)]; pl.lastAtkEnd = G.t + .3; }
    pl.blinkAt = G.t;
    let perfect = false;
    for (const e of alive()) if (Math.abs(e.x - x0) < e.T.range + 1.2 && y0 < 2.5 && ((e.st === 'wind' && e.t > (e.wd || e.T.wind) - (G.mod.counter > 1 ? .4 : .28)) || (e.st === 'atk' && e.t < e.T.atk))) perfect = true;
    for (const a of G.arrows) if (Math.abs(a.x - x0) < 2.5 && Math.abs(a.y - (y0 + 1.2)) < 1.4) perfect = true;
    for (const a of G.eproj) if (Math.abs(a.x - x0) < 2.2 && Math.abs(a.y - (y0 + 1.2)) < 1.6) perfect = true;
    for (const L of G.lanes) if (L.t > L.warn - .25 && L.t < L.warn + .1 && y0 >= L.y0 - .5 && y0 < L.y1) perfect = true;
    for (const w of G.gwaves) if (Math.abs(w.x - x0) < 2.2 && y0 < w.h) perfect = true;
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
    pl.vx = dx * 7; pl.vy = dy > 0 ? dy * 8 : (pl.ground ? 0 : Math.max(pl.vy, 1)); pl.ground = pl.y <= floorAt(pl.x, pl.y) + .001; if (!pl.ground) pl.airBlinks++;
    pl.st = 'blink'; pl.t = 0; pl.iframe = .26; pl.blinkCd = B.cd * G.mod.blink; pl.rot = 0;
    fx.soul(X(x1), Y(y1 + 1.2), 7, 1, pal()); fx.ring(X(x1), Y(y1 + 1.2), 30, 4, .2, pal()); sfx.blink(); addShake(.05);
    if (B.smash) { fx.quake(X(x1), 'gold', .7); addShake(.2); aoe(x1, y1, 2.8, { dmg: 8, kb: [5, 4], stop: .06, shake: .15, pal: 'gold' }); }
    if (perfect) { G.perfectT = 1.4; G.counterReady = true; G.style = Math.min(100, G.style + 15); slowmo(.2, .22); G.gauge = Math.min(100, G.gauge + 15); sfx.perfect(); hud.flash = Math.max(hud.flash, .14); hud.banner('완벽 회피 · 반격 [공격]'); hud.vignette(true); }
    return true;
  }
  function doSpecial() {
    if (pl.specCd > 0 || G.ult || G.chain) return; const id = pl.cfg.special;
    if (id === 'chain') {
      const list = alive().filter(e => Math.abs(e.x - pl.x) < 17).sort((a, b) => Math.abs(a.x - pl.x) - Math.abs(b.x - pl.x)).slice(0, 6);
      if (!list.length) { doBlink(); return; }
      pl.specCd = 2.5 * G.mod.special; G.chain = { list, i: 0, t: 0, phase: 0, bombs: [] }; pl.st = 'chain'; pl.t = 0; pl.iframe = 9; pl.rot = 0; sfx.charge(); slowmo(.8, .4);
    } else if (id === 'leap') {
      let tg: Enemy | null = null, best = 1e9; for (const e of alive()) { const d = Math.abs(e.x - pl.x); if (d < best && d < 16) { best = d; tg = e; } }
      const tx = clamp(tg ? tg.x : pl.x + pl.face * 6, LO, HI);
      pl.specCd = 3 * G.mod.special; pl.st = 'leap'; pl.t = 0; pl.iframe = 9; pl.vy = 19; pl.ground = false; pl.rot = 0; pl.vx = (tx - pl.x) / (2 * 19 / 44); pl.face = tx >= pl.x ? 1 : -1;
      sfx.roar(); fx.ring(X(pl.x), 0, 10, 140, .4, 'gold', .2); fx.dust(X(pl.x), 14, 1.4); aoe(pl.x, pl.y, 4.5, { dmg: 4, kb: [3, 3], stop: .03, pal: 'gold' });
    } else {
      pl.specCd = 2.2 * G.mod.special; sfx.fox(); foxVolley(5 + pl.foxN, .25); pl.foxN = 0;
      fx.ring(X(pl.x), Y(pl.y + 1.4), 6, 70, .4, 'fox'); fx.soul(X(pl.x), Y(pl.y + 1.4), 16, 1.3, 'fox');
    }
  }
  function foxVolley(n: number, d0: number) {
    const targets = alive().sort((a, b) => Math.abs(a.x - pl.x) - Math.abs(b.x - pl.x));
    for (let i = 0; i < n; i++) spawnProj({ x: pl.x, y: pl.y + 1.7, orb: i * TAU / n, delay: d0 + i * .06, homing: true, spd: 17, target: targets[i % Math.max(1, targets.length)] || null, glow: true, size: 1.1, trail: 'fox', life: 2.2, hitOpt: { dmg: 9, kb: [3, 6], stop: .05, shake: .15, pal: 'fox', src: 'foxv' } });
  }
  /** 명부 회수: every 혼표 on the field bursts at once. */
  function reapMarks() {
    let n = 0;
    for (const e of alive()) {
      const m = e.mark || 0; if (!m || Math.abs(e.x - pl.x) > 16) continue; e.mark = 0; n++;
      const ee = e; setTimeout(() => { if (ee.dead) return; fx.ring(X(ee.x), Y(ee.y + 1.2), 6, 40 + m * 16, .4, 'spirit'); fx.soul(X(ee.x), Y(ee.y + 1.3), 6 + m * 3, 1.2, 'spirit'); fx.flash(X(ee.x), Y(ee.y + 1.2), 10 + m * 4, 'spirit');
        hitEnemy(ee, { dmg: 6 * m, kb: [2, 8 + m * 1.5], stop: .05 + m * .015, heavy: m >= 3, launch: m >= 3, shake: .1 + m * .06, dir: Math.sign(ee.x - pl.x) || pl.face, src: 'reap', hy: 1.2 }); }, 60 + n * 45);
    }
    if (n) { sfx.boom(); hud.banner(`명부 회수 · ${n}`); }
  }
  /** Z held: each hero gathers power their own way, released on letting go. */
  function startCharge() { pl.st = 'charge'; pl.t = 0; pl.chLv = 0; pl.atk = null; pl.pulseT = 0; sfx.charge(); }
  function releaseCharge() {
    const id = pl.cfg.id, lv = pl.chLv; pl.st = 'move';
    if (id === 'taeho') { if (lv) { startAtk(pl.cfg.charge[lv - 1]); if (lv === 3) { sfx.roar(); hud.banner('천근참'); } } return; }
    if (id === 'gangrim') { startAtk('kch'); return; }
    startAtk('sch'); if (pl.foxN) { sfx.fox(); foxVolley(pl.foxN * 2, .08); hud.banner(`호화 개방 · ${pl.foxN}`); pl.foxN = 0; }
  }
  function doUlt() {
    if (G.gauge < 100 || G.ult || G.chain || pl.st === 'leap') return;
    G.gauge = 0; G.ult = { id: pl.cfg.ult, t: 0, n: 0, stepT: 0, phase: 0, cam: { yaw: .78, d: 12.5, ty: 2.4 }, release: false };
    pl.st = 'ult'; pl.t = 0; pl.iframe = 99; pl.rot = 0;
    hud.cutin(pl.cfg.ultName, (useSprite(pl.cfg.id) && cutinPortrait(pl.cfg.id)) || (useSprite(pl.cfg.id) ? drawSprite(Object.assign(document.createElement('canvas'), { width: 300, height: 300 }), pl.cfg.id as HeroId, 'special', 0, 1.1) : portrait(pl.cfg.id as HeroId, 'g4w', 240, 240)));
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
      if (!pl.ground && pl.wallT > 0 && take('jump', 160)) {
        pl.vy = cfg.jumpV * .98; pl.vx = -pl.wallDir * 5; pl.face = -pl.wallDir; pl.jumps = 1; pl.wallLock = .1; pl.kickT = .5; pl.wallT = 0; pl.airBlinks = 0;
        fx.dust(X(pl.x + pl.wallDir * .4), 6, .8); fx.ring(X(pl.x + pl.wallDir * .4), Y(pl.y + 1), 4, 30, .22, pal(), .4); sfx.swing(.8); addShake(.05);
      }
      else if (pl.ground && pl.y > .05 && keys.down && take('jump', 160)) { pl.dropY = pl.y; pl.dropT = .3; pl.ground = false; pl.vy = -2; pl.jumps = 1; }
      else if (take('jump', 160) && (pl.ground || pl.jumps < cfg.jumps)) {
        if (pl.st === 'atk') { pl.st = 'move'; pl.atk = null; }
        pl.vy = pl.ground ? cfg.jumpV : cfg.jumpV - 1.5;
        if (!pl.ground) { fx.ring(X(pl.x), Y(pl.y + .2), 4, 34, .25, pal(), .35); fx.soul(X(pl.x), Y(pl.y + .3), 5, .8, pal()); } else fx.dust(X(pl.x), 6);
        pl.jumps++; pl.ground = false; sfx.swing(.6);
      }
    }
    if (pl.sealT > 0) { pl.sealT -= dt; if (take('atk', 200)) { sfx.seal(); hud.banner('무기 봉인'); } }
    if (G.counterReady && G.perfectT > 0 && pl.st !== 'chain' && pl.st !== 'ult' && take('atk', 200)) { if (doCounter()) return; }
    pl.holdT = keys.atk ? pl.holdT + dt : 0;
    if (pl.holdT > .32 && pl.ground && pl.sealT <= 0 && (pl.st === 'move' || (pl.st === 'atk' && pl.t > A!.hit[A!.hit.length - 1] + .04))) { startCharge(); return; }
    if (canAct && take('atk', 200)) {
      if (pl.ground) {
        if (keys.up) startAtk(cfg.up);
        else if (keys.down) startAtk(cfg.low);
        else if (G.t - pl.blinkAt < .32 && !(cfg.id === 'gangrim' && pl.blinkFromAtk)) { pl.blinkAt = -9; startAtk(cfg.dash); }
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
      pl.kickT -= dt; const max = cfg.spd * 1.08, acc = (pl.ground ? cfg.acc : cfg.acc * (pl.kickT > 0 ? 2.2 : .55)) * 1.15;
      if (ax && pl.wallLock <= 0) { pl.vx += ax * acc * dt; pl.face = ax; } else if (pl.ground) pl.vx *= Math.exp(-14 * dt); else pl.vx *= Math.exp(-2 * dt);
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
        if (pl.atk === 'kch') reapMarks();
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
          if (boxHit(e, x0, x1, pl.y + b[2], pl.y + b[3])) { pl.hitSet.add(key); hitEnemy(e, { dmg: A.dmg, kb: A.kb, stop: A.stop, heavy: A.heavy, launch: A.launch, shake: A.shake, pal: A.heavy && cfg.id === 'taeho' ? 'fire' : pal(), air: A.air, src: pl.atk! }); }
        }
        hitJars(x0, x1, pl.y + b[2], pl.y + b[3]); if (h === 0 && pl.hitN === 0 && !pl.hitSet.has(-1)) { pl.hitSet.add(-1); hitSecrets(x0, x1, pl.y + b[2], pl.y + b[3], A.dmg); }
        if (pl.t >= t0 + A.act) pl.hitN = h + 1;
      }
      if (A.launch && pl.t >= A.hit[0] + .02 && pl.ground && !pl.launched) { pl.vy = 19; pl.ground = false; pl.launched = true; pl.jumps = 1; pl.airAtk = 0; }
      if (pl.t >= A.dur) { pl.lastAtkEnd = G.t; const L = cfg.combo, ci = L.indexOf(pl.atk!); pl.lastNext = !A.air && ci >= 0 && ci + 1 < L.length ? L[ci + 1] : (pl.atk === cfg.dash || pl.atk === cfg.low) ? L[1] : null; pl.st = 'move'; pl.atk = null; pl.launched = false; }
    } else if (st === 'slam') { pl.t += dt; pl.vy = -36; if (Math.random() < .5) fx.soul(X(pl.x), Y(pl.y + 1), 1, .8, pal()); if (pl.t > .02 && Math.random() < .5) ghostOf(.35, .18); }
    else if (st === 'leap') { pl.t += dt; if (Math.random() < .6) ghostOf(.35, .2); }
    else if (st === 'charge') {
      pl.t += dt; pl.vx *= Math.exp(-12 * dt); pl.pulseT -= dt; const T = cfg.chargeT, c = pal() as Pal;
      if (ax) pl.face = ax;
      if (pl.chLv < T.length && pl.t >= T[pl.chLv]) {
        pl.chLv++; sfx.level(pl.chLv); fx.flash(X(pl.x), Y(pl.y + 1.3), 10 + pl.chLv * 5, cfg.id === 'taeho' && pl.chLv === 3 ? 'fire' : c); pl.sq = .6;
        if (cfg.id === 'seolhwa' && pl.foxN < 5) pl.foxN++;
        if (cfg.id === 'taeho') { addShake(.1 * pl.chLv); fx.dust(X(pl.x), 4 + pl.chLv * 3, .8); }
      }
      if (pl.pulseT <= 0) { pl.pulseT = .13; fx.ring(X(pl.x), Y(pl.y + 1.2), 40 + pl.chLv * 10, 6, .22, cfg.id === 'taeho' && pl.chLv >= 2 ? 'fire' : c, .55); }
      if (!keys.atk) releaseCharge();
    }
    else if (st === 'hurt') { pl.t += dt; pl.vx *= Math.exp(-6 * dt); if (pl.t > .32) pl.st = 'move'; }
    else if (st === 'chain') { updateChain(dt); return; }
    else if (st === 'ult') return;
    // physics
    const grav = pl.st === 'atk' && A && A.air ? 16 : pl.st === 'blink' ? 20 : 44;
    if (!pl.ground) { pl.vy -= grav * dt; pl.vy = Math.max(pl.vy, -42); }
    const py0 = pl.y; pl.dropT -= dt;
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    const px0 = pl.x - pl.vx * dt, wd = wallPush(pl, px0, .4); pl.wallT -= dt; pl.wallLock -= dt;
    if (wd && !pl.ground) { pl.wallT = .14; pl.wallDir = wd; if (ax === wd && pl.vy < -2.6) { pl.vy = -2.6; if (Math.random() < .3) fx.dust(X(pl.x + wd * .3), 1, .5); } }
    let fl = pl.vy <= 0 ? floorAt(pl.x, py0, pl.dropT > 0 ? pl.dropY : -1) : -99;
    if (pl.ground && pl.vy <= 0 && fl < pl.y && pl.y - fl < .4) pl.y = fl;   // stay on a bobbing boat or a small step down
    if (fl < -50 && pl.vy > 0) fl = -99;
    if (pl.x < LO) { pl.x = LO; pl.vx = 0; } if (pl.x > HI) { pl.x = HI; pl.vx = 0; }
    if (pl.y < -2.4) { fallRespawn(); return; }
    if (pl.ground && !pitAt(pl.x - 1.1) && !pitAt(pl.x + 1.1) && !pitAt(pl.x) && Math.abs(pl.y - floorAt(pl.x, pl.y)) < .05 && !(G.stage?.plats.some(p => p.bob && pl.x >= p.x0 - .3 && pl.x <= p.x1 + .3))) pl.safeX = pl.x;
    if (pl.y <= fl) {
      if (!pl.ground) {
        pl.sq = Math.min(1, .4 + Math.abs(pl.vy) / 40);
        if (pl.st === 'slam') {
          pl.st = 'move'; pl.vx = 0; const S = cfg.slam;
          fx.quake(X(pl.x), cfg.id === 'taeho' ? 'fire' : pal(), S.r / 4.5); fx.dust(X(pl.x), 14, 1.5); fx.flash(X(pl.x), -6, 16, pal());
          addShake(.4 + S.dmg / 40); hitstop(.08); sfx.hit(true);
          hitJars(pl.x - S.r * .8, pl.x + S.r * .8, pl.y - .5, pl.y + 2); aoe(pl.x, pl.y, S.r * .8, { dmg: S.dmg, kb: [4, 10], stop: .09, heavy: true, launch: true, shake: .2, hy: .8 });
        } else if (pl.st === 'leap') {
          pl.st = 'move'; pl.vx = 0; pl.iframe = .3;
          fx.quake(X(pl.x), 'fire', 2); fx.dust(X(pl.x), 26, 2.2); fx.flash(X(pl.x), -10, 26, 'gold');
          for (let i = -1; i <= 1; i++) fx.line(X(pl.x + i * 1.1 - 1.2), Y(3.2), X(pl.x + i * 1.1 + .4), Y(.1), i ? 6 : 9, .35, 0, i ? 'gold' : 'fire');
          addShake(.9); hitstop(.14); sfx.boom(); hud.flash = Math.max(hud.flash, .1);
          aoe(pl.x, 0, 6, { dmg: 28, kb: [7, 12], stop: .12, heavy: true, launch: true, shake: .2, pal: 'fire', hy: 1 });
        } else fx.dust(X(pl.x), 5, .8);
        if (pl.st === 'atk' && A && A.air) { pl.st = 'move'; pl.atk = null; }
      }
      pl.y = fl; pl.vy = Math.max(0, pl.vy); pl.ground = true; pl.jumps = 0; pl.airBlinks = 0; pl.airAtk = 0;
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
          pl.x = clamp(e.x - side * 1.3, LO, HI); pl.y = e.y; pl.face = e.x > pl.x ? 1 : -1;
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
          const m = e.mark || 0; e.mark = 0; if (m) fx.ring(X(b.x), Y(b.y + 1.2), 10, 70 + m * 18, .45, 'spirit', .5);
          if (!e.dead) hitEnemy(e, { dmg: 16 + m * 6, kb: [2, 11 + m], stop: .1, heavy: true, launch: true, shake: .3 + m * .05, dir: Math.sign(e.x - b.x) || 1, src: 'chainB' });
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
          if (e) { pl.x = clamp(e.x + rnd(-2.2, 2.2), LO, HI); pl.y = Math.max(0, e.y + rnd(-.3, 1.8)); pl.face = e.x > pl.x ? 1 : -1; hitEnemy(e, { dmg: 5, kb: [0, 1.2], stop: .02, shake: .1, dir: pl.face }); e.st = 'air'; e.vy = Math.max(1.5, e.vy * .3); e.vx *= .2; }
          else { pl.x = clamp(pl.x + rnd(-5, 5), LO, HI); pl.y = rnd(0, 3); }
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
    /** 백호강림: a giant white-tiger spirit rises behind Taeho; four earth-splitting swings, three tiger-claw rakes across the screen, then the dive. */
    tiger(U, rdt) {
      U.spirit = Math.min(1, (U.spirit || 0) + rdt * (U.phase >= 1 ? 2.5 : 0));
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; U.n = 0; U.stepT = .1; hud.cutOut(); sfx.roar(); fx.dust(X(pl.x), 24, 2.4); fx.ring(X(pl.x), 0, 10, 220, .5, 'gold', .2); fx.flash(X(pl.x), Y(2), 40, 'gold'); addShake(.6); } }
      else if (U.phase === 1) {
        U.cam = { yaw: -.35 + U.n * .12, d: 14.5, ty: 2.8 }; U.stepT -= rdt;
        if (U.stepT <= 0 && U.n < 4) {
          U.stepT = .24; U.n++; const f = pl.face, heavy = U.n === 4;
          fx.slash(U.n % 2 ? 'cut1' : 'slam', X(pl.x), Y(pl.y), f, U.n % 2 ? 'gold' : 'fire', 2.3, { life: .38 });
          fx.quake(X(pl.x + f * 2.5), 'fire', heavy ? 3 : 1.8); fx.dust(X(pl.x + f * 2), 16, 2.2);
          // ground shockwave racing outward
          for (let i = 1; i <= 4; i++) fx.line(X(pl.x + f * i * 2.2), Y(.2), X(pl.x + f * (i * 2.2 + 1.6)), Y(.15), 6 - i, .3, i * .05, 'gold');
          for (let i = 0; i < 10; i++) fx.parts.push({ k: 'drop', x: X(pl.x + f * rnd(1, 6)), y: Y(.2), vx: X(f * rnd(1, 6)), vy: -rnd(200, 520), r: rnd(1.2, 3), t: 0, life: 2, c: '#2b2731' });
          for (const e of alive()) if (Math.abs(e.x - pl.x) < 13) { hitEnemy(e, { dmg: 9, kb: [0, 3.5], stop: .04, heavy: true, shake: .25, dir: Math.sign(e.x - pl.x) || f, pal: 'gold', src: 'ult' }); e.st = 'air'; e.vy = Math.max(3, e.vy * .3); e.vx *= .2; }
          addShake(.55); sfx.hit(true); sfx.slash('taeho', true); ghostOf(.5, .3);
        }
        if (U.n >= 4 && U.stepT <= 0) { U.phase = 2; U.t = 0; U.claw = 0; sfx.roar(); }
      } else if (U.phase === 2) {
        pl.y = eOut(Math.min(1, U.t / .35)) * 5.5; U.cam = { yaw: -.15, d: 15.5, ty: 3.4 }; if (Math.random() < .6) ghostOf(.4, .25);
        // three tiger-claw rakes torn across the whole screen
        if (U.claw < 3 && U.t > .1 + U.claw * .09) {
          const k = U.claw - 1; U.claw++;
          fx.line(X(pl.x - 9), Y(6.2 + k * .9), X(pl.x + 9), Y(-.4 + k * .9), 15, .6, 0, U.claw === 2 ? 'fire' : 'gold');
          for (const e of alive()) hitEnemy(e, { dmg: 8, kb: [0, 2], stop: .05, heavy: true, shake: .35, dir: Math.sign(e.x - pl.x) || 1, pal: 'gold', src: 'ult' });
          sfx.slash('taeho', true); addShake(.5); hud.flash = Math.max(hud.flash, .06);
        }
        if (U.t > .5) { U.phase = 3; U.t = 0; const tg = nearest(); if (tg) { pl.face = tg.x > pl.x ? 1 : -1; pl.x = clamp(lerp(pl.x, tg.x, .7), LO, HI); } }
      } else if (U.phase === 3) {
        pl.y -= rdt * 70; U.cam = { yaw: -.2, d: 13.2, ty: 2.4 }; ghostOf(.5, .25);
        if (pl.y <= 0) {
          pl.y = 0; U.phase = 4; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 18, ty: 2.8 };
          fx.quake(X(pl.x), 'fire', 5); fx.dust(X(pl.x), 50, 3.4); fx.flash(X(pl.x), -16, 60, 'gold'); fx.ring(X(pl.x), 0, 20, 520, .7, 'gold', .2);
          for (let i = -1; i <= 1; i++) fx.line(X(pl.x + i * 2.6 - 3), Y(5.5), X(pl.x + i * 2.6 + .8), Y(0), i ? 12 : 18, .55, 0, i ? 'gold' : 'fire');
          for (const e of alive()) hitEnemy(e, { dmg: 40, kb: [8, 15], stop: .25, heavy: true, launch: true, shake: .3, dir: Math.sign(e.x - pl.x) || 1, pal: 'fire', src: 'ult' });
          hud.flash = .3; addShake(1.4); sfx.boom(); sfx.roar(); hitstop(.25);
        }
      } else if (U.phase === 4) { U.spirit = Math.max(0, 1 - U.t * 1.6); if (U.t > .9) endUlt(); }
    },
    /** 구미호 강신: the nine tails unfurl one by one as Seolhwa blinks through the crowd; then every foxfire converges and bursts. */
    nine(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; U.home = pl.x; hud.cutOut(); sfx.fox(); } }
      else if (U.phase === 1) {
        U.stepT -= rdt; U.cam = { yaw: lerp(.8, -.8, Math.min(1, U.t / 1.1)), d: 13.8, ty: 2.8 };
        if (U.stepT <= 0 && U.n < 9) {
          U.stepT = .12; U.n++; const al = alive(), e = al.length ? al[U.n % al.length] : null, ox = pl.x, oy = pl.y;
          ghostOf(.6, .45);
          if (e) { pl.x = clamp(e.x - (U.n % 2 ? 1.6 : -1.6), LO, HI); pl.y = Math.max(0, e.y + rnd(0, 1.2)); pl.face = e.x > pl.x ? 1 : -1; }
          else { pl.x = clamp(U.home + rnd(-5, 5), LO, HI); pl.y = rnd(0, 2.5); }
          fx.line(X(ox), Y(oy + 1.2), X(pl.x), Y(pl.y + 1.2), 6, .3, 0, 'fox');
          fx.slash(U.n % 2 ? 'cut1' : 'cut2', X(pl.x), Y(pl.y), pl.face, 'fox', 1.6, { rz: rnd(-.6, .6) });
          if (e) { fx.flash(X(e.x), Y(e.y + 1.3), 16, 'fox'); fx.soul(X(e.x), Y(e.y + 1.3), 8, 1.4, 'fox'); hitEnemy(e, { dmg: 6, kb: [0, 1.5], stop: .02, shake: .12, dir: pl.face, pal: 'fox', src: 'ult' }); e.st = 'air'; e.vy = Math.max(2.5, e.vy * .3); e.vx *= .2; }
          sfx.slash('seolhwa'); sfx.fox();
        }
        if (U.n >= 9 && U.stepT <= 0) { U.phase = 2; U.t = 0; pl.x = clamp(U.home, LO, HI); pl.y = 0; U.cam = { yaw: .2, d: 11.8, ty: 2.6 }; ghostOf(.7, .4); }
      } else if (U.phase === 2) {
        // every foxfire flies home to her
        if (Math.random() < .9) { const a = rnd(0, TAU), r = rnd(5, 9); fx.parts.push({ k: 'soul', x: X(pl.x + Math.cos(a) * r), y: Y(1.4 + Math.sin(a) * r * .5), vx: X(-Math.cos(a) * r * 2.2), vy: -Y(-Math.sin(a) * r * 1.1), r: 3.4, t: 0, life: .45, ph: 0, c: [184, 140, 255] }); }
        if (U.t > .55) {
          U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 17.6, ty: 2.5 };
          fx.flash(X(pl.x), Y(1.5), 70, 'fox'); fx.ring(X(pl.x), Y(1.2), 20, 460, .7, 'fox', .4); fx.ring(X(pl.x), 0, 20, 380, .6, 'fox', .2); fx.soul(X(pl.x), Y(1.4), 50, 3, 'fox');
          for (const e of alive()) { fx.ring(X(e.x), Y(e.y + 1.2), 6, 90, .45, 'fox'); fx.soul(X(e.x), Y(e.y + 1.2), 20, 1.6, 'fox'); hitEnemy(e, { dmg: 42, kb: [6, 13], stop: .2, heavy: true, launch: true, shake: .2, dir: Math.sign(e.x - pl.x) || 1, pal: 'fox', src: 'ult' }); }
          hud.flash = .3; addShake(1.1); sfx.boom(); hitstop(.22);
        }
      } else if (U.t > .9) endUlt();
    },
  };

  // ------------------------------------------------------------ update: enemies
  function updateEnemies(dt: number) {
    let attackers = enemies.filter(e => e.st === 'wind' || e.st === 'atk').length;
    const freeze = G.ult && !G.ult.release ? .1 : 1;
    for (const e of enemies) {
      const T = e.T, edt = dt * (G.perfectT > 0 ? .35 : 1) * freeze;
      if (e.spawnT > 0) e.spawnT -= dt; e.flash -= dt; e.shk -= dt; if (e.markT! > 0 && (e.markT! -= dt) <= 0) e.mark = 0;
      if (e.dead) { e.fade -= dt * (e.T.boss ? .6 : 1.8); if (e.fade > 0 && Math.random() < (e.T.boss ? 1 : .5)) fx.soul(X(e.x + rnd(-.4, .4) * (e.T.boss ? 4 : 1)), Y(e.y + rnd(.2, 1.4) * (e.T.boss ? 2 : 1)), 1, 1, 'spirit'); if (e.boss) e.boss.update('hurt', dt, 0); continue; }
      if (e.boss) { updateBoss(e, edt); continue; }
      if (e.T.gate) { updateGate(e, edt); continue; }
      if (e.st === 'enter' && e.ent) {
        const N = e.ent; N.t += edt; const k = Math.min(1, N.t / N.dur);
        e.z = N.z0 * (1 - k); e.x = lerp(N.x0, N.x1, k); e.y = 4 * (N.z0 > 0 ? 1.6 : 3.2) * k * (1 - k);
        if (k >= 1) { e.z = 0; e.y = 0; e.st = 'idle'; e.cd = rnd(.3, .8); e.ent = undefined; fx.dust(X(e.x), 8, 1); addShake(.06); }
        e.foe.update('air', 0, edt, 0); continue;
      }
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
        if (G.stop <= 0 || e.shk <= 0) { e.x = clamp(e.x + e.vx * edt, LO - 1, HI + 1); e.y = clamp(e.y + e.vy * edt, .2, 7.5); }
        e.foe.update(e.st, 0, edt, e.vx / BU * e.face);
        continue;
      }
      let custom = false;
      if (T.ranged && ['idle', 'walk', 'wind', 'atk', 'rec'].includes(e.st)) { archerAI(e, edt); custom = true; }
      if (T.bomb && ['idle', 'walk', 'wind'].includes(e.st)) { bomberAI(e, edt); custom = true; if (e.dead) continue; }
      if (!custom) {
      if (e.st === 'idle' || e.st === 'walk') {
        e.cd -= edt; const dx = pl.x - e.x, ad = Math.abs(dx);
        if (G.started && !G.ult) {
          e.face = dx > 0 ? 1 : -1; let sep = 0;
          for (const o of enemies) if (o !== e && !o.dead && Math.abs(o.x - e.x) < 1.5) sep += Math.sign(e.x - o.x || rnd(-1, 1)) * 2;
          // the hero went up on a roof: climb after them
          if (e.type === 'jailer' && ad > 4 && ad < 9 && Math.abs(pl.y - e.y) < 2 && e.cd <= 0 && attackers < 2 && pl.hp > 0) { e.st = 'wind'; e.t = 0; e.move = 'hook'; attackers++; e.vx = 0; }
          else if (pl.ground && pl.y - e.y > 1.1 && ad < 4.5 && Math.abs(e.vy) < .01 && e.cd < .6 && !T.armor) { e.vy = 15; e.vx = Math.sign(dx) * 3.2; e.cd = 1; fx.dust(X(e.x), 4, .7); }
          if (ad > T.range * .85) { e.vx = lerp(e.vx, Math.sign(dx) * T.spd + sep, 1 - Math.exp(-6 * edt)); e.st = 'walk'; }
          else { e.vx = lerp(e.vx, sep * .5, 1 - Math.exp(-8 * edt)); e.st = 'idle'; if (e.cd <= 0 && attackers < 2 && pl.hp > 0) { e.st = 'wind'; e.t = 0; attackers++; } }
        } else e.vx *= Math.exp(-6 * edt);
      } else if (e.st === 'wind' && e.move === 'hook') {
        e.t += edt; e.vx = 0;
        if (e.t >= 1) {
          e.move = undefined; e.st = 'rec'; e.t = 0; e.cd = 2; sfx.clank(); fx.line(X(e.x + e.face * .8), Y(e.y + 1.6), X(e.x + e.face * 9), Y(e.y + 1.4), 4, .3, 0, 'blood');
          if ((pl.x - e.x) * e.face > 0 && Math.abs(pl.x - e.x) < 9.5 && Math.abs(pl.y - e.y) < 2 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') { pl.x = e.x + e.face * 1.8; pl.y = e.y; hurtPlayer(6, e.face); hud.banner('쇠사슬에 끌려왔다'); }
        }
      } else if (e.st === 'wind') { e.t += edt; e.vx *= Math.exp(-10 * edt); if (e.t >= T.wind) { e.st = 'atk'; e.t = 0; e.hitDone = false; e.vx = e.face * T.lunge; fx.slash(e.type === 'dokkaebi' ? 'slam' : 'thrust', X(e.x), Y(e.y), e.face, 'blood', e.type === 'dokkaebi' ? 1.2 : .8, { life: .22 }); } }
      else if (e.st === 'atk') {
        e.t += edt; e.vx *= Math.exp(-7 * edt);
        if (!e.hitDone && e.t < T.atk) {
          const x0 = e.face > 0 ? e.x : e.x - T.range, x1 = e.face > 0 ? e.x + T.range : e.x;
          if (pl.x + .45 > x0 && pl.x - .45 < x1 && pl.y - e.y < 2.4 && pl.y - e.y > -1 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && pl.st !== 'leap') { e.hitDone = true; hurtPlayer(T.dmg, e.face); }
        }
        if (e.t >= T.atk) { e.st = 'rec'; e.t = 0; }
      } else if (e.st === 'rec') { e.t += edt; e.vx *= Math.exp(-8 * edt); if (e.t >= T.rec) { e.st = 'idle'; e.cd = rnd(.9, 2.2); } }
      else if (e.st === 'hurt') { e.stun -= edt; e.vx *= Math.exp(-5 * edt); if (e.stun <= 0) { e.st = e.killed ? 'air' : 'idle'; e.cd = rnd(.4, 1); } }
      else if (e.st === 'down') { e.t += edt; e.vx *= Math.exp(-6 * edt); if (e.killed) { e.dead = true; inkDeath(e); } else if (e.t > .9) { e.st = 'idle'; e.cd = rnd(.5, 1.2); } }
      }
      if (G.stop <= 0 || e.shk <= 0) {
        if (e.st === 'air') { e.vy -= (G.ult && !G.ult.release ? 6 : e.vz > 0 ? 3 : 30) * edt; e.rot += (-e.face) * edt * (Math.abs(e.vx) * .8 + 2); e.z += e.vz * edt; }
        if (e.vz > 0 && e.z > cam.d * .5) { lensHit(e); continue; }
        if (!T.fly && e.st !== 'air' && e.st !== 'hurt' && e.st !== 'down' && Math.abs(e.y - floorAt(e.x, e.y)) < .05 && floorAt(e.x + Math.sign(e.vx) * .9, e.y) < e.y - 1.5) e.vx = 0;   // don't walk off ledges
        const ey0 = e.y, ex0 = e.x; e.x += e.vx * edt; e.y += e.vy * edt; if (Math.abs(e.z) < .5) wallPush(e, ex0, T.w * .6); const efl = Math.abs(e.z) < .5 && e.vy <= 0 ? floorAt(e.x, ey0) : 0; if (e.st !== 'air' && e.y > efl) e.vy -= 30 * edt;
        if (e.x < LO - 1) { e.x = LO - 1; e.vx = Math.abs(e.vx) * .4; } if (e.x > HI + 1) { e.x = HI + 1; e.vx = -Math.abs(e.vx) * .4; }
        if (e.y < -3 && !e.dead) { e.hp = 0; e.killed = true; e.dead = true; e.fade = 0; fx.soul(X(e.x), Y(0), 14, 1.4, 'spirit'); sfx.hit(false); inkDeath(e); continue; }
        if (e.y <= efl) {
          e.y = efl;
          if (e.st === 'air') {
            if (e.vy < -9 && !e.bounced) { e.vy = -e.vy * .38; e.bounced = true; fx.dust(X(e.x), 8, 1); addShake(.12); }
            else { e.vy = 0; e.vz = 0; e.st = 'down'; e.t = 0; e.rot = 0; fx.dust(X(e.x), 6, 1); }
          } else e.vy = 0;
        }
      }
      e.foe.update(e.st, 0, edt, e.vx / BU * e.face);
    }
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead && enemies[i].fade <= 0) { foeCv.delete(enemies[i].id); enemies.splice(i, 1); }
  }
  /** A body flung at the camera smacks into the lens and leaves an ink blot on the screen. */
  function lensHit(e: Enemy) {
    const q = proj(e.x, e.y + 1.2, e.z), r = Math.min(W, H) * DPR * rnd(.13, .19);
    // [x, y, radius, drip length] in units of r: a ragged core, splatter flung outward, a few drips
    const blobs: number[][] = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, d = rnd(.32, .62); blobs.push([Math.cos(a) * d, Math.sin(a) * d * .85, rnd(.16, .3), 0]); }
    for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), d = rnd(.8, 1.9); blobs.push([Math.cos(a) * d, Math.sin(a) * d, rnd(.025, .09) * (2.2 - d), 0]); }
    for (let i = 0; i < 5; i++) blobs.push([rnd(-.5, .5), rnd(.2, .5), rnd(.05, .09), rnd(.7, 1.8)]);
    G.splats.push({ x: clamp(q[0], r, W * DPR - r), y: clamp(q[1], r, H * DPR - r), t: 0, r, blobs });
    e.dead = true; e.killed = true; e.fade = 0; e.vz = 0; sfx.hit(true); sfx.boom(); addShake(.9); hitstop(.08); hud.flash = Math.max(hud.flash, .08);
    inkDeath(e);
  }
  function inkDeath(e: Enemy) {
    if (G.stage && !e.fake) { const n = e.T.elite ? 6 : e.T.armor ? 2 : 1; for (let i = 0; i < n; i++) G.pickups.push({ x: e.x, y: Math.max(.3, e.y + .5), vx: rnd(-2, 2), vy: rnd(4, 7), kind: 'soul', t: 0 }); }
    fx.smoke(X(e.x), Y(e.y + .6), 12, 1.4, .3); fx.soul(X(e.x), Y(e.y + 1), 20, 1.5, 'spirit'); fx.ring(X(e.x), Y(e.y + 1), 6, 60, .4, 'spirit'); G.kills++;
    G.score += e.T.armor ? 400 : 100;
    checkClear();
  }
  let clearing = false;
  function checkClear() {
    if (!G.started || G.over || clearing) return;
    const O = G.obj;
    if (O) {
      if (O.done || !objDone()) return;
      O.done = true; if (O.kind !== 'kill') dissolveRest();
      G.killcam = 1.5; G.killSide = Math.random() < .5 ? 1 : -1;
      if (O.bonus && bonusMet()) {
        G.gauge = Math.min(100, G.gauge + 30); G.score += 1500; for (const id of ORDER) if (!team[id].ko) team[id].hp = Math.min(team[id].max, team[id].hp + team[id].max * .15);
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * .15); syncTeam();
        setTimeout(() => { hud.banner('도전 성공 · 체력과 잔영 회복'); sfx.perfect(); }, 900);
      }
      hud.objective(...objText());
      slowmo(.2, .7); addShake(.3); leaveZone(); return;
    }
    if (G.zone?.boss && !G.zone.done && !G.boss && !alive().some(e => e.T.boss)) { G.zone.done = true; stageClear(); }
    return;
  }

  // ------------------------------------------------------------ 활귀, 폭귀
  function archerAI(e: Enemy, edt: number) {
    const T = e.T, dx = pl.x - e.x, ad = Math.abs(dx); e.face = dx > 0 ? 1 : -1;
    if (e.st === 'idle' || e.st === 'walk') {
      e.cd -= edt; const want = ad < 6 ? -1 : ad > 10.5 ? 1 : 0;
      e.vx = lerp(e.vx, Math.sign(dx) * want * T.spd, 1 - Math.exp(-6 * edt)); e.st = want ? 'walk' : 'idle';
      if (G.started && !G.ult && e.cd <= 0 && ad < 14 && pl.hp > 0) { e.st = 'wind'; e.t = 0; }
    } else if (e.st === 'wind') {
      e.t += edt; e.vx *= Math.exp(-10 * edt);
      if (e.t >= T.wind) {
        const sx = e.x + e.face * .7, sy = e.y + 1.45, tx = pl.x, ty = pl.y + 1.2, d = Math.hypot(tx - sx, ty - sy) || 1;
        G.arrows.push({ x: sx, y: sy, vx: (tx - sx) / d * 20, vy: (ty - sy) / d * 20 + d * .14, life: 1.6 }); sfx.arrow(); e.st = 'atk'; e.t = 0;
      }
    } else if (e.st === 'atk') { e.t += edt; if (e.t >= T.atk) { e.st = 'rec'; e.t = 0; } }
    else if (e.st === 'rec') { e.t += edt; if (e.t >= T.rec) { e.st = 'idle'; e.cd = rnd(1.4, 2.6); } }
  }
  function bomberAI(e: Enemy, edt: number) {
    const T = e.T, dx = pl.x - e.x, ad = Math.abs(dx); e.face = dx > 0 ? 1 : -1;
    if (e.st === 'idle' || e.st === 'walk') {
      e.vx = lerp(e.vx, G.started && !G.ult ? Math.sign(dx) * T.spd : 0, 1 - Math.exp(-5 * edt)); e.st = 'walk';
      if (G.started && ad < T.range && pl.hp > 0) { e.st = 'wind'; e.t = 0; sfx.sizzle(); }
    } else if (e.st === 'wind') {
      e.t += edt; e.vx *= Math.exp(-4 * edt); if (Math.random() < .5) fx.soul(X(e.x), Y(e.y + 1.5), 1, .6, 'fire');
      if (e.t >= T.wind) bomberBurst(e, true);
    }
  }
  /** 폭귀 bursts: armed (fuse ran out) it hurts the hero; either way it tears into every enemy nearby. */
  function bomberBurst(e: Enemy, armed: boolean) {
    e.dead = true; e.killed = true; e.hp = 0; e.fade = 0;
    fx.flash(X(e.x), Y(e.y + .8), 30, 'fire'); fx.ring(X(e.x), Y(e.y + .6), 6, 100, .35, 'fire'); fx.soul(X(e.x), Y(e.y + .8), 14, 1.4, 'fire'); fx.quake(X(e.x), 'fire', .8); fx.smoke(X(e.x), Y(e.y + .8), 10, 1.6, .3);
    sfx.explode(); addShake(.5); hitstop(.05);
    if (armed && Math.abs(pl.x - e.x) < 2.4 && Math.abs(pl.y - e.y) < 2.2 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(e.T.dmg, Math.sign(pl.x - e.x) || 1);
    for (const o of alive()) if (o !== e && Math.abs(o.x - e.x) < 2.8 && o.y < 3) hitEnemy(o, { dmg: 30, kb: [6, 9], stop: .05, heavy: true, launch: true, dir: Math.sign(o.x - e.x) || 1, pal: 'fire', src: 'bomb' });
    G.kills++; G.score += 80; checkClear();
  }

  // ------------------------------------------------------------ bosses
  const WIND: Record<string, number> = { charge: .95, slam: .85, inhale: .35, bite: .45, pounce: .65, swipe: .4, voices: .5, mist: .3, fist: .95, loom: .4, shades: .6, spout: .7, tail: .85, dive: .35, blink: .3, fox: .55, lanes: .35, tails: .85 };
  function pickMove(e: Enemy) {
    const ad = Math.abs(pl.x - e.x), r = Math.random(); let m: string;
    if (e.fake) m = 'pounce';
    else if (e.type === 'cheolsik') m = ad < 3.8 ? 'bite' : r < .4 ? 'charge' : r < .72 ? 'slam' : 'inhale';
    else if (e.type === 'eoduk') m = ad < 4.2 && r < .6 ? 'swipe' : r < .45 ? 'fist' : r < .68 ? 'loom' : alive().filter(o => o.T.fly).length < 3 && r < .84 ? 'shades' : 'fist';
    else if (e.type === 'imugi') m = ad < 4 && r < .55 ? 'bite' : r < .38 ? 'spout' : r < .66 ? 'tail' : 'dive';
    else if (e.type === 'kumiho') m = ad < 3.2 && r < .5 ? 'swipe' : r < .28 ? 'blink' : r < .52 ? 'fox' : r < .76 ? 'lanes' : 'tails';
    else m = ad < 3.4 ? 'swipe' : r < .45 ? 'pounce' : r < .7 && !enemies.some(o => o.fake && !o.dead) ? 'voices' : 'mist';
    e.move = m; e.st = 'wind'; e.t = 0; e.wd = WIND[m] / (e.phase === 2 ? 1.25 : 1); e.face = pl.x > e.x ? 1 : -1;
    if (m === 'inhale') hud.banner('철식이 숨을 들이켠다');
    if (m === 'fist') e.tx = clamp(pl.x + pl.vx * .3, LO + 1, HI - 1);
    if (m === 'loom') hud.banner('어둑시니가 커진다 · 계속 베어라');
    if (m === 'tails') hud.banner('아홉 꼬리 · 피하라');
    e.hitDone2 = false; e.acc = 0;
  }
  function startMove(e: Enemy) {
    const m = e.move!, f = e.face; e.st = 'atk'; e.t = 0; e.hitDone = false;
    if (m === 'charge') { e.vx = f * 16; e.tx = pl.x + f * 6; sfx.roar(); }
    else if (m === 'pounce') { const tx = clamp(pl.x, LO, HI); e.vx = (tx - e.x) / .62; e.vy = 9.3; sfx.pounce(); }
    else if (m === 'slam') {
      const qx = e.x + f * 2.6; fx.quake(X(qx), 'fire', 1.6); fx.dust(X(qx), 18, 2); sfx.boom(); sfx.sizzle(); addShake(.7);
      if (Math.abs(pl.x - qx) < 3.6 && pl.y < 1.5 && pl.iframe <= 0) hurtPlayer(18, Math.sign(pl.x - qx) || f);
      const n = e.phase === 2 ? 5 : 3; for (let i = 0; i < n; i++) G.hazards.push({ x: clamp(qx + (i - (n - 1) / 2) * 3.1, LO, HI), r: 1.35, t: 0, life: 4.5, tick: 0 });
    }
    else if (m === 'bite' || m === 'swipe') {
      fx.slash('cut1', X(e.x + f * .8), Y(e.y + .3), f, 'blood', 1.3, { life: .25 });
      if (Math.abs(pl.x - e.x) < 3.9 && pl.y < 2.2 && pl.iframe <= 0) hurtPlayer(12, f);
    }
    else if (m === 'voices') {
      const n = e.phase === 2 ? 3 : 2; e.vx = -f * 4;
      for (let i = 0; i < n; i++) { const c = spawnEnemy('clone', pl.x + (i % 2 ? 1 : -1) * rnd(4.5, 7), CLONE); c.fake = true; c.cd = .7 + i * .55; c.face = pl.x > c.x ? 1 : -1; G.says.push({ e: c, text: VOICES[Math.floor(Math.random() * VOICES.length)] }); }
      sfx.pounce(); hud.banner('목소리가 들리는 쪽이 가짜다');
    }
    else if (m === 'mist') { fx.smoke(X(e.x), Y(e.y + 1), 20, 2.4, .2); }
    else if (m === 'fist') bossFist(e, e.tx!);
    else if (m === 'shades') { for (let i = 0; i < 2; i++) { const w = spawnEnemy('wraith', e.x + (i ? 2 : -2)); w.spawnT = .5; } fx.smoke(X(e.x), Y(2), 16, 2, .3); sfx.pounce(); }
    else if (m === 'spout') {
      const n = e.phase === 2 ? 5 : 3, sx = e.x + f * 1.6, sy = 4.4; sfx.fox();
      for (let i = 0; i < n; i++) { const tx = clamp(pl.x + (i - (n - 1) / 2) * 2.3, LO, HI), T0 = .95; G.eproj.push({ x: sx, y: sy, vx: (tx - sx) / T0, vy: (0 - sy + .5 * 20 * T0 * T0) / T0, t: 0, life: 3, kind: 'water', grav: 20, homing: 0, dmg: 10 }); }
    }
    else if (m === 'tail') { G.gwaves.push({ x: e.x, dir: f, spd: 15, life: 3, h: 1.4, kind: 'water', hit: false }); sfx.pounce(); addShake(.3); }
    else if (m === 'dive') { sfx.wipe(); fx.smoke(X(e.x), Y(.5), 14, 2, .25); }
    else if (m === 'blink') { const ox = e.x; e.x = clamp(pl.x - pl.face * 1.7, LO, HI); e.face = pl.x > e.x ? 1 : -1; fx.line(X(ox), Y(1.4), X(e.x), Y(1.4), 8, .3, 0, 'fox'); fx.smoke(X(e.x), Y(1.2), 8, 1, .2); sfx.blink(); }
    else if (m === 'fox') { const n = e.phase === 2 ? 8 : 5; sfx.fox(); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * .45; G.eproj.push({ x: e.x, y: 2.6, vx: Math.cos(a) * 7 - f * 2, vy: Math.sin(a) * -7, t: -i * .08, life: 3.2, kind: 'fox', grav: 0, homing: 1.3, dmg: 9 }); } }
    else if (m === 'lanes') { const low = Math.random() < .5; const L = [[0, 1.5], [1.6, 3.8]]; for (let i = 0; i < (e.phase === 2 ? 3 : 2); i++) { const [y0, y1] = L[(i + (low ? 0 : 1)) % 2]; G.lanes.push({ y0, y1, t: 0, warn: .75 + i * .55, dir: i % 2 ? -1 : 1, hit: false }); } sfx.charge(); }
    else if (m === 'tails') { fx.ring(X(e.x), Y(1.4), 10, 200, .5, 'fox'); sfx.roar(); addShake(.5); if (Math.abs(pl.x - e.x) < 5.6 && pl.y < 2.3 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(16, Math.sign(pl.x - e.x) || 1); for (const s2 of [-1, 1]) fx.slash('slam', X(e.x), Y(0), s2, 'fox', 2.4, { life: .4 }); }
  }
  function updateBoss(e: Enemy, edt: number) {
    const B = e.boss!, T = e.T, dx = pl.x - e.x, ad = Math.abs(dx), fast = e.phase === 2 ? 1.3 : 1;
    let act = 'idle';
    if (e.spawnT > 0 || (G.ult && !G.ult.release) || !G.started) { B.update(e.st === 'stun' ? 'hurt' : 'idle', edt * (G.ult ? .1 : 1), 0); return; }
    if (e.st === 'idle' || e.st === 'walk') {
      e.face = dx > 0 ? 1 : -1; e.cd -= edt * fast;
      const want = e.fake ? 99 : e.type === 'cheolsik' ? 5 : e.type === 'kumiho' ? 4 : e.type === 'eoduk' ? 6 : 7;
      if (e.fake) e.vx *= Math.exp(-6 * edt);
      else if (ad > want + 1) { e.vx = lerp(e.vx, Math.sign(dx) * T.spd * fast, 1 - Math.exp(-4 * edt)); act = 'walk'; }
      else if (ad < want - 2.5 && e.type !== 'cheolsik') { e.vx = lerp(e.vx, -Math.sign(dx) * T.spd * .7, 1 - Math.exp(-4 * edt)); act = 'walk'; }
      else e.vx *= Math.exp(-6 * edt);
      e.st = act === 'walk' ? 'walk' : 'idle';
      if (e.cd <= 0 && pl.hp > 0) pickMove(e);
      B.alpha = lerp(B.alpha, e.fake ? .55 : 1, .1);
    } else if (e.st === 'wind') {
      e.t += edt; e.vx *= Math.exp(-8 * edt); act = 'wind';
      if (e.move === 'slam') act = 'rear'; if (e.move === 'inhale') act = 'inhale';
      if (e.t >= e.wd!) startMove(e);
    } else if (e.st === 'atk') {
      e.t += edt; const m = e.move!;
      if (m === 'charge') {
        act = 'charge'; if (Math.random() < .6) fx.dust(X(e.x - e.face * 1.6), 1, 1.2);
        if (!e.hitDone && Math.abs(pl.x - e.x) < T.w + .5 && pl.y < 2.6 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') { e.hitDone = true; hurtPlayer(16, e.face); }
        if (e.x <= LO + .5 || e.x >= HI - .5) { e.st = 'stun'; e.t = 0; e.stun = 1.7; e.vx = -e.face * 3; addShake(.8); sfx.clank(); sfx.boom(); fx.quake(X(e.x), 'gold', 1.2); hud.banner('벽에 부딪혔다 · 지금!'); return; }
        if ((e.face > 0 ? e.x >= e.tx! : e.x <= e.tx!) || e.t > 1.4) { e.st = 'rec'; e.t = 0; }
      } else if (m === 'slam') { act = e.t < .2 ? 'slam' : 'idle'; if (e.t > .55) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'inhale') {
        act = 'inhale';
        if (pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && ad < 12) { pl.x -= Math.sign(pl.x - e.x) * 3.4 * edt; if (Math.random() < .5) fx.streaks(X(pl.x), Y(pl.y), 1, .6, 'fire'); }
        if (e.t > 1.4) {
          if (ad < 3.6 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') { pl.sealT = 4.5; hurtPlayer(6, e.face); sfx.seal(); hud.banner('무기를 삼켰다 · 봉인'); }
          e.st = 'rec'; e.t = 0;
        }
      } else if (m === 'pounce') {
        act = 'pounce'; e.vy -= 30 * edt; e.y += e.vy * edt;
        if (e.y <= 0 && e.t > .15) {
          e.y = 0; e.vy = 0; e.vx = 0; fx.dust(X(e.x), 14, 1.8); fx.quake(X(e.x), 'blood', .8); addShake(.45); sfx.hit(true);
          if (Math.abs(pl.x - e.x) < 2.5 && pl.y < 1.8 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(e.fake ? 9 : 16, e.face);
          if (e.fake) { e.dead = true; e.killed = true; e.fade = .5; fx.smoke(X(e.x), Y(e.y + 1), 14, 1.5, .3); G.says = G.says.filter(q => q.e !== e); return; }
          e.st = 'rec'; e.t = 0;
        }
      } else if (m === 'bite' || m === 'swipe') { act = 'wind'; if (e.t > .28) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'fist') { act = e.t < .25 ? 'slam' : 'idle'; if (e.phase === 2 && !e.hitDone2 && e.t > .5) { e.hitDone2 = true; bossFist(e, clamp(pl.x, LO + 1, HI - 1)); } if (e.t > (e.phase === 2 ? 1 : .6)) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'loom') {
        act = 'inhale'; B.grow = Math.min(1, B.grow + edt * .4); e.vx = 0;
        if (Math.random() < .3) fx.smoke(X(e.x + rnd(-2, 2)), Y(rnd(1, 5)), 1, 1.4, .3);
        if ((e.acc || 0) > 110) { e.st = 'stun'; e.t = 0; e.stun = 1.6; hud.banner('어둑시니가 움츠러든다'); sfx.gong(); }
        else if (e.t > 2.8) { for (const d2 of [-1, 1]) G.gwaves.push({ x: e.x, dir: d2, spd: 12, life: 3, h: 1.3, kind: 'dark', hit: false }); addShake(.8); sfx.boom(); hud.banner('어둠이 덮친다 · 뛰어넘어라'); e.st = 'rec'; e.t = 0; }
      }
      else if (m === 'shades' || m === 'spout' || m === 'tail' || m === 'fox' || m === 'lanes' || m === 'tails') { act = m === 'tails' ? 'howl' : 'idle'; if (e.t > .7) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'dive') {
        act = 'idle'; B.sink = Math.min(1, B.sink + edt * 2.4); e.vx = 0;
        if (e.t > 1.3) { e.x = clamp(pl.x + (pl.x > (LO + HI) / 2 ? -6 : 6), LO + 2, HI - 2); e.face = pl.x > e.x ? 1 : -1; e.move = 'bite'; e.st = 'wind'; e.t = 0; e.wd = .5; fx.smoke(X(e.x), Y(.4), 18, 2.2, .3); sfx.pounce(); }
      }
      else if (m === 'blink') { act = 'wind'; if (!e.hitDone && e.t > .2) { e.hitDone = true; fx.slash('cut1', X(e.x), Y(e.y), e.face, 'fox', 1.5, { life: .3 }); if (Math.abs(pl.x - e.x) < 2.8 && Math.abs(pl.y - e.y) < 2 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(14, e.face); } if (e.t > .45) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'voices') { B.alpha = lerp(B.alpha, .3, .1); e.vx *= Math.exp(-3 * edt); if (e.t > 3.2) { e.st = 'rec'; e.t = 0; } }
      else if (m === 'mist') {
        B.alpha = lerp(B.alpha, .08, .15); e.vx = 0;
        if (e.t > 1.5) { e.x = clamp(pl.x - pl.face * 4.5, LO, HI); e.face = pl.x > e.x ? 1 : -1; e.move = 'pounce'; e.st = 'wind'; e.t = 0; e.wd = .5; B.alpha = 1; fx.smoke(X(e.x), Y(1), 16, 2, .25); sfx.pounce(); }
      }
    } else if (e.st === 'rec') { e.t += edt; e.vx *= Math.exp(-5 * edt); B.alpha = lerp(B.alpha, e.fake ? .55 : 1, .1); if (e.t >= .85 / fast) { e.st = 'idle'; e.cd = rnd(.7, 1.5) / fast; } }
    else if (e.st === 'stun') { act = 'hurt'; e.t += edt; e.vx *= Math.exp(-5 * edt); if (e.t >= e.stun) { e.st = 'idle'; e.cd = .5; } }
    if (G.stop <= 0 || e.shk <= 0) { e.x = clamp(e.x + e.vx * edt, LO, HI); if (e.move !== 'pounce' || e.st !== 'atk') e.y = Math.max(0, e.y - 9 * edt); }
    if (e.move !== 'dive' || e.st !== 'atk') B.sink = Math.max(0, B.sink - edt * 2.4);
    if (e.move !== 'loom' || e.st !== 'atk') B.grow = Math.max(0, B.grow - edt * .8);
    if (e.flash > 0 && act === 'idle') act = 'hurt';
    B.update(act, edt, e.vx / BU * e.face);
  }
  /** 어둑시니's fist falls out of the dark where its shadow was. */
  function bossFist(e: Enemy, tx: number) {
    fx.quake(X(tx), 'blood', 1.4); fx.dust(X(tx), 18, 2); fx.smoke(X(tx), Y(1), 10, 1.6, .3); sfx.boom(); addShake(.7);
    if (Math.abs(pl.x - tx) < 2.1 && pl.y < 2.4 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') hurtPlayer(17, Math.sign(pl.x - tx) || 1);
  }
  function updBossShots(dt: number) {
    const can = () => pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && pl.hp > 0;
    for (let i = G.eproj.length - 1; i >= 0; i--) {
      const q = G.eproj[i]; q.t += dt; if (q.t < 0) continue;
      if (q.homing > 0 && q.t < q.homing) { const dx = pl.x - q.x, dy = pl.y + 1.2 - q.y, d = Math.hypot(dx, dy) || 1, sp = 9 + q.t * 3; q.vx = lerp(q.vx, dx / d * sp, 1 - Math.exp(-3 * dt)); q.vy = lerp(q.vy, dy / d * sp, 1 - Math.exp(-3 * dt)); }
      q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      if (Math.random() < .5) fx.soul(X(q.x), Y(q.y), 1, .6, q.kind === 'fox' ? 'fox' : 'spirit');
      if (Math.abs(q.x - pl.x) < .7 && q.y > pl.y && q.y < pl.y + 2.4 && can()) { hurtPlayer(q.dmg, Math.sign(q.vx) || 1); q.life = 0; }
      if (q.life <= 0 || q.y < 0) { fx.ring(X(q.x), Y(Math.max(.1, q.y)), 4, 40, .25, q.kind === 'fox' ? 'fox' : 'spirit', .4); if (q.kind === 'water') fx.dust(X(q.x), 5, .7); G.eproj.splice(i, 1); }
    }
    for (let i = G.gwaves.length - 1; i >= 0; i--) {
      const w = G.gwaves[i], px = w.x; w.x += w.dir * w.spd * dt; w.life -= dt;
      if (!w.hit && (pl.x - px) * (pl.x - w.x) <= 0 && pl.y < w.h && can()) { w.hit = true; hurtPlayer(w.kind === 'dark' ? 14 : 12, w.dir); }
      if (Math.random() < .7) fx.dust(X(w.x), 2, .8);
      if (w.life <= 0 || w.x < LO - 2 || w.x > HI + 2) G.gwaves.splice(i, 1);
    }
    for (let i = G.lanes.length - 1; i >= 0; i--) {
      const L = G.lanes[i]; L.t += dt;
      if (!L.hit && L.t >= L.warn) { L.hit = true; sfx.blink(); addShake(.3); fx.line(X(L.dir > 0 ? LO : HI), Y((L.y0 + L.y1) / 2 + .3), X(L.dir > 0 ? HI : LO), Y((L.y0 + L.y1) / 2 + .3), 14, .35, 0, 'fox'); if (pl.y >= L.y0 - .3 && pl.y < L.y1 - .4 && can()) hurtPlayer(13, L.dir); }
      if (L.t > L.warn + .4) G.lanes.splice(i, 1);
    }
  }
  function bossDamage(e: Enemy, dmg: number, o: HitOpt) {
    if (e.move === 'mist' && e.st === 'atk') return 0;
    if (e.move === 'dive' && e.st === 'atk' && e.boss!.sink > .5) return 0;
    if (e.move === 'loom' && e.st === 'atk') e.acc = (e.acc || 0) + dmg;
    if ((e.type === 'eoduk' || e.type === 'imugi' || e.type === 'kumiho') && e.phase === 1 && e.hp - dmg < e.T.hp * .5) {
      e.phase = 2; sfx.roar(); addShake(.6); hud.banner(e.type === 'eoduk' ? '어둠이 짙어진다' : e.type === 'imugi' ? '이무기가 승천하려 한다' : '구미호 본색');
      if (e.type === 'kumiho') { fx.ring(X(e.x), Y(1.4), 10, 260, .6, 'fox'); fx.flash(X(e.x), Y(1.4), 40, 'fox'); }
    }
    if (e.st === 'stun') dmg *= 1.4;
    if (e.type === 'cheolsik' && e.shell! > 0) {
      const heavy = o.heavy || o.launch;
      if (!heavy) { e.shell! -= dmg * .5; fx.flash(X(e.x + (pl.x - e.x) * .3), Y(e.y + 1.8), 10, 'gold'); sfx.clank(); dmg *= .12; }
      else { e.shell! -= dmg * 2.2; dmg *= .45; }
      if (e.shell! <= 0) {
        e.shell = 0; e.phase = 2; e.boss!.broken = true; e.st = 'stun'; e.t = 0; e.stun = 2.4; e.vx = 0;
        fx.quake(X(e.x), 'fire', 2.5); fx.flash(X(e.x), Y(2), 50, 'fire'); fx.soul(X(e.x), Y(2), 30, 2, 'fire'); sfx.boom(); sfx.clank(); slowmo(.3, .45); addShake(1);
        hud.banner('쇠껍질이 깨졌다');
      }
    }
    if (e.type === 'baekmyeon' && e.phase === 1 && e.hp - dmg < e.T.hp * .5) { e.phase = 2; hud.banner('백면이 울부짖는다'); sfx.roar(); e.boss!.update('howl', .3, 0); }
    return dmg;
  }
  function bossDown(e: Enemy) {
    e.killed = true; e.dead = true; e.fade = 1.6; G.boss = null; hud.boss(null, 0, 0); G.killcam = 2.2; G.killSide = -1; G.kills++; G.score += 3000;
    for (const c of enemies) if (c.fake && !c.dead) { c.dead = true; c.fade = .4; }
    G.says.length = 0; G.hazards.length = 0; G.arrows.length = 0;
    slowmo(.15, 1.4); sfx.gong(); sfx.boom(); addShake(1.2); hitstop(.25); hud.flash = .25;
    fx.quake(X(e.x), 'fire', 3); fx.soul(X(e.x), Y(2), 40, 2.4, 'spirit'); fx.ring(X(e.x), Y(1.5), 10, 300, .7, 'gold');
    hud.banner((e.type === 'kumiho' ? '구미호' : e.T.name.split(' · ')[1]) + ' 격파');
    G.eproj.length = 0; G.gwaves.length = 0; G.lanes.length = 0;
    setTimeout(checkClear, 1600);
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
    if (st === 'charge') return [D.atk.g4.w, 30];
    if (st === 'slam') return [Pz.slam, 30];
    if (st === 'hurt') return [pl.hurtV ? Pz.hurt2 || Pz.hurt : Pz.hurt, 40];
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

  /** Which still to show for the current action, plus a little anticipation, lunge and squash in code. */
  const SFRAME: Record<string, string> = { g1: 'atk1', a1: 'atk1', g2: 'atk2', a2: 'atk2', up: 'atk2', g3: 'atk3', g4: 'atk4', a4: 'atk4', a3: 'atk1' };
  function spritePose(h: SpriteHero) {
    let f = 'idle', lean = 0, push = 0; const st = pl.st;
    if (st === 'atk' && pl.atk) {
      const A = ATK[pl.atk], last = A.hit[A.hit.length - 1]; f = SFRAME[A.pose] || 'atk1';
      if (pl.t < A.hit[0] * .75) { lean = -.12; push = -6; }              // wind-up: rear back
      else if (pl.t < last + .07) { lean = .05; push = 5; }                 // strike: snap forward
    }
    else if (st === 'blink') f = 'dash';
    else if (st === 'charge') { f = 'special'; push = Math.sin(G.t * 60) * pl.chLv * .8; lean = -.05; }
    else if (st === 'slam') { f = 'atk4'; lean = .15; }
    else if (st === 'hurt') { f = 'hurt'; lean = -.22; push = -4; }
    else if (st === 'leap') f = pl.vy > 0 ? 'jump' : 'atk4';
    else if (st === 'chain') f = G.chain && G.chain.phase === 0 ? (G.chain.i % 2 ? 'atk2' : 'atk1') : 'special';
    else if (st === 'ult') { const U = G.ult; f = !U || U.phase === 0 ? 'special' : U.id === 'tiger' ? (U.phase === 1 ? ['atk4', 'atk1', 'atk2', 'atk4'][U.n % 4] : U.phase === 2 ? 'jump' : 'atk4') : U.phase === 1 ? (U.n % 2 ? 'atk2' : 'atk1') : U.phase === 2 ? 'special' : 'atk4'; }
    else if (G.over && pl.hp <= 0) f = 'hurt';
    else if (!pl.ground) f = pl.vy > 1 ? 'jump' : 'fall';
    else if (Math.abs(pl.vx) > 1) f = Math.floor(pl.runP / 1.6) % 2 ? 'run2' : 'run1';
    h.frame = f; h.lean = lean; h.push = push;
  }

  // ------------------------------------------------------------ camera + rendering
  const DEF_D = 16.2;   // resting camera distance: about ten metres of the z = 0 plane fill the screen height
  const cam = { x: -3.4, y: 2.6, d: DEF_D, yaw: 0 };
  function updateCamera(rdt: number) {
    let tx = pl.x + pl.face * 1.4 + pl.vx * .12, ty = 2.6 + pl.y * .45, td = G.combo > 8 ? DEF_D - 1.4 : DEF_D, yawT = 0;
    if (G.stage && G.started) { const half = cam.d * Math.tan(THREE.MathUtils.degToRad(17)) * (W / H) * .92; tx = LO + half > HI - half ? (LO + HI) / 2 : clamp(tx, LO + half, HI - half); }
    if (G.started) yawT = clamp(pl.vx * .007, -.07, .07) + G.yawKick;
    G.yawKick *= Math.exp(-3 * rdt);
    if (G.swoop > 0) { const b = Math.sin(Math.PI * (1 - G.swoop)); td += 9 * b; yawT += .42 * b; ty += 2.2 * b; G.swoop = Math.max(0, G.swoop - rdt / 1.9); }
    if (G.killcam > 0) { const b = Math.min(1, G.killcam * 2); yawT = G.killSide * .55 * b; td = DEF_D - 4 * b; ty += .3 * b; G.killcam = Math.max(0, G.killcam - rdt); }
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
  /** device px per ink unit on the action canvas */
  const kz = () => KZ;
  function worldTf() { g.setTransform(TF[0], TF[1], TF[2], TF[3], TF[4], TF[5]); }
  const P3 = new THREE.Vector3();
  const proj = (x: number, y: number, z: number) => { P3.set(x, y, z).project(camera); return [(P3.x * .5 + .5) * W * DPR, (-P3.y * .5 + .5) * H * DPR, P3.z] as const; };
  /** Map the z = 0 plane (turned a little toward a swinging camera) onto the screen as one affine transform. */
  function tfAt(z: number, T: number[]) {
    const r = cam.yaw * .6, ox = cam.x + Math.sin(r) * z, oz = Math.cos(r) * z;
    const o = proj(ox, 0, oz), px = proj(ox + Math.cos(r), 0, oz - Math.sin(r)), py = proj(ox, 1, oz);
    const ex = [px[0] - o[0], px[1] - o[1]], ey = [py[0] - o[0], py[1] - o[1]];
    T[0] = BU * ex[0]; T[1] = BU * ex[1]; T[2] = -BU * ey[0]; T[3] = -BU * ey[1]; T[4] = o[0] - cam.x * ex[0]; T[5] = o[1] - cam.x * ex[1];
  }
  function planeTf() { camera.updateMatrixWorld(); tfAt(0, TF); KZ = Math.hypot(TF[0], TF[1]); }
  const TZ = [1, 0, 0, 1, 0, 0];
  /** Drifting embers / bamboo leaves at many depths, so the space between the paper layers reads as air. */
  const motes = Array.from({ length: 56 }, () => ({ x: rnd(-26, 26), y: rnd(0, 9), z: rnd(-14, 7), vx: rnd(-.4, .4), vy: rnd(-.5, .3), ph: rnd(0, TAU), s: rnd(.6, 1.4), k: Math.random() }));
  function drawMotes(front: boolean, dt: number) {
    const bamboo = CHAPTERS[G.chapter]?.theme === 'bamboo' && G.started; g.setTransform(1, 0, 0, 1, 0, 0);
    if (!front) for (const m of motes) { m.ph += dt * 1.5; m.x += (m.vx + Math.sin(m.ph) * .3 + (bamboo ? .5 : 0)) * dt; m.y += (m.vy + (bamboo ? -.35 : .25)) * dt; if (m.x < -26) m.x += 52; if (m.x > 26) m.x -= 52; if (m.y < 0) m.y += 9; if (m.y > 9) m.y -= 9; }
    for (const m of motes) {
      if ((m.z > 0) !== front) continue;
      const wx = cam.x + m.x;
      const q = proj(wx, m.y, m.z); if (q[2] > 1 || q[0] < -20 || q[0] > act.width + 20) continue;
      const q2 = proj(wx + .06 * m.s, m.y, m.z), sz = Math.max(.6, Math.abs(q2[0] - q[0]));
      const fade = front ? .45 : Math.min(1, .35 + (m.z + 14) / 18);
      if (bamboo) { g.fillStyle = `rgba(78,104,62,${.6 * fade})`; g.beginPath(); g.ellipse(q[0], q[1], sz * 2.4, sz * .7, m.ph, 0, TAU); g.fill(); }
      else if (m.k < .45) { g.fillStyle = `rgba(232,120,52,${(.55 + .45 * Math.sin(m.ph * 3)) * fade})`; g.beginPath(); g.arc(q[0], q[1], sz, 0, TAU); g.fill(); }
      else { g.fillStyle = `rgba(60,54,66,${.4 * fade})`; g.fillRect(q[0] - sz, q[1] - sz * .5, sz * 2, sz); }
    }
  }
  const V3 = new THREE.Vector3();
  const toScreen = (x: number, y: number) => { V3.set(x, y, 0).project(camera); return { x: (V3.x * .5 + .5) * W * DPR, y: (-V3.y * .5 + .5) * H * DPR, ok: V3.z < 1 }; };
  function blitHero(h: Hero, x: number, y: number, rot: number, sq: number, alpha = 1, tint?: string) {
    h.render(tint);
    g.save(); g.translate(X(x), Y(y));
    if (rot) { g.translate(0, Y(PIV)); g.rotate(-rot); g.translate(0, -Y(PIV)); }
    if (sq) g.scale(1 + sq * .1, 1 - sq * .06);
    g.globalAlpha = alpha; g.drawImage(h.cv, -BOX.x, -BOX.top, BOX.x * 2, BOX.top + BOX.bot); g.restore();
  }
  const FOEBOX = { x: 150, top: 215, bot: 40 }, BOSSBOX = { x: 240, top: 250, bot: 40 };
  const foeCv = new Map<number, { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; rc: HTMLCanvasElement; rg: CanvasRenderingContext2D }>();
  function foeLayer(e: Enemy, B: typeof FOEBOX, k: number) {
    let L = foeCv.get(e.id);
    if (!L) { const cv = document.createElement('canvas'), rc = document.createElement('canvas'); L = { cv, g: cv.getContext('2d')!, rc, rg: rc.getContext('2d')! }; foeCv.set(e.id, L); }
    const w = Math.ceil(B.x * 2 * k), h = Math.ceil((B.top + B.bot) * k);
    if (L.cv.width !== w || L.cv.height !== h) { L.cv.width = L.rc.width = w; L.cv.height = L.rc.height = h; }
    return L;
  }
  /** Ink-wash fade toward the feet and a moonlit rim from the upper left, the same finish the heroes get. */
  function inkFinish(L: { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; rc: HTMLCanvasElement; rg: CanvasRenderingContext2D }, k: number, light = false) {
    const g2 = L.g, W2 = L.cv.width, H2 = L.cv.height;
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-atop';
    const gr = g2.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, 'rgba(74,69,82,0)'); gr.addColorStop(.62, 'rgba(74,69,82,0)'); gr.addColorStop(.9, `rgba(74,69,82,${light ? .2 : .45})`);
    g2.fillStyle = gr; g2.fillRect(0, 0, W2, H2);
    const rg = L.rg; rg.setTransform(1, 0, 0, 1, 0, 0); rg.globalCompositeOperation = 'source-over'; rg.clearRect(0, 0, W2, H2);
    rg.drawImage(L.cv, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = light ? '#6b6676' : '#b3b0be'; rg.fillRect(0, 0, W2, H2);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(L.cv, 1.6 * k, 1.3 * k);
    g2.globalAlpha = .55; g2.drawImage(L.rc, 0, 0); g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over';
  }
  /** 귀문: a broken red 홍살문 with an ink vortex tearing open between its posts. */
  function drawGate(e: Enemy) {
    const cx = X(e.x), a = e.dead ? Math.max(0, e.fade / 1.2) : e.spawnT > 0 ? 1 - e.spawnT : 1, t = G.t + e.seed, hpk = Math.max(0, e.hp / e.T.hp);
    const sh = e.shk > 0 ? rnd(-1.5, 1.5) : 0;
    g.save(); g.translate(cx + sh, 0); g.globalAlpha = a;
    const W = X(1.15), Hh = -Y(3.7);
    // vortex
    const vr = W * (.75 + .1 * Math.sin(t * 3)) * (e.dead ? 1 + (1 - a) * 1.5 : 1);
    const gr = g.createRadialGradient(0, -Hh * .45, 2, 0, -Hh * .45, vr * 1.25);
    gr.addColorStop(0, 'rgba(10,8,16,.95)'); gr.addColorStop(.45, 'rgba(36,28,58,.75)'); gr.addColorStop(.8, 'rgba(70,240,214,.12)'); gr.addColorStop(1, 'rgba(27,24,32,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, -Hh * .45, vr * 1.1, Hh * .5, 0, 0, TAU); g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const r0 = vr * (.35 + i * .12), sp = t * (2.2 - i * .2) + i * 1.7;
      g.strokeStyle = i % 2 ? `rgba(27,24,32,${.55 - i * .05})` : `rgba(90,230,210,${.32 - i * .03})`; g.lineWidth = 2.6 - i * .25;
      g.beginPath(); g.ellipse(0, -Hh * .45, r0, r0 * 1.7, 0, sp, sp + 2.2); g.stroke();
    }
    // posts and the arrow-row lintel of a 홍살문, splintered
    const red = e.flash > 0 ? '#e0574a' : '#9b2d2a';
    g.fillStyle = red; g.strokeStyle = '#1b1820'; g.lineWidth = 1.2;
    for (const sd of [-1, 1]) { g.save(); g.translate(sd * W, 0); g.rotate(sd * .04); g.beginPath(); g.rect(-3.2, -Hh, 6.4, Hh); g.fill(); g.stroke(); g.restore(); }
    g.save(); g.translate(0, -Hh * .93); g.rotate(-.06);
    g.beginPath(); g.rect(-W - 8, -3, W * 2 + 16, 6); g.fill(); g.stroke();
    for (let i = -4; i <= 4; i++) { if (i === 1 || i === -2) continue; const x = i * W / 4.6; g.strokeStyle = red; g.lineWidth = 2; g.beginPath(); g.moveTo(x, -3); g.lineTo(x, -16 - (i % 2 ? 4 : 0)); g.stroke(); g.fillStyle = red; g.beginPath(); g.moveTo(x - 2.5, -16 - (i % 2 ? 4 : 0)); g.lineTo(x, -22 - (i % 2 ? 4 : 0)); g.lineTo(x + 2.5, -16 - (i % 2 ? 4 : 0)); g.fill(); }
    // 태극 badge, cracked
    g.translate(0, -24); g.fillStyle = '#f1ead8'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#b3262b'; g.beginPath(); g.arc(0, 0, 7, Math.PI, 0); g.fill(); g.fillStyle = '#283c76'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI); g.fill();
    g.strokeStyle = '#1b1820'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, -7); g.lineTo(1, -1); g.lineTo(-1, 3); g.lineTo(2, 7); g.stroke();
    g.restore();
    // paper talismans that flutter loose as it weakens
    for (let i = 0; i < 4; i++) {
      if (i / 4 > hpk + .1) continue; const sd = i % 2 ? 1 : -1, y = -Hh * (.35 + i * .12), sw = Math.sin(t * 4 + i) * .15;
      g.save(); g.translate(sd * W, y); g.rotate(sw); g.fillStyle = '#efd88a'; g.fillRect(-4, 0, 8, 18); g.strokeStyle = '#b3262b'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, 4); g.lineTo(2, 7); g.lineTo(-2, 10); g.lineTo(2, 13); g.stroke(); g.restore();
    }
    // integrity
    if (!e.dead) { g.globalAlpha = a * .9; g.fillStyle = 'rgba(27,24,32,.25)'; g.fillRect(-W, 8, W * 2, 4); g.fillStyle = '#2f6f86'; g.fillRect(-W, 8, W * 2 * hpk, 4); }
    g.restore();
  }
  /** A villager in white bound to a stake; stand beside them to cut the rope. */
  function drawCaptive(c: Captive) {
    const a = c.freed ? Math.max(0, c.fade) : 1; if (a <= 0) return;
    const cx = X(c.x), t = G.t + c.seed;
    g.save(); g.translate(cx, 0); g.globalAlpha = a; g.lineJoin = 'round'; g.lineCap = 'round';
    if (!c.freed) { g.fillStyle = '#5a4030'; g.fillRect(-14, -78, 5, 78); g.fillStyle = '#efd88a'; g.save(); g.translate(-11.5, -80); g.rotate(Math.sin(t * 3) * .1); g.fillRect(-4, 0, 8, 16); g.strokeStyle = '#b3262b'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, 3); g.lineTo(2, 7); g.lineTo(-2, 11); g.stroke(); g.restore(); }
    const run = c.freed, bob = run ? Math.abs(Math.sin(t * 14)) * 3 : Math.sin(t * 2) * .8;
    g.scale(run ? c.dir : 1, 1);
    g.fillStyle = '#f4efe4'; g.strokeStyle = '#1b1820'; g.lineWidth = 1.5;
    if (run) { g.beginPath(); g.moveTo(-8, -46 - bob); g.quadraticCurveTo(-10, -20, -12, 0); g.lineTo(-2, 0); g.lineTo(2, -18); g.lineTo(8, 0); g.lineTo(14, -2); g.quadraticCurveTo(10, -26, 7, -46 - bob); g.closePath(); g.fill(); g.stroke(); }
    else { g.beginPath(); g.moveTo(-9, -40 + bob); g.quadraticCurveTo(-14, -16, -15, 0); g.lineTo(13, 0); g.quadraticCurveTo(10, -18, 8, -40 + bob); g.closePath(); g.fill(); g.stroke(); }
    const hy = run ? -54 - bob : -47 + bob;
    g.fillStyle = '#e8c9a6'; g.beginPath(); g.arc(0, hy, 7, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#1b1820'; g.beginPath(); g.arc(0, hy - 2, 7.2, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.beginPath(); g.arc(1, hy - 10, 2.6, 0, TAU); g.fill();
    if (!c.freed) { g.strokeStyle = '#7a5532'; g.lineWidth = 2; for (const y of [-30, -20]) { g.beginPath(); g.moveTo(-15, y + bob * .5); g.quadraticCurveTo(0, y + 4, 11, y - 1 + bob * .5); g.stroke(); } }
    g.restore();
    if (!c.freed) {
      const y = Y(2.45);
      if (c.guarded) { g.fillStyle = 'rgba(179,38,43,.85)'; g.font = '700 9px sans-serif'; g.textAlign = 'center'; g.fillText('적을 쫓아내라', cx, y - 6); }
      else if (c.prog <= 0) { const k = .55 + .45 * Math.sin(G.t * 5); g.fillStyle = `rgba(27,24,32,${k})`; g.beginPath(); g.moveTo(cx - 4, y - 6); g.lineTo(cx + 4, y - 6); g.lineTo(cx, y); g.fill(); }
      g.lineWidth = 3; g.strokeStyle = 'rgba(27,24,32,.18)'; g.beginPath(); g.arc(cx, Y(1.1), 24, 0, TAU); g.stroke();
      if (c.prog > 0) { g.strokeStyle = '#c9861c'; g.beginPath(); g.arc(cx, Y(1.1), 24, -Math.PI / 2, -Math.PI / 2 + TAU * c.prog); g.stroke(); }
    }
  }
  function drawFoe(e: Enemy) { if (!e.z) { drawFoe0(e); return; } tfAt(e.z, TZ); g.setTransform(TZ[0], TZ[1], TZ[2], TZ[3], TZ[4], TZ[5]); drawFoe0(e); worldTf(); }
  let kumi: Hero | null = null;
  /** 구미호 설화: Seolhwa herself, larger, with nine fox-fire tails fanned out behind her. */
  function drawKumiho(e: Enemy) {
    const k = kz(), sc = 1.28, f = e.face, t = G.t, P2 = e.phase === 2;
    const h = kumi ||= useSprite('seolhwa') ? new SpriteHero('seolhwa') : new InkHero('seolhwa');
    const a = e.dead ? Math.max(0, e.fade / 1.6) : e.spawnT > 0 ? 1 - e.spawnT : e.move === 'blink' && e.st === 'wind' ? .35 + .3 * Math.sin(t * 40) : 1;
    // aura
    const cx = X(e.x), cy = Y(e.y + 1.4), gr = g.createRadialGradient(cx, cy, 4, cx, cy, X(P2 ? 3.4 : 2.6));
    gr.addColorStop(0, `rgba(138,90,224,${.3 * a})`); gr.addColorStop(1, 'rgba(138,90,224,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, X(P2 ? 3.4 : 2.6), 0, TAU); g.fill();
    // nine tails
    const bx = X(e.x - f * .35), by = Y(e.y + 1.05), L = X(P2 ? 3.2 : 2.5) * (e.move === 'tails' && e.st !== 'idle' ? 1.25 : 1);
    for (let i = 0; i < 9; i++) {
      const th = .25 + i * .19 + Math.sin(t * 2 + i * .7) * .08, ex = bx - f * Math.sin(th) * L, ey = by - Math.cos(th) * L;
      const mx = bx - f * Math.sin(th - .25) * L * .55 + Math.sin(t * 2.4 + i) * 6, my = by - Math.cos(th - .25) * L * .55;
      const nx = -(ey - by), ny = ex - bx, nl = Math.hypot(nx, ny) || 1, w = 9;
      g.fillStyle = `rgba(40,22,58,${.85 * a})`; g.beginPath(); g.moveTo(bx + nx / nl * w, by + ny / nl * w); g.quadraticCurveTo(mx + nx / nl * w * .8, my + ny / nl * w * .8, ex, ey); g.quadraticCurveTo(mx - nx / nl * w * .8, my - ny / nl * w * .8, bx - nx / nl * w, by - ny / nl * w); g.closePath(); g.fill();
      g.strokeStyle = `rgba(200,170,255,${.35 * a})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
      g.globalAlpha = a; fx.orb(g, ex, ey, 3.2, 'fox', t + i); g.globalAlpha = 1;
    }
    // the body
    const D = h.def, st = e.st, m = e.move;
    const tp = st === 'wind' ? D.atk.g1.w : st === 'atk' ? (m === 'blink' || m === 'swipe' ? D.atk.g2.s : D.poses.charge) : st === 'stun' ? D.poses.hurt : Math.abs(e.vx) > 1 ? D.run(t * 10) : D.idle(t);
    if (h instanceof SpriteHero) { h.frame = st === 'wind' ? (m === 'fox' || m === 'tails' || m === 'lanes' ? 'special' : 'atk1') : st === 'atk' ? (m === 'blink' || m === 'swipe' ? 'atk2' : m === 'tails' ? 'atk4' : 'special') : st === 'stun' ? 'hurt' : Math.abs(e.vx) > 1 ? (Math.floor(t * 8) % 2 ? 'run1' : 'run2') : 'idle'; h.lean = 0; h.push = 0; }
    h.setScale(k * sc); h.face = f; h.update(tp as Pose, 30, 1 / 60, e.vx / BU, 0);
    g.save(); g.translate(X(e.x), Y(e.y)); g.scale(sc, sc); g.translate(-X(e.x), -Y(e.y));
    blitHero(h, e.x, e.y, 0, 0, a, e.flash > 0 ? 'rgba(255,220,200,.5)' : 'rgba(60,24,90,.28)');
    g.restore();
  }
  /** Warnings and shots from the later bosses. */
  function drawBossShots() {
    for (const e of enemies) if (!e.dead && e.boss && e.st === 'wind' && e.move === 'fist') { const k2 = Math.min(1, e.t / (e.wd || 1)); g.fillStyle = `rgba(22,18,28,${.15 + .45 * k2})`; g.beginPath(); g.ellipse(X(e.tx!), 0, X(2.1) * (.4 + .6 * k2), 8 + 6 * k2, 0, 0, TAU); g.fill(); }
    for (const q of G.eproj) {
      if (q.t < 0) continue;
      if (q.kind === 'fox') fx.orb(g, X(q.x), Y(q.y), 4, 'fox', G.t + q.x);
      else { g.fillStyle = 'rgba(150,180,196,.9)'; g.strokeStyle = '#1b1820'; g.lineWidth = 1; g.beginPath(); g.arc(X(q.x), Y(q.y), 7, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(240,248,250,.8)'; g.beginPath(); g.arc(X(q.x) - 2, Y(q.y) - 2, 2.4, 0, TAU); g.fill(); }
    }
    for (const w of G.gwaves) {
      const x = X(w.x), hh = X(w.h), d = w.dir;
      g.fillStyle = w.kind === 'dark' ? 'rgba(22,18,28,.85)' : 'rgba(84,110,124,.85)';
      g.beginPath(); g.moveTo(x - d * 34, 0); g.quadraticCurveTo(x - d * 10, -hh * 1.1, x + d * 12, -hh * .7); g.quadraticCurveTo(x + d * 2, -hh * .4, x + d * 14, 0); g.closePath(); g.fill();
      g.strokeStyle = w.kind === 'dark' ? 'rgba(232,238,248,.4)' : 'rgba(240,244,240,.8)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - d * 20, -hh * .7); g.quadraticCurveTo(x, -hh * 1.05, x + d * 12, -hh * .7); g.stroke();
    }
    for (const L of G.lanes) {
      const k2 = Math.min(1, L.t / L.warn), y0 = Y(L.y1), y1 = Y(L.y0);
      if (L.t < L.warn) { g.fillStyle = `rgba(179,38,43,${.08 + .22 * k2 * (.6 + .4 * Math.sin(G.t * 30))})`; g.fillRect(X(LO), y0, X(HI) - X(LO), y1 - y0); g.fillStyle = `rgba(179,38,43,${.5 * k2})`; for (let x = LO + 2; x < HI; x += 5) { const xx = X(x); g.beginPath(); g.moveTo(xx + L.dir * 8, (y0 + y1) / 2); g.lineTo(xx - L.dir * 4, y0 + 6); g.lineTo(xx - L.dir * 4, y1 - 6); g.fill(); } }
    }
  }
  function drawFoe0(e: Enemy) {
    if (e.type === 'kumiho') { drawKumiho(e); return; }
    if (e.T.gate) { drawGate(e); return; }
    if (e.T.elite && !e.dead) {
      const cx = X(e.x), cy = Y(e.y), r = X(e.T.w * 2.2), p = .5 + .2 * Math.sin(G.t * 6);
      const gr = g.createRadialGradient(cx, cy - 40, 4, cx, cy - 40, r * 1.6); gr.addColorStop(0, `rgba(179,38,43,${.32 * p})`); gr.addColorStop(1, 'rgba(179,38,43,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy - 40, r * 1.2, r * 1.8, 0, 0, TAU); g.fill();
    }
    const kk = kz() * .8, B = e.boss ? BOSSBOX : FOEBOX, L = foeLayer(e, B, kk), lg = L.g, tone = e.flash > 0 ? HIT_TONE : TONE;
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, L.cv.width, L.cv.height);
    lg.setTransform(kk, 0, 0, kk, B.x * kk, B.top * kk);
    let alpha = 1, sy = 1;
    if (e.boss) {
      const k2 = e.spawnT > 0 ? 1 - e.spawnT : 1; alpha = (e.dead ? Math.max(0, e.fade / 1.6) : 1) * k2; sy = .4 + .6 * k2;
      lg.save(); lg.scale(e.face * e.boss.scale, e.boss.scale); e.boss.draw(lg, tone); lg.restore();
      inkFinish(L, kk, e.type === 'baekmyeon');
    } else {
      const f = e.foe, s = f.scale; sy = e.dead ? Math.max(.01, e.fade) : e.spawnT > 0 ? 1 - e.spawnT / .5 * .7 : 1; alpha = e.dead ? Math.max(0, e.fade) : e.spawnT > 0 ? 1 - e.spawnT / .5 : 1;
      const wst = e.T.fly ? (e.st === 'wind' ? 1 : e.st === 'atk' ? 2 : e.st === 'hurt' || e.st === 'air' ? 3 : 0) : 0;
      lg.save(); lg.scale(e.face * s, s); f.draw(lg, tone, wst); lg.restore();
      inkFinish(L, kk);
      lg.setTransform(kk, 0, 0, kk, B.x * kk, B.top * kk); lg.scale(e.face * s, s);
      f.eyes(lg, tone, kk, e.st === 'wind' ? Math.min(1, e.t / e.T.wind) : 0);
    }
    g.save(); g.translate(X(e.x + (e.shk > 0 && G.stop > 0 ? rnd(-.1, .1) : 0)), Y(e.y));
    let rot = e.st === 'air' && !e.boss ? e.rot * .6 : 0, piv = PIV;
    if (!e.boss && (e.st === 'down' || e.dead)) { rot = e.face * Math.PI / 2; piv = .45; }
    if (rot) { g.translate(0, Y(piv)); g.rotate(-rot); g.translate(0, -Y(piv)); }
    g.scale(1, sy); g.globalAlpha = alpha * (e.fake ? .6 : 1);
    g.drawImage(L.cv, -B.x, -B.top, B.x * 2, B.top + B.bot);
    g.restore(); g.globalAlpha = 1;
    if (e.T.ranged && e.st === 'wind') { const k2 = e.t / e.T.wind; g.save(); g.strokeStyle = `rgba(179,38,43,${.15 + k2 * .5})`; g.lineWidth = .8 + k2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(X(e.x + e.face * .7), Y(e.y + 1.45)); g.lineTo(X(pl.x), Y(pl.y + 1.2)); g.stroke(); g.setLineDash([]); g.restore(); }
  }

  const extras: Record<string, Hero> = {};
  const spiritCv = document.createElement('canvas');
  /** Ultimate-only layers behind the hero: Taeho's tiger spirit, Seolhwa's nine tails. */
  function drawUltLayers(k: number) {
    const U = G.ult; if (!U) return;
    if (U.id === 'tiger' && (U.spirit || 0) > 0) {
      const h = pl.hero, w = h.cv.width, hh = h.cv.height; if (!w) return;
      if (spiritCv.width !== w || spiritCv.height !== hh) { spiritCv.width = w; spiritCv.height = hh; }
      const sg = spiritCv.getContext('2d')!; sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, w, hh); sg.drawImage(h.cv, 0, 0);
      sg.globalCompositeOperation = 'source-atop'; const gr = sg.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(255,250,230,.95)'); gr.addColorStop(1, 'rgba(255,196,90,.9)'); sg.fillStyle = gr; sg.fillRect(0, 0, w, hh);
      const sc = 2.9 + Math.sin(G.t * 6) * .04, a = U.spirit * (.3 + Math.sin(G.t * 9) * .04);
      g.save(); g.translate(X(pl.x - pl.face * 1.2), Y(0)); g.scale(sc, sc); g.globalAlpha = a; g.shadowColor = 'rgba(255,200,90,.9)'; g.shadowBlur = 30 * k;
      g.drawImage(spiritCv, -BOX.x, -BOX.top, BOX.x * 2, BOX.top + BOX.bot); g.restore(); g.globalAlpha = 1;
      // golden tiger stripes raked over the projection
      g.save(); g.globalAlpha = a * .8; g.strokeStyle = 'rgba(90,40,10,.7)'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const x = X(pl.x - pl.face * 1.2) + (i - 2.5) * 26 * pl.face, y = Y(4.2 + (i % 2) * .5); g.lineWidth = 6 - i * .5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14 * pl.face, y + 40, x + 4 * pl.face, y + 80); g.stroke(); }
      g.restore();
    }
    if (U.id === 'nine' && U.phase >= 1) {
      // nine tails of fox fire fanned out behind her
      const n = U.phase === 1 ? U.n : 9, cx = X(pl.x), cy = Y(pl.y + 1.05), f = pl.face, flare = U.phase >= 2 ? 1.25 + (U.phase === 3 ? U.t : 0) : 1;
      g.save(); g.shadowColor = 'rgba(190,140,255,.9)'; g.shadowBlur = 14 * k;
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI * (.55 + .9 * i / 8), wob = Math.sin(G.t * 5 + i) * .12, L = 150 * flare;
        const pts: [number, number][] = []; for (let j = 0; j <= 10; j++) { const u = j / 10, a = a0 + wob * u * 2 + Math.sin(G.t * 7 + i + u * 4) * .08 * u; pts.push([cx - f * Math.cos(a) * L * u, cy - Math.sin(a) * L * u * .85]); }
        const tip = pts[10], gr = g.createLinearGradient(cx, cy, tip[0], tip[1]); gr.addColorStop(0, 'rgba(146,98,236,.15)'); gr.addColorStop(.6, 'rgba(184,140,255,.6)'); gr.addColorStop(1, 'rgba(250,246,255,.95)');
        g.fillStyle = gr; g.globalAlpha = U.phase === 3 ? Math.max(0, 1 - U.t * 1.4) : 1;
        g.beginPath(); pts.forEach(([x, y], j) => { const w = Math.sin(Math.PI * Math.min(1, j / 10 * 1.15)) * 16 * flare + 2; j ? g.lineTo(x, y - w) : g.moveTo(x, y - w); }); for (let j = 10; j >= 0; j--) { const [x, y] = pts[j], w = Math.sin(Math.PI * Math.min(1, j / 10 * 1.15)) * 16 * flare + 2; g.lineTo(x, y + w); } g.closePath(); g.fill();
      }
      g.restore(); g.globalAlpha = 1;
    }
  }
  function render(rdt: number, dt: number) {
    planeTf();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, act.width, act.height);
    // the world dims behind the fight during an ultimate
    dim = lerp(dim, G.ult && !G.ult.release ? .28 : G.perfectT > 0 ? .1 : 0, .15);
    if (dim > .005) { g.fillStyle = `rgba(21,18,27,${dim})`; g.fillRect(0, 0, act.width, act.height); }
    const k = kz();
    worldTf();
    // dry-brush line where the feet meet the ground
    g.strokeStyle = 'rgba(27,24,32,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(cam.x - 40), .6); g.lineTo(X(cam.x + 40), .6); g.stroke();
    drawMotes(false, rdt); worldTf();
    fx.px = k; fx.drawParts(g, 'back');
    // molten iron pools
    for (const hz of G.hazards) {
      const a = Math.min(1, hz.t / .2) * Math.min(1, (hz.life - hz.t) / .6), cx = X(hz.x), r = hz.r / BU;
      const gr = g.createRadialGradient(cx, 0, 2, cx, 0, r); gr.addColorStop(0, `rgba(255,236,170,${.95 * a})`); gr.addColorStop(.45, `rgba(255,120,40,${.85 * a})`); gr.addColorStop(1, 'rgba(214,58,40,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, 0, r, r * .22, 0, 0, Math.PI * 2); g.fill();
    }
    if (G.stage) {
      const S = G.stage, vx0 = cam.x - 26, vx1 = cam.x + 26;
      const hell = S.theme === 'underworld';
      for (const q of S.pits) if (q.x1 > vx0 && q.x0 < vx1) drawPit(g, q.x0, q.x1, q.water, hell, G.t);
      for (const f of S.fires) if (f.x1 > vx0 && f.x0 < vx1) { const c = (G.t + f.ph) % 3.6; drawFire(g, f.x0, f.x1, c < .9 ? c / .9 : c < 2.5 ? 1 + Math.min(1, (c - .9) / .15, (2.5 - c) / .2) : 0, G.t, hell); }
      for (const q of S.secrets) if (q.x > vx0 && q.x < vx1) drawSecret(g, q.x, q.y, !!q.open, q.hp / 45, G.secretFlash, G.t);
      G.secretFlash -= rdt;
      drawExit(g, S.len - 5, G.t, S.zones.every(z => z.done));
      for (const p of S.plats) if (p.x1 > vx0 - 6 && p.x0 < vx1 + 6) drawPlat(g, p);
      for (const j of S.jars) if (!j.broken && j.x > vx0 && j.x < vx1) { if (j.loot === 'chest') drawChest(g, j.x, j.y, G.t); else drawJar(g, j.x, j.y, j.seed, 0); }
      for (const q of G.falling) drawTile(g, q.x, q.y, Math.min(1, q.t / q.warn), q.rot);
      G.barrierA = lerp(G.barrierA, zoneLocked() ? 1 : 0, .1);
      if (G.barrierA > .02) { const z = G.zone || S.zones.find(q => q.done && Math.abs(q.x0 - pl.x) < 40); if (z) { drawBarrier(g, z.x0, G.t, G.barrierA); drawBarrier(g, z.x1, G.t + 3, G.barrierA); } }
      for (const q of G.pickups) {
        const bob = q.vy === 0 ? Math.sin(G.t * 4 + q.x) * .08 : 0;
        if (q.kind === 'cake') drawCake(g, X(q.x), Y(q.y + .3 + bob), 7, G.t * 2);
        else fx.orb(g, X(q.x), Y(q.y + .3 + bob), q.kind === 'soul' ? 2.6 : 3.4, q.kind === 'soul' ? 'spirit' : 'gold', G.t + q.x);
      }
    }
    for (const c of G.captives) drawCaptive(c);
    for (const e of enemies) if (e.z <= 0) drawFoe(e);
    drawBossShots();
    // 혼표 marks over marked foes
    for (const e of enemies) {
      const m = e.mark || 0; if (!m || e.dead) continue; const cx = X(e.x), cy = Y(e.y + e.T.h + .45);
      for (let i = 0; i < m; i++) { const x = cx + (i - (m - 1) / 2) * 7, a = .55 + .45 * Math.sin(G.t * 8 + i); g.fillStyle = `rgba(70,240,214,${a})`; g.beginPath(); g.moveTo(x, cy - 4); g.lineTo(x + 2.6, cy); g.lineTo(x, cy + 4); g.lineTo(x - 2.6, cy); g.fill(); }
    }
    // arrows
    g.lineCap = 'round';
    for (const a of G.arrows) { const ang = Math.atan2(-a.vy, a.vx), x = X(a.x), y = Y(a.y), c = Math.cos(ang), sn = Math.sin(ang); g.strokeStyle = '#1b1820'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - c * 26, y - sn * 26); g.lineTo(x, y); g.stroke(); g.fillStyle = '#b3262b'; g.beginPath(); g.moveTo(x - c * 26, y - sn * 26); g.lineTo(x - c * 20 - sn * 3, y - sn * 20 + c * 3); g.lineTo(x - c * 20 + sn * 3, y - sn * 20 - c * 3); g.fill(); }
    fx.drawGhosts(g);
    // title-screen companions
    for (const id of ORDER) {
      if (id === pl.cfg.id || G.started) continue;
      const h = extras[id] ||= heroOf(id); h.setScale(k); h.face = 1; h.update(h.def.idle(G.t + id.length), 20, rdt);
      blitHero(h, id === 'taeho' ? -9.6 : id === 'seolhwa' ? -2.6 : -6.2, 0, 0, 0);
    }
    drawUltLayers(k);
    // player
    const h = pl.hero; h.setScale(k); h.face = pl.face;
    const [tp, rate] = heroTarget();
    if (h instanceof SpriteHero) spritePose(h);
    h.update(tp, rate, Math.max(dt, rdt * .15), pl.vx / BU, -pl.vy / BU);
    pl.sq = lerp(pl.sq, 0, .25);
    const down = G.over && pl.hp <= 0; if (down) pl.down = lerp(pl.down, pl.face * Math.PI / 2, .1);
    const vis = !(pl.flick > 0 && pl.st !== 'ult' && pl.st !== 'chain' && Math.floor(performance.now() / 40) % 2);
    pl.flick -= rdt;
    if (vis) blitHero(h, pl.x, pl.y, down ? pl.down : pl.rot, pl.sq, 1, pl.flash > 0 ? 'rgba(207,58,44,.45)' : undefined);
    // 호화: fox flames circling 설화
    if (pl.cfg.id === 'seolhwa') for (let i = 0; i < pl.foxN; i++) { const a = G.t * 2.6 + i * TAU / pl.foxN; fx.orb(g, X(pl.x + Math.cos(a) * 1.05), Y(pl.y + 1.5 + Math.sin(a) * .35), 4.4, 'fox', G.t + i); }
    // spirit orbs
    for (const p of projs) if (p.glow) fx.orb(g, X(p.x), Y(p.y), 4.2 * p.size, p.trail || 'fox', G.t + p.orb);
    fx.drawStrokes(g); fx.drawParts(g, 'front');
    for (const e of enemies) if (e.z > 0) drawFoe(e);
    drawMotes(true, rdt);
    // props in front of the fight (reeds, 장승, 장독대), projected from their own depth
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of world.fg) {
      if (Math.abs(p.x - cam.x) > 30) continue;
      const b = proj(p.x, 0, p.z), t = proj(p.x, p.h, p.z), r = proj(p.x + p.w / 2, 0, p.z); if (b[2] > 1) continue;
      const w = Math.abs(r[0] - b[0]) * 2, h = b[1] - t[1]; if (b[0] + w < 0 || b[0] - w > act.width) continue;
      g.drawImage(p.img, b[0] - w / 2, t[1], w, h);
    }
    // ink blots on the lens
    for (let i = G.splats.length - 1; i >= 0; i--) {
      const S = G.splats[i]; S.t += rdt; const a = Math.min(1, (1.6 - S.t) / .6); if (a <= 0) { G.splats.splice(i, 1); continue; }
      const sc = Math.min(1, S.t / .06), R = S.r * sc; g.fillStyle = `rgba(22,18,26,${.86 * a})`; g.strokeStyle = g.fillStyle; g.lineCap = 'round';
      g.beginPath(); g.ellipse(S.x, S.y, R * .42, R * .36, 0, 0, TAU); g.fill();
      for (const [bx, by, br, dl] of S.blobs) {
        const x = S.x + bx * R, y = S.y + by * R; g.beginPath(); g.arc(x, y, br * R, 0, TAU); g.fill();
        if (dl) { const L = dl * S.r * Math.min(1, S.t * 1.1); g.lineWidth = br * S.r * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + L); g.stroke(); g.beginPath(); g.arc(x, y + L, br * S.r * .9, 0, TAU); g.fill(); }
      }
      // a paler wet halo at the rim
      g.fillStyle = `rgba(22,18,26,${.12 * a})`; g.beginPath(); g.ellipse(S.x, S.y, R * .9, R * .78, 0, 0, TAU); g.fill();
    }
    // arrows at the screen edge toward objectives that are out of view
    if (G.obj && !G.obj.done) {
      const tg: [number, number, string][] = [];
      for (const e of enemies) if (!e.dead && (e.T.gate || e.T.elite)) tg.push([e.x, e.T.gate ? 1.8 : 1.4, e.T.gate ? '#2f6f86' : '#b3262b']);
      for (const c of G.captives) if (!c.freed) tg.push([c.x, 1, '#c9861c']);
      const m = 26 * DPR;
      for (const [x, y, col] of tg) {
        const q = proj(x, y, 0); if (q[0] > m && q[0] < act.width - m) continue;
        const sd = q[0] < m ? -1 : 1, ex = sd < 0 ? m : act.width - m, ey = clamp(q[1], m * 3, act.height - m * 2), s2 = 9 * DPR;
        g.fillStyle = col; g.globalAlpha = .7 + .3 * Math.sin(G.t * 6); g.beginPath(); g.moveTo(ex + sd * s2, ey); g.lineTo(ex - sd * s2 * .6, ey - s2); g.lineTo(ex - sd * s2 * .6, ey + s2); g.fill(); g.globalAlpha = 1;
      }
    }
    const feet: [number, number, number, number?][] = [[pl.x, pl.y, 1]];
    if (!G.started) for (const id of ORDER) if (id !== pl.cfg.id) feet.push([id === 'taeho' ? -9.6 : id === 'seolhwa' ? -2.6 : -6.2, 0, 1]);
    for (const e of enemies) if (!e.dead || e.vz) feet.push([e.x, e.y, e.T.boss ? 2.6 : e.fake ? 1.8 : e.type === 'dokkaebi' ? 1.5 : 1, e.z]);
    while (shadows.length < feet.length) shadows.push(world.shadow());
    shadows.forEach((m, i) => { const f = feet[i]; m.visible = !!f && !pitAt(f[0]); if (!m.visible) return; const s = Math.max(.3, 1 - f[1] / 7) * f[2]; m.position.set(f[0], .02, .05 + (f[3] || 0)); m.scale.set(s, s, 1); (m.material as THREE.MeshBasicMaterial).opacity = s; });
    world.update(cam.x, rdt);
    renderer.render(scene, camera);
  }

  // ------------------------------------------------------------ loop
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    W = w; H = h; DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    fxc.width = act.width = Math.round(w * DPR); fxc.height = act.height = Math.round(h * DPR);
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
      processQueue(); updObjective(dt); updRoad(dt);
    }
    pl.runP += Math.abs(pl.vx) * dt;
    updateEnemies(dt); updProjs(dt); updHazards(dt); updBossShots(dt); fx.update(dt || rdt * .05);
    G.swapCd -= dt; G.style = Math.max(0, G.style - (G.combo > 0 ? 3 : 12) * rdt); hud.style(G.style);
    if (G.boss) hud.bossHp(G.boss.hp / G.boss.T.hp, G.boss.shell ? G.boss.shell / 340 : 0);
    updateCamera(rdt);
    render(rdt, dt);
    hud.overlay(rdt, toScreen, {
      speed: !!((G.ult && !G.ult.release && G.ult.phase >= 1) || (G.chain && G.chain.phase === 0)), letterbox: !!(G.ult || G.chain),
      marks: enemies.filter(e => e.st === 'wind' && !e.dead && !e.fake).map(e => ({ x: e.x, y: e.y + e.T.h + .9, k: e.t / (e.wd || e.T.wind) })),
      says: G.says.filter(q => !q.e.dead).map(q => ({ x: q.e.x, y: q.e.y + q.e.T.h + .5, text: q.text })),
    });
    if (G.started && !G.over && !G.paused) for (const id of ORDER) {
      if (id === pl.cfg.id || id === G.gone) continue; const t = team[id];
      t.hp = Math.min(t.max, t.hp + t.max * (t.ko ? KO_REGEN : BENCH_REGEN) * rdt);
      if (t.ko && t.hp >= t.max * REVIVE) { t.ko = false; hud.banner(PLAYERS[id].name + ' 일어섰다'); }
    }
    syncTeam(); hud.team(ORDER.filter(id => id !== G.gone).map(id => ({ name: PLAYERS[id].name, hp: team[id].hp, max: team[id].max, active: id === pl.cfg.id, ko: team[id].ko, regen: id !== pl.cfg.id && team[id].hp < team[id].max, accent: PLAYERS[id].accent })));
    hud.bars(pl.hp, pl.maxHp, G.gauge); hud.rain(rdt, world.rain && G.started);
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
    if (a === 'prev' || a === 'next') { swapStep(a === 'next' ? 1 : -1); return; }
    press(a as Action);
  });
  window.addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a && !['c1', 'c2', 'c3', 'prev', 'next'].includes(a)) release(a as Action); });
  window.addEventListener('blur', () => { releaseAll(); if (G.active) hooks.onPauseRequest(); });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (document.hidden && G.active) hooks.onPauseRequest(); });
  stage.querySelectorAll<HTMLButtonElement>('#pad button').forEach(b => {
    const a = b.dataset.k!;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); if (!G.active) return; b.setPointerCapture(e.pointerId);
      if (a === 'swap') swapStep(1); else if (a === 'pause') hooks.onPauseRequest(); else press(a as Action);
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

  function updHazards(dt: number) {
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i]; h.t += dt; h.tick -= dt; if (Math.random() < dt * 10) fx.soul(X(h.x + rnd(-h.r, h.r)), Y(.1), 1, .7, 'fire');
      if (h.tick <= 0 && Math.abs(pl.x - h.x) < h.r && pl.y < .4 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult' && pl.hp > 0) {
        h.tick = .45; const d = Math.round(4 * G.mod.guard); pl.hp = Math.max(1, pl.hp - d); pl.flash = .08; sfx.sizzle(); hud.number(pl.x, pl.y + 2.6, d, false, '#cf3a2c');
      }
      if (h.t > h.life) G.hazards.splice(i, 1);
    }
    for (let i = G.arrows.length - 1; i >= 0; i--) {
      const a = G.arrows[i]; a.vy -= 6 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
      if (Math.abs(a.x - pl.x) < .5 && a.y > pl.y + .2 && a.y < pl.y + 2.3 && pl.iframe <= 0 && pl.st !== 'chain' && pl.st !== 'ult') { hurtPlayer(7, Math.sign(a.vx)); a.life = 0; }
      if (a.life <= 0 || a.y < 0) { if (a.y < 0) fx.dust(X(a.x), 2, .4); G.arrows.splice(i, 1); }
    }
  }
  function clearField() { foeCv.clear(); enemies.length = 0; projs.length = 0; G.queue.length = 0; G.nextAt = 0; fx.clear(); G.hazards.length = 0; G.arrows.length = 0; G.says.length = 0; G.boss = null; hud.boss(null, 0, 0); clearing = false; G.obj = null; G.captives.length = 0; hud.objective(null); G.splats.length = 0; G.killcam = 0; G.swoop = 0; G.pickups.length = 0; G.zone = null; G.falling.length = 0; G.eproj.length = 0; G.gwaves.length = 0; G.lanes.length = 0; }
  function attract() {
    clearField();
    spawnEnemy('grunt', 2.5); spawnEnemy('grunt', 6); spawnEnemy('wraith', 4.5); spawnEnemy('dokkaebi', 10);
    for (const e of enemies) { e.spawnT = 0; e.face = -1; }
    fx.clear();
  }
  /** A fresh run: chapter 1, no upgrades. */
  function newRun(id: string) {
    initAudio();
    Object.assign(G, { kills: 0, score: 0, maxCombo: 0, runTime: 0, gauge: 0, mod: { ...MOD0 }, picked: [], soul: 0, gone: '' });
    if (id !== pl.cfg.id) { pl.cfg = PLAYERS[id]; pl.hero = heroOf(id); hud.setAccent(pl.cfg.accent, pl.cfg.name); onCharChange(id); }
    fillTeam(); pl.maxHp = team[id].max; pl.hp = pl.maxHp;
    startChapter(0);
  }
  /** Begin chapter i (0-based) with the current hero, keeping score and upgrades. */
  /** Begin chapter i (0-based): the team rests a little; the map screen picks the first road. */
  function startChapter(i: number) {
    G.chapter = i; syncTeam(); G.gone = CHAPTERS[i].leave || '';
    if (G.gone && pl.cfg.id === G.gone) { const alt = ORDER.find(id => id !== G.gone)!; setChar(alt, true); }
    if (i > 0) for (const id of ORDER) { const t = team[id]; t.hp = Math.min(t.max, t.hp + t.max * .5); t.ko = false; }
  }
  /** Walk one road of the chapter map. */
  function startStage(kind: NodeKind, seed: number) {
    clearField(); const S = buildStage(G.chapter, kind, seed); G.stage = S; LO = 0; HI = S.len;
    world.setTheme(CHAPTERS[G.chapter].theme, S.len); world.setWeather(S.weather);
    Object.assign(G, { started: true, active: true, paused: false, over: false, wave: 0, combo: 0, comboT: 0, ult: null, chain: null, intro: 1, ts: 1, tsHold: 0, perfectT: 0, style: 0, counterReady: false, swapCd: 0 });
    hud.combo(0); hud.vignette(false); hud.cutEnd(); hud.banner(S.name);
    syncTeam(); for (const id of ORDER) if (team[id].ko && team[id].hp >= team[id].max * REVIVE) team[id].ko = false;
    if (team[pl.cfg.id].ko || team[pl.cfg.id].hp <= 0 || pl.cfg.id === G.gone) { const alt = ORDER.find(id => !team[id].ko && team[id].hp > 0 && id !== G.gone); if (alt) setChar(alt, true); else team[pl.cfg.id].hp = team[pl.cfg.id].max * .3; }
    pl.maxHp = team[pl.cfg.id].max; pl.hp = Math.max(1, team[pl.cfg.id].hp);
    Object.assign(pl, { x: 4, y: 0, vx: 0, vy: 0, face: 1, ground: true, st: 'move', atk: null, iframe: 1, flick: 0, blinkCd: 0, specCd: 0, rot: 0, down: 0, sealT: 0 });
    cam.x = 4; pl.safeX = 4; G.wallTip = false;
    releaseAll(); music.play(kind === 'boss' ? 'calm' : 'battle'); stage.focus({ preventScroll: true });
  }
  /** 주막: every hero recovers. */
  function rest(frac: number) { syncTeam(); for (const id of ORDER) { const t = team[id]; t.hp = Math.min(t.max, t.hp + t.max * frac); if (t.hp >= t.max * REVIVE) t.ko = false; } pl.hp = team[pl.cfg.id].hp; }
  function teamState() { syncTeam(); return ORDER.filter(id => id !== G.gone).map(id => ({ id, name: PLAYERS[id].name, accent: PLAYERS[id].accent, hp: team[id].hp, max: team[id].max, ko: team[id].ko })); }
  function upgradeChoices(): Upgrade[] { const pool = UPGRADES.slice().sort(() => Math.random() - .5); return pool.slice(0, 3); }
  function applyUpgrade(id: string) {
    const M = G.mod; G.picked.push(id);
    if (id === 'atk') M.atk *= 1.2; else if (id === 'hp') { M.hp *= 1.25; for (const k of ORDER) { team[k].max = Math.round(PLAYERS[k].hp * M.hp); team[k].hp = team[k].max; team[k].ko = false; } pl.maxHp = team[pl.cfg.id].max; pl.hp = pl.maxHp; }
    else if (id === 'blink') M.blink *= .65; else if (id === 'gauge') M.gauge *= 1.5; else if (id === 'drain') M.drain += 5;
    else if (id === 'special') M.special *= .65; else if (id === 'flow') M.flow *= 1.3; else if (id === 'counter') M.counter *= 2; else if (id === 'guard') M.guard *= .8;
  }
  function toTitle() { clearField(); G.stage = null; LO = -BOUND; HI = BOUND; world.setTheme('hanyang'); world.setWeather('clear'); Object.assign(G, { started: false, active: false, paused: false, over: false, ult: null, chain: null, chapter: 0 }); hud.combo(0); hud.cutEnd(); hud.vignette(false); pl.x = -6; pl.y = 0; pl.vx = 0; pl.st = 'move'; pl.face = 1; G.mod = { ...MOD0 }; fillTeam(); pl.maxHp = team[pl.cfg.id].max; pl.hp = pl.maxHp; pl.down = 0; attract(); music.play('title'); }
  function setPaused(p: boolean) { G.paused = p; G.active = !p && G.started && !G.over; releaseAll(); if (!p) stage.focus({ preventScroll: true }); }

  fillTeam(); attract();
  hud.setAccent(pl.cfg.accent, pl.cfg.name);
  requestAnimationFrame(frame);
  const api = { refreshHeroes, G, pl, enemies, newRun, startChapter, startStage, rest, teamState, get soul() { return G.soul; }, spend(n: number) { if (G.soul < n) return false; G.soul -= n; return true; }, upgradeChoices, applyUpgrade, toTitle, setPaused, setChar: (id: string) => setChar(id), result, debugEnd: (c: boolean) => hooks.onEnd(result(c)), spawn: (t: string, x: number) => spawnEnemy(t, x), spawnBoss, fx, cam, world };
  (window as any).__janyeong = api;
  return api;
}
