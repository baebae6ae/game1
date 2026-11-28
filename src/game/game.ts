import * as THREE from 'three';
import { clamp, lerp, rnd, eOut, eIn, TAU, reduceMotion, RGB, WHITE, EMBER, RED, INK, JADE, GOLD, FOX, SOUL } from '../core/util';
import { sfx, initAudio } from '../core/audio';
import { keys, take, press, release, releaseAll, KEYMAP, Action } from '../core/input';
import { CW, CH, GROUND, CX } from '../art/painter';
import { PX, CHARS, CharDef, staticChains } from '../art/characters';
import { AP, POSE, EPOSE, BPOSE, mix, Pose, Pt2 } from '../art/rig';
import { CPOSE } from '../art/charPoses';
import { Sprite } from '../art/sprite';
import { DotSprite, DotDef } from '../art/dot';
import { buildStage } from '../world/stage';
import { FX, view } from '../world/fx';
import { buildPost } from '../world/post';
import { PLAYERS, ORDER, ATK, ETYPE, EType, PlayerCfg } from './data';
import { Hud } from './hud';

const BOUND = 34, PIV = 1.3;

export type RunResult = { cleared: boolean; score: number; maxCombo: number; kills: number; time: number; hpLeft: number; char: string };
export type GameHooks = { onCharChange(id: string): void; onEnd(r: RunResult): void; onPauseRequest(): void };

// 제1장 「한양 거리」 — waves of the first night (gx = spawn sides, d = dokkaebi)
const WAVES: { g: number; d: number; w: number; name: string }[] = [
  { g: 3, d: 0, w: 0, name: '저잣거리' }, { g: 3, d: 0, w: 2, name: '종루 앞' }, { g: 3, d: 1, w: 2, name: '육조 거리' },
  { g: 4, d: 1, w: 3, name: '광통교' }, { g: 4, d: 2, w: 3, name: '저승문 아래' },
];

export function startGame(stage: HTMLElement, hooks: GameHooks) {
  const onCharChange = hooks.onCharChange;
  const glc = stage.querySelector('#gl') as HTMLCanvasElement, fxc = stage.querySelector('#fx') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, .1, 600);
  const world = buildStage(scene);
  const post = buildPost(renderer, scene, camera);
  const spriteGeo = new THREE.PlaneGeometry(CW * PX, CH * PX); spriteGeo.translate(0, (CH / 2 - GROUND) * -PX, 0);
  const fx = new FX(scene, spriteGeo, world.glowTex, world.glowGeo);
  const hud = new Hud(stage, fxc);

  // ------------------------------------------------------------ actor visuals
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const g = x.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, 'rgba(0,0,10,.7)'); g.addColorStop(1, 'rgba(0,0,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const shadowGeo = new THREE.PlaneGeometry(2.2, .9); shadowGeo.rotateX(-Math.PI / 2);
  type Visual = { sprite: Sprite | DotSprite; tex: THREE.CanvasTexture; mat: THREE.MeshPhongMaterial; mesh: THREE.Mesh; pivot: THREE.Group; group: THREE.Group; sh: THREE.Mesh; pivY: number };
  function makeVisual(def: CharDef, dot?: DotDef): Visual {
    const sprite = dot ? new DotSprite(dot) : new Sprite(def);
    const tex = new THREE.CanvasTexture(sprite.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const mat = new THREE.MeshPhongMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, emissive: 0x8088aa, emissiveMap: tex, shininess: 0, specular: 0 });
    const mesh = new THREE.Mesh(spriteGeo, mat); mesh.position.y = -PIV; const pivot = new THREE.Group(); pivot.position.y = PIV; pivot.add(mesh);
    const group = new THREE.Group(); group.add(pivot); scene.add(group);
    const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.position.y = .03; scene.add(sh);
    return { sprite, tex, mat, mesh, pivot, group, sh, pivY: PIV };
  }
  function setDot(v: Visual, dot: DotDef) { v.sprite = new DotSprite(dot); v.tex.image = v.sprite.canvas; v.tex.needsUpdate = true; }
  function disposeVisual(v: Visual) { scene.remove(v.group); scene.remove(v.sh); v.tex.dispose(); v.mat.dispose(); (v.sh.material as THREE.Material).dispose(); }
  function place(v: Visual, x: number, y: number, face: number, rot = 0, pivY = PIV) {
    v.group.position.set(x, y, 0); v.group.rotation.y = view.yaw; v.mesh.scale.x = face; v.pivot.rotation.z = rot; v.pivot.position.y = pivY;
    v.sh.position.set(x, .03, 0); const s = Math.max(.35, 1 - Math.max(0, y) / 7); v.sh.scale.set(s, 1, s); (v.sh.material as THREE.MeshBasicMaterial).opacity = s;
  }

  // ------------------------------------------------------------ state
  const G = { t: 0, stop: 0, ts: 1, tsHold: 0, shake: 0, combo: 0, comboT: 0, gauge: 0, wave: 0, perfectT: 0, started: false, active: false, paused: false, over: false, intro: 0, ult: null as any, chain: null as any, kills: 0, score: 0, maxCombo: 0, runTime: 0, queue: [] as { type: string; at: number; side: number }[], nextAt: 0 };
  type Chain = { s: { anchor: string; n: number; seg: number; grav: number }; p: { x: number; y: number; px: number; py: number }[] };
  const pl = {
    cfg: PLAYERS.gangrim as PlayerCfg, x: -6, y: 0, vx: 0, vy: 0, face: 1, ground: true, jumps: 0, airBlinks: 0, airAtk: 0, st: 'move', t: 0, atk: null as string | null,
    hitSet: new Set<number>(), hitN: 0, fxDone: false, iframe: 0, flick: 0, blinkCd: 0, specCd: 0, hp: 90, rot: 0, rotV: 0, runP: 0, flash: 0,
    lastAtkEnd: -9, sq: 0, lastNext: null as string | null, launched: false, arcPending: null as any, chains: [] as Chain[], v: makeVisual(CHARS.gangrim, PLAYERS.gangrim.dot),
  };
  const CUT: Record<string, number> = { g1: -.35, a1: -.35, g2: 1.0, a2: 1.0, g3: .05, a3: 2.2, g4: -1.1, a4: -1.1, up: 1.35 };
  const ghostOf = (o: { life?: number; bomb?: boolean; color?: number } = {}) => fx.ghost(pl.v.sprite.canvas, pl.x, pl.y, pl.face, pl.v.pivot.rotation.z, { color: pl.cfg.ghost, ...o });
  function buildChains() { pl.chains = pl.cfg.dot.chains.map(s => ({ s, p: Array.from({ length: s.n }, (_, i) => ({ x: pl.x - i * s.seg, y: pl.y + 2, px: pl.x - i * s.seg, py: pl.y + 2 })) })); }
  buildChains();

  type Enemy = { type: string; T: EType; x: number; y: number; vx: number; vy: number; face: number; hp: number; st: string; t: number; stun: number; v: Visual; flash: number; shk: number; cd: number; rot: number; bounced: boolean; dead: boolean; fade: number; poise: number; spawnT: number; killed: boolean; hitDone?: boolean; seed: number };
  const enemies: Enemy[] = [];
  const alive = () => enemies.filter(e => !e.dead && e.hp > 0);
  function spawnEnemy(type: string, x: number) {
    const T = ETYPE[type];
    const e: Enemy = { type, T, x: clamp(x, -BOUND, BOUND), y: T.fly ? T.hover! + 1.5 : 0, vx: 0, vy: 0, face: x > pl.x ? -1 : 1, hp: T.hp, st: 'idle', t: 0, stun: 0, v: makeVisual(T.def, T.dot), flash: 0, shk: 0, cd: rnd(.6, 1.6), rot: 0, bounced: false, dead: false, fade: 1, poise: 0, spawnT: .35, killed: false, seed: Math.random() * 100 };
    fx.puff(e.x, 1, 14, INK, .9, 3); fx.burst(e.x, 1.2, 10, SOUL, 5, .12, .4); enemies.push(e); return e;
  }
  function nextWave() {
    const W = WAVES[G.wave]; G.wave++;
    for (let i = 0; i < W.g; i++) G.queue.push({ type: 'grunt', at: G.t + .3 + i * .18, side: i % 2 ? 1 : -1 });
    for (let i = 0; i < W.d; i++) G.queue.push({ type: 'dokkaebi', at: G.t + .8 + i * .4, side: i % 2 ? -1 : 1 });
    for (let i = 0; i < W.w; i++) G.queue.push({ type: 'wraith', at: G.t + 1.4 + i * .5, side: i % 2 ? 1 : -1 });
    hud.banner(`${W.name} · ${G.wave} / ${WAVES.length}`);
  }
  function processQueue() {
    for (let i = G.queue.length - 1; i >= 0; i--) { const q = G.queue[i]; if (G.t >= q.at) { spawnEnemy(q.type, pl.x + q.side * rnd(9, 14)); G.queue.splice(i, 1); } }
  }
  const result = (cleared: boolean): RunResult => ({ cleared, score: Math.round(G.score), maxCombo: G.maxCombo, kills: G.kills, time: G.runTime, hpLeft: pl.hp / pl.cfg.hp, char: pl.cfg.id });

  // ------------------------------------------------------------ combat
  const addShake = (v: number) => { if (!reduceMotion) G.shake = Math.min(1.3, G.shake + v); };
  const hitstop = (t: number) => { G.stop = Math.max(G.stop, t); };
  const slowmo = (ts: number, hold: number) => { G.ts = ts; G.tsHold = hold; };
  function addCombo() { G.combo++; G.comboT = 2.2; G.gauge = Math.min(100, G.gauge + 1.5); G.maxCombo = Math.max(G.maxCombo, G.combo); hud.combo(G.combo); }
  type HitOpt = { dmg: number; kb: [number, number]; stop?: number; heavy?: boolean; launch?: boolean; shake?: number; dir?: number; col?: RGB; hy?: number; cut?: number };
  const light = (c: RGB): RGB => [c[0] * .6 + .4, c[1] * .6 + .4, c[2] * .6 + .4];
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
    const hx = e.x - dir * .2, hy = e.y + (o.hy || 1.4), c = o.col || pl.cfg.col, lc = light(c);
    const cut = o.cut ?? rnd(-.5, .5), ang = dir > 0 ? cut : Math.PI - cut;
    fx.impact(hx, hy, c, o.heavy ? 2.6 : 1.6);
    fx.streak(hx, hy, ang, o.heavy ? 6.5 : 4, o.heavy ? .3 : .17, lc, .16);
    if (o.heavy) fx.streak(hx, hy, ang + 1.3, 4, .18, c, .13);
    fx.burst(hx, hy, o.heavy ? 12 : 6, lc, o.heavy ? 11 : 8, .12, .28); fx.burst(hx, hy, o.heavy ? 18 : 9, c, o.heavy ? 10 : 6, .15, .42);
    for (let i = 0; i < (o.heavy ? 10 : 5); i++) fx.sparks.spawn({ x: hx, y: hy, z: rnd(-.2, .2), vx: dir * rnd(4, 14), vy: rnd(-2, 5), s: rnd(.07, .14), max: rnd(.2, .4), r: lc[0], g: lc[1], b: lc[2], drag: 5, grav: 10 });
    fx.ink(hx, hy, dir, o.heavy ? 12 : 6);
    fx.flash(hx, hy, c, o.heavy ? 3.5 : 1.8); hitstop(o.stop || .05); addShake((o.shake || .1) * .85);
    hud.number(hx, hy + .6, o.dmg, !!o.heavy); addCombo(); sfx.hit(o.heavy);
    if (e.hp <= 0 && !e.killed) { e.killed = true; if (e.st !== 'air') { e.st = 'air'; e.vy = Math.max(e.vy, 7); e.vx = dir * Math.max(Math.abs(e.vx), 6); } }
  }
  const boxHit = (e: Enemy, x0: number, x1: number, y0: number, y1: number) => e.x + e.T.w > x0 && e.x - e.T.w < x1 && e.y + e.T.h > y0 && e.y < y1;
  const aoe = (x: number, y: number, r: number, o: HitOpt) => { for (const e of alive()) if (Math.abs(e.x - x) < r && e.y < y + 3) hitEnemy(e, { dir: Math.sign(e.x - x) || pl.face, ...o }); };
  function hurtPlayer(d: number, dir: number) {
    if (pl.hp <= 0) return;
    if (pl.cfg.armor && pl.st === 'atk') { pl.hp = Math.max(1, pl.hp - Math.round(d * .5)); pl.flash = .08; addShake(.2); sfx.hurt(); fx.burst(pl.x, pl.y + 1.3, 10, RED, 6, .12, .3); hud.number(pl.x, pl.y + 2.8, d * .5, false, '#ff8a8a'); return; }
    pl.hp = Math.max(0, pl.hp - d); pl.st = 'hurt'; pl.t = 0; pl.vx = dir * 7; pl.vy = pl.ground ? 4 : pl.vy; pl.ground = false; pl.flash = .1; pl.iframe = .6; pl.flick = .6; pl.atk = null; pl.rot = 0;
    G.combo = 0; G.comboT = 0; hud.combo(0); addShake(.4); hitstop(.07); sfx.hurt(); fx.burst(pl.x, pl.y + 1.3, 14, RED, 8, .14, .35); fx.flash(pl.x, pl.y + 1, RED, 4);
    hud.number(pl.x, pl.y + 2.8, d, false, '#ff8a8a');
    if (pl.hp <= 0 && !G.over) { G.over = true; G.active = false; releaseAll(); slowmo(.25, 1.2); hud.banner('쓰러졌다'); setTimeout(() => hooks.onEnd(result(false)), 1800); }
  }

  // projectiles (fox fire, sword wave)
  type Proj = { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; hit: Set<Enemy>; pierce: boolean; delay: number; orb: number; homing: boolean; spd: number; target: Enemy | null; m?: THREE.Mesh; size: number; trail?: RGB; hitOpt: HitOpt };
  const projs: Proj[] = [];
  function spawnProj(o: Partial<Proj> & { glow?: number }) {
    const p: Proj = { x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1.6, r: .9, hit: new Set(), pierce: false, delay: 0, orb: 0, homing: false, spd: 16, target: null, size: 1.1, hitOpt: { dmg: 5, kb: [2, 2] }, ...o };
    if (o.glow) p.m = fx.glow(o.glow, p.size); projs.push(p); return p;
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
        if (p.trail && Math.random() < .8) fx.sparks.spawn({ x: p.x, y: p.y, z: rnd(-.1, .1), vx: rnd(-1, 1), vy: rnd(-.5, 1.5), s: .12, max: .3, r: p.trail[0], g: p.trail[1], b: p.trail[2], drag: 3 });
        for (const e of alive()) {
          if (p.hit.has(e)) continue;
          if (Math.abs(e.x - p.x) < p.r + e.T.w && p.y > e.y - .3 && p.y < e.y + e.T.h + .3) { p.hit.add(e); hitEnemy(e, { dir: Math.sign(p.vx) || pl.face, hy: p.y - e.y, ...p.hitOpt }); if (!p.pierce) { p.life = 0; break; } }
        }
      }
      if (p.m) { p.m.position.set(p.x, p.y, .4); p.m.rotation.y = view.yaw; p.m.scale.setScalar(p.size * (1 + Math.sin(G.t * 30 + i) * .12)); }
      if (p.life <= 0 || p.x < -BOUND - 6 || p.x > BOUND + 6) { if (p.m) { fx.dropGlow(p.m); if (p.trail) fx.burst(p.x, p.y, 10, p.trail, 5, .12, .3); } projs.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------ player actions
  function setChar(id: string) {
    if (id === pl.cfg.id || G.ult || G.chain || pl.st === 'leap') return;
    const ratio = pl.hp / pl.cfg.hp; pl.cfg = PLAYERS[id]; pl.hp = Math.max(1, Math.round(ratio * pl.cfg.hp));
    pl.st = 'move'; pl.atk = null; pl.blinkCd = 0; pl.specCd = 0; pl.rot = 0; setDot(pl.v, pl.cfg.dot); buildChains();
    hud.setAccent(pl.cfg.accent, pl.cfg.def.name); onCharChange(id);
    if (G.started) { fx.puff(pl.x, 1.2, 16, [.2, .18, .35], 1, 3); fx.burst(pl.x, 1.3, 24, pl.cfg.col, 9, .13, .4); fx.ring(pl.x, .1, 3, pl.cfg.col, .4); sfx.blink(); hud.banner(pl.cfg.def.name); }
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
    const x0 = pl.x, y0 = pl.y, x1 = clamp(x0 + dx * B.dist, -BOUND, BOUND), y1 = Math.max(0, y0 + dy * B.dist), c = pl.cfg.col;
    let perfect = false;
    for (const e of alive()) if (Math.abs(e.x - x0) < e.T.range + 1.2 && y0 < 2.5 && ((e.st === 'wind' && e.t > e.T.wind - .26) || (e.st === 'atk' && e.t < e.T.atk))) perfect = true;
    ghostOf({ life: .45 }); fx.puff(x0, y0 + 1.2, 10, [.12, .16, .3], .9, 2.5); fx.burst(x0, y0 + 1.2, 8, c, 6, .1, .3);
    let pierced = 0;
    if (!B.smash) for (const e of alive()) {
      const ex = e.x, ey = e.y + 1.2, t = clamp(((ex - x0) * (x1 - x0) + (ey - (y0 + 1.2)) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1), 0, 1);
      if (Math.hypot(ex - (x0 + (x1 - x0) * t), ey - (y0 + 1.2 + (y1 - y0) * t)) < 1.2) {
        pierced++; const ee = e;
        setTimeout(() => hitEnemy(ee, { dmg: pl.cfg.id === 'gangrim' ? 7 : 9, kb: [2, ee.y > .1 ? 5 : 2.5], stop: .06, dir: Math.sign(x1 - x0) || pl.face, shake: .18, hy: 1.2 }), 40 + pierced * 25);
      }
    }
    fx.streak((x0 + x1) / 2, (y0 + y1) / 2 + 1.2, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0) * 1.25, pierced ? .5 : .22, pierced ? WHITE : c, .18);
    pl.x = x1; pl.y = y1; if (dx) pl.face = Math.sign(dx);
    for (const ch of pl.chains) for (const n of ch.p) { n.x += x1 - x0; n.y += y1 - y0; n.px = n.x + dx * .4; n.py = n.y + dy * .4; }
    pl.vx = dx * 7; pl.vy = dy > 0 ? dy * 8 : (pl.ground ? 0 : Math.max(pl.vy, 1)); pl.ground = pl.y <= .001; if (!pl.ground) pl.airBlinks++;
    pl.st = 'blink'; pl.t = 0; pl.iframe = .26; pl.blinkCd = B.cd; pl.rot = 0;
    fx.puff(x1, y1 + 1.2, 8, [.12, .16, .3], .8, 2); fx.burst(x1, y1 + 1.2, 10, c, 7, .1, .3); fx.ring(x1, y1 + 1.2, 1.8, c, .25, true); sfx.blink(); addShake(.05);
    if (B.smash) { fx.ring(x1, 0, 3, GOLD, .3); addShake(.2); aoe(x1, y1, 2.8, { dmg: 8, kb: [5, 4], stop: .06, shake: .15, col: GOLD }); }
    if (perfect) { G.perfectT = 1.4; slowmo(.2, .22); G.gauge = Math.min(100, G.gauge + 15); sfx.perfect(); hud.flash = Math.max(hud.flash, .18); hud.banner('완벽 회피'); hud.vignette(true); }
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
      sfx.roar(); fx.ring(pl.x, 0, 4, GOLD, .4); fx.puff(pl.x, .3, 14, [.25, .22, .3], 1, 4); aoe(pl.x, pl.y, 4.5, { dmg: 4, kb: [3, 3], stop: .03, col: GOLD });
    } else {
      pl.specCd = 2.2; sfx.fox(); const targets = alive().sort((a, b) => Math.abs(a.x - pl.x) - Math.abs(b.x - pl.x));
      for (let i = 0; i < 5; i++) spawnProj({ x: pl.x, y: pl.y + 1.7, orb: i * TAU / 5, delay: .25 + i * .07, homing: true, spd: 17, target: targets[i % Math.max(1, targets.length)] || null, glow: 0xb88cff, size: 1.1, trail: FOX, life: 2.2, hitOpt: { dmg: 9, kb: [3, 6], stop: .05, shake: .15, col: FOX } });
      fx.ring(pl.x, pl.y + 1.4, 2.4, FOX, .4, true); fx.burst(pl.x, pl.y + 1.4, 20, FOX, 6, .12, .5);
    }
  }
  function doUlt() {
    if (G.gauge < 100 || G.ult || G.chain || pl.st === 'leap') return;
    G.gauge = 0; G.ult = { id: pl.cfg.ult, t: 0, n: 0, stepT: 0, phase: 0, cam: { yaw: .78, d: 11.5, ty: 2.2 }, release: false };
    pl.st = 'ult'; pl.t = 0; pl.iframe = 99; pl.rot = 0;
    const s = new DotSprite(pl.cfg.dot); s.render('g4w'); hud.cutin(pl.cfg.ultName, cropSprite(s.canvas));
    sfx.charge(); hud.flash = Math.max(hud.flash, .22);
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
        if (!pl.ground) { fx.ring(pl.x, pl.y + .2, 1.4, cfg.col, .25); fx.burst(pl.x, pl.y + .3, 10, cfg.col, 5, .1, .3); } else fx.puff(pl.x, .2, 6, [.25, .27, .4], .6, 2);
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
      const max = cfg.spd, acc = pl.ground ? cfg.acc : cfg.acc * .55;
      if (ax) { pl.vx += ax * acc * dt; pl.face = ax; } else if (pl.ground) pl.vx *= Math.exp(-14 * dt); else pl.vx *= Math.exp(-2 * dt);
      pl.vx = clamp(pl.vx, -max - (st === 'blink' ? 4 : 0), max + (st === 'blink' ? 4 : 0));
      if (st === 'blink') { pl.t += dt; if (pl.t > .11) pl.st = 'move'; }
    } else if (st === 'atk' && A) {
      pl.t += dt; const k = pl.t / A.dur, f = pl.face;
      if (pl.arcPending && pl.t >= pl.arcPending.at) {
        const a = pl.arcPending; pl.arcPending = null;
        pl.sq = 1;
        // smear: two afterimages of the strike frame trailing behind the motion
        for (let i = 1; i <= 2; i++) fx.ghost(pl.v.sprite.canvas, pl.x - f * i * .35, pl.y, f, pl.v.pivot.rotation.z, { life: .12 + i * .03, color: pl.cfg.ghost });
        for (let i = 0; i < 8; i++) fx.sparks.spawn({ x: pl.x + f * rnd(.6, 2.2), y: pl.y + a.y + rnd(-1, 1), z: rnd(-.3, .3), vx: f * rnd(2, 6), vy: rnd(-1, 2), s: rnd(.06, .11), max: rnd(.15, .3), r: cfg.col[0], g: cfg.col[1], b: cfg.col[2], drag: 4 });
        if (pl.ground) fx.puff(pl.x - f * .4, .15, 4, [.25, .27, .4], .45, 2.5);
        fx.arc(a.type, pl.x + f * (a.type === 'g3' ? 1.4 : .5), pl.y + a.y, f, { sc: a.sc, rx: A.spin ? 0 : .35, life: A.heavy ? .24 : .16, tex: A.heavy && cfg.id !== 'seolhwa' ? 'gold' : cfg.tex, flip: A.flip });
        if (a.type === 'g3') for (let i = 1; i < 4; i++) setTimeout(() => { if (pl.st === 'atk') fx.arc('g3', pl.x + pl.face * 1.4, pl.y + .5 + rnd(-.5, .7), pl.face, { sc: a.sc, rz: rnd(-.25, .25) * pl.face, life: .1, tex: cfg.tex }); }, i * 55);
      }
      if (A.lunge && pl.ground) pl.vx = f * A.lunge * Math.max(0, 1 - k * 1.6); else if (!A.air) pl.vx *= Math.exp(-10 * dt);
      if (A.air) { pl.vy = Math.max(pl.vy, A.spin ? 1 : -.5); pl.vx *= Math.exp(-6 * dt); }
      if (!pl.fxDone && pl.t >= A.hit[0]) {
        pl.fxDone = true;
        if (A.quake) {
          const qx = pl.x + f * 2; fx.ring(qx, 0, A.quake, GOLD, .45); fx.ring(qx, 0, A.quake * .6, WHITE, .3); fx.puff(qx, .3, 16, [.25, .22, .3], 1, 5);
          fx.burst(qx, .4, 26, GOLD, 12, .14, .45, { grav: 18 }); fx.flash(qx, .6, GOLD, 7);
          const bx = f > 0 ? pl.x + A.box[0] : pl.x - A.box[1], bx1 = f > 0 ? pl.x + A.box[1] : pl.x - A.box[0];
          for (const e of alive()) if (Math.abs(e.x - qx) < A.quake && e.y < 1.5 && !boxHit(e, bx, bx1, pl.y + A.box[2], pl.y + A.box[3])) hitEnemy(e, { dmg: 12, kb: [4, 8], stop: .06, heavy: true, launch: true, dir: Math.sign(e.x - pl.x) || f, shake: .2, col: GOLD });
        }
        if (A.wave) {
          sfx.fox(); spawnProj({ x: pl.x + f * 1.6, y: pl.y + 1.3, vx: f * 20, life: .55, r: 1.2, pierce: true, hitOpt: { dmg: 10, kb: [6, 3], stop: .06, shake: .15, col: FOX } });
          fx.arc('wave', pl.x + f * 1.6, pl.y + 1.3, f, { sc: 1.3, rx: 0, life: .55, tex: 'fox', vx: f * 20, grow: .4 });
        }
      }
      for (let h = 0; h < A.hit.length; h++) {
        const t0 = A.hit[h]; if (!(pl.t >= t0 && pl.hitN === h)) continue;
        const b = A.box, x0 = f > 0 ? pl.x + b[0] : pl.x - b[1], x1 = f > 0 ? pl.x + b[1] : pl.x - b[0];
        for (const e of alive()) {
          const key = e.v.mesh.id * 10 + h; if (pl.hitSet.has(key)) continue;
          if (boxHit(e, x0, x1, pl.y + b[2], pl.y + b[3])) { pl.hitSet.add(key); hitEnemy(e, { dmg: A.dmg, kb: A.kb, stop: A.stop, heavy: A.heavy, launch: A.launch, shake: A.shake, col: A.heavy && cfg.id === 'taeho' ? GOLD : cfg.col, cut: CUT[A.pose] }); }
        }
        if (pl.t >= t0 + A.act) pl.hitN = h + 1;
      }
      if (A.launch && pl.t >= A.hit[0] + .02 && pl.ground && !pl.launched) { pl.vy = 19; pl.ground = false; pl.launched = true; pl.jumps = 1; pl.airAtk = 0; }
      if (pl.t >= A.dur) { pl.lastAtkEnd = G.t; const L = cfg.combo, ci = L.indexOf(pl.atk!); pl.lastNext = !A.air && ci >= 0 && ci + 1 < L.length ? L[ci + 1] : null; pl.st = 'move'; pl.atk = null; pl.launched = false; }
    } else if (st === 'slam') { pl.t += dt; pl.vy = -36; if (Math.random() < .7) fx.burst(pl.x, pl.y + 1, 2, cfg.col, 2, .1, .25); if (pl.t > .02 && Math.random() < .5) ghostOf({ life: .18 }); }
    else if (st === 'leap') { pl.t += dt; if (Math.random() < .6) ghostOf({ life: .2 }); }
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
          fx.ring(pl.x, 0, S.r, cfg.col, .4); fx.ring(pl.x, 0, S.r * .65, WHITE, .3); fx.puff(pl.x, .3, 18, [.2, .22, .35], 1, 6); fx.burst(pl.x, .4, 30, cfg.col, 13, .13, .4, { grav: 20 });
          addShake(.4 + S.dmg / 40); hitstop(.08); sfx.hit(true); fx.flash(pl.x, .5, cfg.col, 7);
          aoe(pl.x, 0, S.r * .8, { dmg: S.dmg, kb: [4, 10], stop: .09, heavy: true, launch: true, shake: .2, hy: .8 });
        } else if (pl.st === 'leap') {
          pl.st = 'move'; pl.vx = 0; pl.iframe = .3;
          fx.ring(pl.x, 0, 7, GOLD, .5); fx.ring(pl.x, 0, 4.5, WHITE, .35); fx.puff(pl.x, .3, 26, [.25, .22, .3], 1.2, 7); fx.burst(pl.x, .5, 40, GOLD, 15, .15, .5, { grav: 18 });
          for (let i = -1; i <= 1; i++) fx.streak(pl.x + i * 1.1, 1.6, -1.1, 6, .5, i ? GOLD : WHITE, .3);
          addShake(.9); hitstop(.14); sfx.boom(); fx.flash(pl.x, .8, GOLD, 9); hud.flash = Math.max(hud.flash, .14);
          aoe(pl.x, 0, 6, { dmg: 28, kb: [7, 12], stop: .12, heavy: true, launch: true, shake: .2, col: GOLD, hy: 1 });
        } else fx.puff(pl.x, .15, 5, [.25, .27, .4], .5, 1.5);
        if (pl.st === 'atk' && A && A.air) { pl.st = 'move'; pl.atk = null; }
      }
      pl.y = 0; pl.vy = Math.max(0, pl.vy); pl.ground = true; pl.jumps = 0; pl.airBlinks = 0; pl.airAtk = 0;
    } else { pl.ground = false; if (pl.jumps === 0) pl.jumps = 1; }
    if (pl.st === 'atk' && A && A.spin) pl.rot += pl.rotV * dt; else pl.rot = 0;
    if (Math.abs(pl.vx) > 10 && Math.random() < .5) ghostOf({ life: .18 });
  }
  function updateChain(dt: number) {
    const C = G.chain; C.t += dt;
    if (C.phase === 0) {
      if (C.t >= .07) {
        C.t = 0; const e: Enemy = C.list[C.i];
        if (e && !e.dead) {
          const side = (C.i % 2 ? 1 : -1) * (e.x > pl.x ? 1 : -1); ghostOf({ life: .25 }); const ox = pl.x, oy = pl.y;
          pl.x = clamp(e.x - side * 1.3, -BOUND, BOUND); pl.y = e.y; pl.face = e.x > pl.x ? 1 : -1;
          fx.streak((ox + pl.x) / 2, (oy + pl.y) / 2 + 1.2, Math.atan2(pl.y - oy, pl.x - ox), Math.hypot(pl.x - ox, pl.y - oy) * 1.2, .25, JADE, .14);
          fx.arc(C.i % 2 ? 'g2' : 'g1', pl.x + pl.face * .5, pl.y + 1.1, pl.face, { sc: 1.3, life: .14 });
          hitEnemy(e, { dmg: 6, kb: [0, 0], stop: .02, shake: .12, dir: pl.face }); e.st = 'hurt'; e.stun = 2; e.vx = 0;
          C.bombs.push({ g: ghostOf({ bomb: true, color: 0x9ffff2 }), e }); sfx.blink();
        }
        C.i++; if (C.i >= C.list.length) { C.phase = 1; C.t = 0; }
      }
    } else if (C.phase === 1) {
      if (C.t > .26) {
        C.phase = 2; C.t = 0;
        for (const b of C.bombs) {
          b.g.bomb = false; b.g.life = b.g.max = .3; const e: Enemy = b.e, gx = b.g.m.position.x;
          fx.ring(gx, 1.2, 2.6, JADE, .35, true); fx.burst(gx, 1.2, 24, JADE, 12, .14, .45);
          if (!e.dead) hitEnemy(e, { dmg: 16, kb: [2, 11], stop: .1, heavy: true, launch: true, shake: .3, dir: Math.sign(e.x - gx) || 1 });
        }
        sfx.boom(); hud.flash = Math.max(hud.flash, .16); addShake(.6);
      }
    } else if (C.t > .15) { G.chain = null; pl.st = 'move'; pl.iframe = .3; pl.vy = 6; pl.ground = false; }
  }

  // ------------------------------------------------------------ ultimates
  const endUlt = () => { G.ult = null; pl.st = 'move'; pl.iframe = .5; pl.y = Math.max(0, pl.y); pl.ground = pl.y <= 0; hud.cutEnd(); };
  const nearest = () => { let tg: Enemy | null = null, best = 1e9; for (const e of alive()) { const d = Math.abs(e.x - pl.x); if (d < best) { best = d; tg = e; } } return tg; };
  const ULTS: Record<string, (U: any, rdt: number) => void> = {
    moon(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); } }
      else if (U.phase === 1) {
        U.stepT -= rdt;
        if (U.stepT <= 0 && U.n < 16) {
          U.stepT = .075; U.n++; const al = alive(), e = al.length ? al[U.n % al.length] : null, ox = pl.x, oy = pl.y;
          ghostOf({ life: .4 });
          if (e) { pl.x = clamp(e.x + rnd(-2.2, 2.2), -BOUND, BOUND); pl.y = Math.max(0, e.y + rnd(-.3, 1.8)); pl.face = e.x > pl.x ? 1 : -1; hitEnemy(e, { dmg: 5, kb: [0, 1.2], stop: .02, shake: .1, dir: pl.face, col: [.7, .9, 1] }); e.st = 'air'; e.vy = Math.max(1.5, e.vy * .3); e.vx *= .2; }
          else { pl.x = clamp(pl.x + rnd(-5, 5), -BOUND, BOUND); pl.y = rnd(0, 3); }
          fx.streak((ox + pl.x) / 2, (oy + pl.y) / 2 + 1.2, Math.atan2(pl.y - oy, pl.x - ox), Math.hypot(pl.x - ox, pl.y - oy) * 1.3, .3, WHITE, .2);
          fx.arc(Math.random() < .5 ? 'g1' : 'g2', pl.x + pl.face * .6, pl.y + 1.2, pl.face, { sc: 1.6, rx: rnd(-1, 1), ry: rnd(-.9, .9), rz: rnd(-1, 1), life: .2, tex: U.n % 3 ? 'jade' : 'gold' });
          fx.flash(pl.x, pl.y + 1, JADE, 4); sfx.blink();
        }
        if (U.n >= 16 && U.stepT <= 0) { U.phase = 2; U.t = 0; pl.y = 0; U.cam = { yaw: .18, d: 10, ty: 2.2 }; }
      } else if (U.phase === 2) {
        if (U.t > .45) {
          U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 16, ty: 2.3 };
          fx.arc('big', pl.x, 2.5, pl.face, { sc: 1.4, rx: .2, life: .45, tex: 'gold', grow: .3 });
          for (const e of alive()) hitEnemy(e, { dmg: 38, kb: [6, 13], stop: .18, heavy: true, launch: true, shake: .2, dir: Math.sign(e.x - pl.x) || 1, col: EMBER });
          hud.flash = .4; addShake(1.1); sfx.boom(); hitstop(.22); fx.ring(pl.x, 0, 14, [1, .8, .5], .6);
        }
      } else if (U.t > .8) endUlt();
    },
    tiger(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); sfx.roar(); fx.puff(pl.x, .3, 20, [.25, .22, .3], 1.2, 6); fx.ring(pl.x, 0, 5, GOLD, .4); } }
      else if (U.phase === 1) {
        pl.y = eOut(Math.min(1, U.t / .5)) * 7; U.cam = { yaw: -.55, d: 13, ty: 3.2 }; if (Math.random() < .7) ghostOf({ life: .3 });
        if (U.t > .65) { U.phase = 2; U.t = 0; const tg = nearest(); if (tg) { pl.face = tg.x > pl.x ? 1 : -1; pl.x = clamp(lerp(pl.x, tg.x, .6), -BOUND, BOUND); } }
      } else if (U.phase === 2) {
        pl.y -= rdt * 60; U.cam = { yaw: -.2, d: 12, ty: 2.2 }; ghostOf({ life: .25 });
        if (pl.y <= 0) {
          pl.y = 0; U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 16.5, ty: 2.6 };
          fx.ring(pl.x, 0, 16, GOLD, .6); fx.ring(pl.x, 0, 9, WHITE, .45); fx.puff(pl.x, .3, 40, [.25, .22, .3], 1.6, 10); fx.burst(pl.x, .6, 70, GOLD, 22, .18, .6, { grav: 14 });
          for (let i = -1; i <= 1; i++) fx.streak(pl.x + i * 2.6, 3, -1.05, 18, 1.1, i ? GOLD : WHITE, .5);
          for (const e of alive()) hitEnemy(e, { dmg: 58, kb: [8, 15], stop: .25, heavy: true, launch: true, shake: .3, dir: Math.sign(e.x - pl.x) || 1, col: GOLD });
          hud.flash = .4; addShake(1.3); sfx.boom(); sfx.roar(); hitstop(.25);
        }
      } else if (U.t > .9) endUlt();
    },
    nine(U, rdt) {
      if (U.phase === 0) { if (U.t > .75) { U.phase = 1; U.t = 0; hud.cutOut(); } }
      else if (U.phase === 1) {
        U.stepT -= rdt; U.cam = { yaw: lerp(.9, -.9, Math.min(1, U.t / 1.05)), d: 12, ty: 2.4 };
        if (U.stepT <= 0 && U.n < 9) {
          U.stepT = .115; U.n++; const ang = U.n * TAU / 9;
          fx.arc(U.n % 2 ? 'big' : 'spin', pl.x, pl.y + 1.6, U.n % 2 ? 1 : -1, { sc: U.n % 2 ? .55 : 2.3, rx: Math.cos(ang) * .9, ry: Math.sin(ang) * .9, rz: ang, life: .3, tex: 'fox', grow: .25 });
          fx.burst(pl.x + Math.cos(ang) * 3, 1.6 + Math.sin(ang) * 1.5, 14, FOX, 8, .14, .45); fx.flash(pl.x, 1.5, FOX, 4); sfx.swing(.8);
          for (const e of alive()) if (Math.abs(e.x - pl.x) < 10) { hitEnemy(e, { dmg: 5, kb: [0, 1.5], stop: .02, shake: .1, dir: Math.sign(e.x - pl.x) || 1, col: FOX }); e.st = 'air'; e.vy = Math.max(2, e.vy * .3); e.vx *= .2; }
        }
        if (U.n >= 9 && U.stepT <= 0) { U.phase = 2; U.t = 0; U.cam = { yaw: .25, d: 10.5, ty: 2.2 }; }
      } else if (U.phase === 2) {
        if (U.t > .4) {
          U.phase = 3; U.t = 0; U.release = true; U.cam = { yaw: 0, d: 16, ty: 2.3 };
          for (const e of alive()) { fx.ring(e.x, e.y + 1.2, 3, FOX, .45, true); fx.burst(e.x, e.y + 1.2, 30, FOX, 14, .16, .5); hitEnemy(e, { dmg: 42, kb: [6, 13], stop: .2, heavy: true, launch: true, shake: .2, dir: Math.sign(e.x - pl.x) || 1, col: FOX }); }
          fx.ring(pl.x, 0, 13, FOX, .6); hud.flash = .4; addShake(1.1); sfx.boom(); hitstop(.22);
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
      if (e.dead) { e.fade -= dt * 1.8; continue; }
      if (T.fly && e.st !== 'air' && e.st !== 'down') {
        // 원귀: hover beside the player, telegraph, then dive straight at them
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
          if (Math.random() < .5) fx.sparks.spawn({ x: e.x, y: e.y + 1.2, z: rnd(-.2, .2), vx: -e.vx * .2, vy: rnd(-.5, .5), s: .14, max: .35, r: .85, g: .8, b: 1, drag: 2 });
          if (e.t >= T.atk) { e.st = 'rec'; e.t = 0; }
        } else if (e.st === 'rec') { e.t += edt; e.vx *= Math.exp(-3 * edt); e.vy = lerp(e.vy, 4, 1 - Math.exp(-3 * edt)); if (e.t >= T.rec) { e.st = 'idle'; e.cd = rnd(1.3, 2.8); } }
        else if (e.st === 'hurt') { e.stun -= edt; e.vx *= Math.exp(-5 * edt); e.vy *= Math.exp(-5 * edt); if (e.stun <= 0) { e.st = 'idle'; e.cd = rnd(.5, 1.2); } }
        if (G.stop <= 0 || e.shk <= 0) { e.x = clamp(e.x + e.vx * edt, -BOUND - 1, BOUND + 1); e.y = clamp(e.y + e.vy * edt, .2, 7.5); }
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
      } else if (e.st === 'wind') { e.t += edt; e.vx *= Math.exp(-10 * edt); if (e.t >= T.wind) { e.st = 'atk'; e.t = 0; e.hitDone = false; e.vx = e.face * T.lunge; } }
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
            if (e.vy < -9 && !e.bounced) { e.vy = -e.vy * .38; e.bounced = true; fx.puff(e.x, .2, 8, [.25, .27, .4], .7, 2.5); addShake(.12); }
            else { e.vy = 0; e.st = 'down'; e.t = 0; e.rot = 0; fx.puff(e.x, .2, 6, [.25, .27, .4], .6, 2); }
          } else e.vy = 0;
        }
      }
    }
    for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; if (e.dead && e.fade <= 0) { disposeVisual(e.v); enemies.splice(i, 1); } }
  }
  function inkDeath(e: Enemy) {
    fx.puff(e.x, 1, 26, INK, 1.2, 4); fx.burst(e.x, 1.2, 24, SOUL, 8, .13, .6, { grav: -3 }); fx.burst(e.x, 1.2, 12, WHITE, 10, .1, .3); G.kills++;
    G.score += e.T.armor ? 400 : 100;
    if (!alive().length && !G.queue.length && G.started && !G.over) {
      slowmo(.2, .7); addShake(.3);
      if (G.wave >= WAVES.length) { G.over = true; G.active = false; releaseAll(); G.score += Math.round(pl.hp / pl.cfg.hp * 2000); hud.banner('한양 거리 돌파'); setTimeout(() => hooks.onEnd(result(true)), 2200); }
      else { hud.banner('돌파'); G.nextAt = G.t + 1.4; }
    }
  }

  // ------------------------------------------------------------ sprite posing / rendering
  // Which hand-drawn frame to show for the player's current action.
  const ARCH: Record<string, [string, string, string]> = { g1: ['g1w', 'g1s', 'g1f'], a1: ['g1w', 'g1s', 'g1f'], g2: ['g2w', 'g2s', 'g2f'], a2: ['g2w', 'g2s', 'g2f'], g3: ['g3w', 'g3s', 'g3f'], a3: ['g1w', 'g1s', 'g1f'], g4: ['g4w', 'g4s', 'g4f'], a4: ['g4w', 'g4s', 'g4f'], up: ['upw', 'ups', 'upf'] };
  let shiftX = 0;
  function playerFrame(): string {
    const st = pl.st; shiftX = 0;
    if (st === 'atk' && pl.atk) {
      const A = ATK[pl.atk], [w, s, f] = ARCH[A.pose], last = A.hit[A.hit.length - 1];
      if (pl.t < A.hit[0] * .75) { shiftX = -2; return w; }
      if (pl.t < last + .07) { shiftX = 3; return s; }
      if (pl.t < A.dur * .92) { shiftX = 1; return f; }
      return pl.ground ? 'idle0' : 'fall';
    }
    if (st === 'blink') return 'dash'; if (st === 'slam') return 'slam'; if (st === 'hurt') return 'hurt';
    if (st === 'leap') return pl.vy > 0 ? 'g4w' : 'g4s';
    if (st === 'chain') return G.chain && G.chain.phase === 0 ? (G.chain.i % 2 ? 'g2s' : 'g1s') : 'charge';
    if (st === 'ult') {
      const U = G.ult; if (!U || U.phase === 0) return 'charge';
      if (U.id === 'tiger') return U.phase === 1 ? 'g4w' : 'g4s';
      if (U.id === 'nine') return U.phase === 1 ? (U.n % 2 ? 'g2s' : 'g1s') : 'charge';
      return U.phase >= 2 ? 'charge' : (U.n % 2 ? 'g2s' : 'g3s');
    }
    if (!pl.ground) return pl.vy > 1 ? 'jump' : 'fall';
    if (Math.abs(pl.vx) > 1) return 'run' + (Math.floor(pl.runP / (Math.PI / 2)) % 4);
    return Math.floor(G.t * 1.6) % 2 ? 'idle1' : 'idle0';
  }
  /** Crop the character out of its 128px canvas for the cut-in portrait. */
  function cropSprite(src: HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = 64; c.height = 64; c.getContext('2d')!.drawImage(src, 32, 58, 64, 64, 0, 0, 64, 64); return c; }
  const chainSprite = (): Pt2[][] => pl.chains.map(ch => ch.p.map(n => ({ x: CX + pl.face * (n.x - pl.x) / PX, y: GROUND - (n.y - pl.y) / PX })));
  function renderPlayer() {
    (pl.v.sprite as DotSprite).render(playerFrame(), { chains: chainSprite(), tint: pl.flash > 0 ? [255, 80, 90, .55] : undefined, shift: [shiftX, 0] });
    // squash on wind-up, stretch on the strike, settling back over ~0.1 s
    pl.sq = lerp(pl.sq, 0, .25);
    const sq = pl.sq;
    pl.v.mesh.scale.set(pl.face * (1 + sq * .12), 1 - sq * .07, 1);
    pl.v.tex.needsUpdate = true;
    const down = G.over && pl.hp <= 0;
    if (down) { pl.y = Math.max(0, pl.y - .25); pl.v.pivY = lerp(pl.v.pivY, .45, .12); }
    place(pl.v, pl.x, pl.y, pl.face, down ? lerp(pl.v.pivot.rotation.z, pl.face * Math.PI / 2, .12) : pl.rot, down ? pl.v.pivY : PIV);
    pl.v.mesh.scale.x = pl.face * (1 + sq * .12);
    if (!down) pl.v.pivY = PIV;
    pl.flick -= 1 / 60; pl.v.mesh.visible = !(pl.flick > 0 && pl.st !== 'ult' && pl.st !== 'chain' && Math.floor(performance.now() / 40) % 2);
  }
  // Enemy poses repeat, so their frames are rendered once per (state, quantized time) and cached per enemy type.
  const frameCache = new Map<string, HTMLCanvasElement>();
  function enemyFrame(e: Enemy): { key: string; pose: Pose } {
    const L = e.type === 'dokkaebi' ? BPOSE : EPOSE, T = G.t + e.seed, q = (v: number, n: number) => Math.round(v * n) / n;
    switch (e.st) {
      case 'walk': { const ph = q(((T * 7 * (e.type === 'dokkaebi' ? .7 : 1)) % TAU) / TAU, 12) * TAU; return { key: 'w' + ph.toFixed(2), pose: L.walk(ph) }; }
      case 'wind': { const k = q(Math.min(1, e.t / (e.T.wind * .6)), 6); return { key: 'n' + k, pose: mix(L.idle(0), L.wind, eOut(k)) }; }
      case 'atk': return { key: 'a', pose: L.thrust };
      case 'rec': { const k = q(Math.min(1, e.t / e.T.rec), 6); return { key: 'r' + k, pose: mix(L.thrust, L.idle(0), k) }; }
      case 'hurt': return { key: 'h', pose: EPOSE.hurt };
      case 'air': case 'down': return { key: 'f', pose: EPOSE.air };
      default: { const t = q(T % 6.283, 4); return { key: 'i' + t.toFixed(2), pose: L.idle(t) }; }
    }
  }
  function renderEnemy(e: Enemy) {
    let tl = 0;
    if (e.st === 'wind') tl = Math.round((Math.sin(e.t * 40) * .5 + .5) * (e.t / e.T.wind) * 3);
    const dl = e.dead ? Math.round((1 - e.fade) * 3) : 0;
    const dotF = e.T.dot ? (e.st === 'wind' ? 'wind' : e.st === 'atk' ? 'swoop' : e.st === 'hurt' || e.st === 'air' || e.st === 'down' ? 'hurt' : (Math.floor(G.t * 3 + e.seed) % 2 ? 'idle1' : 'idle0')) : '';
    const { key, pose } = e.T.dot ? { key: dotF, pose: null as any } : enemyFrame(e);
    const full = `${e.type}|${key}|${e.flash > 0 ? 1 : 0}|${tl}|${dl}`;
    let cv = frameCache.get(full);
    if (!cv) {
      // a hit tints the sprite warm instead of blanking it to white
      const tint: [number, number, number, number] | undefined = e.flash > 0 ? [255, 228, 205, .55] : dl ? [10, 12, 25, .3 + dl * .2] : tl ? [255, 60, 70, tl * .18] : undefined;
      if (e.T.dot) (e.v.sprite as DotSprite).render(dotF, { tint });
      else (e.v.sprite as Sprite).render(pose, { ground: e.st !== 'air' && e.st !== 'down', air: e.st === 'air', tint });
      cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; cv.getContext('2d')!.drawImage(e.v.sprite.canvas, 0, 0);
      if (frameCache.size > 600) frameCache.delete(frameCache.keys().next().value!);
      frameCache.set(full, cv);
    }
    if (e.v.tex.image !== cv) { e.v.tex.image = cv; e.v.tex.needsUpdate = true; }
    const ox = e.shk > 0 && G.stop > 0 ? rnd(-.12, .12) : 0; let rot = e.st === 'air' ? e.rot * .6 : 0, pivY = PIV;
    if (e.st === 'down' || e.dead) { rot = e.face * Math.PI / 2; pivY = .45; }
    e.v.pivY = lerp(e.v.pivY, pivY, .35); place(e.v, e.x + ox, e.y, e.face, rot, e.v.pivY);
    e.v.mesh.visible = e.fade > 0;
    e.v.mesh.scale.y = e.dead ? Math.max(.01, e.fade) : e.spawnT > 0 ? 1 - e.spawnT / .35 * .6 : 1;
  }
  // title-screen companions
  const extras: Record<string, Visual> = {};
  function renderExtras() {
    for (const id of ORDER) {
      const v0 = extras[id];
      if (id === pl.cfg.id || G.started) { if (v0) { v0.group.visible = false; v0.sh.visible = false; } continue; }
      const v = v0 || (extras[id] = makeVisual(PLAYERS[id].def, PLAYERS[id].dot)); v.group.visible = true; v.sh.visible = true;
      const x = id === 'taeho' ? -9.6 : id === 'seolhwa' ? -2.6 : -6.2, d = PLAYERS[id].dot;
      (v.sprite as DotSprite).render(Math.floor(G.t * 1.6 + x) % 2 ? 'idle1' : 'idle0', { chains: d.chains.map(c => restChain(c, (v.sprite as DotSprite).last?.A[c.anchor])) }); v.tex.needsUpdate = true; place(v, x, 0, 1);
    }
  }

  function restChain(c: { n: number; seg: number; rest: number; grav: number }, a?: Pt2): Pt2[] {
    if (!a) return []; const out = [{ x: a.x, y: a.y }], L = c.seg / PX;
    for (let i = 1; i < c.n; i++) { const ang = c.rest + Math.sin(i * .8 + G.t * 2) * .12 + (c.grav > 0 ? -i * .1 : i * .05); const q = out[i - 1]; out.push({ x: q.x - Math.cos(ang) * L, y: q.y + Math.sin(ang) * L }); }
    return out;
  }

  // ------------------------------------------------------------ camera
  let camX = 0, camY = 2.3, camD = 15;
  function updateCamera(rdt: number) {
    let tx = pl.x + pl.face * 1.4 + pl.vx * .12, ty = 2.5 + pl.y * .45, td = G.combo > 8 ? 13.4 : 14.8, yawT = 0;
    if (G.chain) td = 12.5;
    if (G.ult) { const c = G.ult.cam; yawT = c.yaw; td = c.d; ty = c.ty + pl.y * .3; }
    if (!G.started) { yawT = Math.sin(performance.now() / 3800) * .3; td = 14.2; tx = -3.4; ty = 2.4; }
    if (G.intro > 0) { yawT = 1.05 * eIn(G.intro); td = 15 + G.intro * 6; G.intro = Math.max(0, G.intro - rdt * .6); }
    if (G.perfectT > 0) td -= 1.2;
    camX = lerp(camX, tx, 1 - Math.exp(-6 * rdt)); camY = lerp(camY, ty, 1 - Math.exp(-5 * rdt)); camD = lerp(camD, td, 1 - Math.exp(-4 * rdt));
    view.yaw = lerp(view.yaw, yawT, 1 - Math.exp(-(G.ult ? 5 : 3) * rdt));
    camera.position.set(camX + Math.sin(view.yaw) * camD, camY + 1.6, Math.cos(view.yaw) * camD); camera.lookAt(camX, camY - .25, 0);
    const sh = G.shake * G.shake; if (sh > 0) { camera.position.x += rnd(-1, 1) * sh * .6; camera.position.y += rnd(-1, 1) * sh * .45; camera.rotateZ(rnd(-1, 1) * sh * .03); }
    G.shake = Math.max(0, G.shake - rdt * 2.4);
  }

  // ------------------------------------------------------------ loop
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); post.setSize(w, h, DPR); camera.aspect = w / h; camera.updateProjectionMatrix();
    fxc.width = Math.round(w * DPR); fxc.height = Math.round(h * DPR); fx.setPointScale(h * DPR * 1.6);
  }
  new ResizeObserver(resize).observe(stage); resize();
  let last = performance.now(), visible = true;
  function frame(now: number) {
    requestAnimationFrame(frame); if (!visible) { last = now; return; }
    const rdt = G.paused ? 0 : Math.min(.05, (now - last) / 1000); last = now;
    if (G.tsHold > 0) G.tsHold -= rdt; else G.ts = lerp(G.ts, 1, 1 - Math.exp(-5 * rdt));
    let dt = rdt * G.ts; const stopped = G.stop > 0; if (stopped) { G.stop -= rdt; dt = 0; }
    G.t += dt;
    if (G.started) {
      if (G.ult) { G.ult.t += stopped ? 0 : rdt; ULTS[G.ult.id](G.ult, stopped ? 0 : rdt); }
      if (!G.over) { updatePlayer(dt); G.runTime += rdt; }
      processQueue();
      if (G.nextAt && G.t >= G.nextAt) { G.nextAt = 0; nextWave(); }
    }
    pl.runP += Math.abs(pl.vx) * dt * (pl.cfg.id === 'taeho' ? 1 : 1.2);
    // physics chains: hair, cape, tail, bead strings
    const S = pl.v.sprite.last;
    if (S) {
      const sd = Math.max(dt, rdt * .15);
      for (const ch of pl.chains) {
        const s = ch.s, a = S.A[s.anchor], pts = ch.p; if (!a) continue;
        pts[0].x = pl.x + pl.face * (a.x - CX) * PX; pts[0].y = pl.y + (GROUND - a.y) * PX;
        for (let i = 1; i < pts.length; i++) {
          const n = pts[i], vx = (n.x - n.px) * .86, vy = (n.y - n.py) * .86; n.px = n.x; n.py = n.y;
          n.x += vx + (-pl.face * .9 - .4 + Math.sin(G.t * 7 + i) * .6) * sd * sd * 6; n.y += vy + (s.grav + Math.sin(G.t * 9 + i * .7) * 2.2) * sd * sd * 6;
        }
        for (let it = 0; it < 3; it++) for (let i = 1; i < pts.length; i++) { const a2 = pts[i - 1], b2 = pts[i], dx = b2.x - a2.x, dy = b2.y - a2.y, d = Math.hypot(dx, dy) || 1e-4, k = s.seg / d; b2.x = a2.x + dx * k; b2.y = a2.y + dy * k; }
      }
    }
    updateEnemies(dt); updProjs(dt);
    fx.update(rdt, dt, stopped, G.ts, G.t, now, camX);
    world.update(now, rdt, camX, view.yaw);
    renderPlayer(); enemies.forEach(e => renderEnemy(e)); renderExtras();
    updateCamera(rdt);
    post.hd.uniforms.sat.value = G.perfectT > 0 ? .55 : 1;
    post.render();
    hud.overlay(rdt, camera, {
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
    let id: number | null = null, ox = 0, oy = 0; const R = 50;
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
      if (d > R) { ox += dx * (1 - R / d) * .6; oy += dy * (1 - R / d) * .6; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; dx = e.clientX - r.left - ox; dy = e.clientY - r.top - oy; }
      const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      set('right', dx > 14); set('left', dx < -14); set('up', dy < -28); set('down', dy > 28);
    });
    joy.addEventListener('pointerup', e => { if (e.pointerId === id) end(); });
    joy.addEventListener('pointercancel', e => { if (e.pointerId === id) end(); });
    joy.addEventListener('lostpointercapture', e => { if (e.pointerId === id) end(); });
  }

  function clearField() {
    for (const e of enemies) disposeVisual(e.v); enemies.length = 0;
    for (const p of projs) if (p.m) fx.dropGlow(p.m); projs.length = 0;
    G.queue.length = 0; G.nextAt = 0;
  }
  function attract() {
    clearField();
    spawnEnemy('grunt', 2.5); spawnEnemy('grunt', 6); spawnEnemy('grunt', 9.5); spawnEnemy('dokkaebi', 13.5);
    for (const e of enemies) { e.spawnT = 0; e.face = -1; }
  }
  /** Start chapter 1 with the chosen hero. */
  function newRun(id: string) {
    initAudio(); clearField();
    Object.assign(G, { started: true, active: true, paused: false, over: false, wave: 0, kills: 0, score: 0, maxCombo: 0, runTime: 0, gauge: 0, combo: 0, comboT: 0, ult: null, chain: null, intro: 1, ts: 1, tsHold: 0, perfectT: 0 });
    hud.combo(0); hud.vignette(false); hud.cutEnd();
    if (id !== pl.cfg.id) { pl.cfg = PLAYERS[id]; setDot(pl.v, pl.cfg.dot); hud.setAccent(pl.cfg.accent, pl.cfg.def.name); onCharChange(id); }
    Object.assign(pl, { x: -6, y: 0, vx: 0, vy: 0, face: 1, ground: true, st: 'move', atk: null, hp: pl.cfg.hp, iframe: 1, flick: 0, blinkCd: 0, specCd: 0, rot: 0 });
    buildChains(); releaseAll(); G.nextAt = G.t + 2.4; stage.focus({ preventScroll: true });
  }
  function toTitle() { Object.assign(G, { started: false, active: false, paused: false, over: false, ult: null, chain: null }); hud.combo(0); hud.cutEnd(); hud.vignette(false); pl.x = -6; pl.y = 0; pl.vx = 0; pl.st = 'move'; pl.face = 1; attract(); }
  function setPaused(p: boolean) { G.paused = p; G.active = !p && G.started && !G.over; releaseAll(); if (!p) stage.focus({ preventScroll: true }); }

  attract();
  hud.setAccent(pl.cfg.accent, pl.cfg.def.name);
  requestAnimationFrame(frame);
  const api = { G, pl, enemies, newRun, toTitle, setPaused, setChar: (id: string) => setChar(id), waves: WAVES.length, debugEnd: (c: boolean) => hooks.onEnd(result(c)), spawn: (t: string, x: number) => spawnEnemy(t, x), fx };
  (window as any).__janyeong = api;
  return api;
}
