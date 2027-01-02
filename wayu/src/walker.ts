// The walker: a small scholar in a white 도포 and a horsehair 갓 (painted in ink, see sumi.ts), the figure who always
// crosses the bridge in a landscape painting. Walks, sits, and rows the little boat on the lake.
import * as THREE from 'three';
import { floorY, walkable, floatable, WATER_Y, SPOT, groundY } from './terrain';
import { blockers, boatMesh } from './world';
import { damp, angDiff, clamp, TAU } from './util';
import { inkFigure, Hand } from './sumi';

/** robe and sash colours a walker can wear (others on the highland each pick one) */
export const ROBES = [0xeeeae0, 0xd9e4e0, 0xe6dcc6, 0xdde2ea, 0xe8dade, 0xdfe6d2];
export const SASHES = [0x6d7f9a, 0x8a4a3c, 0x4f6f5a, 0x6a5a7a, 0x9a7a3a, 0x3f4a5a];
/** how high above the feet the head, the name tag and a speech bubble sit */
export const FIG = { head: .95, tag: 1.42, bubble: 1.56, sitDrop: .28, cam: .66 };
/** ty: the 쉼 유형 (0..11) whose clothes to wear, or -1 / undefined for the plain white 도포 and 갓. plain: my own, with the
 *  red belt (others are told apart by the colour of theirs). shade: only here as a painting (see shades.ts) */
export type Look = { robe: number; sash: number; ty?: number; plain?: boolean; shade?: boolean };
/** me: drawn with more care than the others (on phones, where everyone is small, as often but no finer) */
export function figure(look: Look = { robe: 0, sash: 0 }, me = false) {
  return inkFigure({ ty: look.ty, shade: look.shade, ...(look.plain ? {} : { robe: ROBES[look.robe % ROBES.length], sash: SASHES[look.sash % SASHES.length] }) }, me && !matchMedia('(pointer:coarse)').matches, me);
}
export type Act = 'look' | 'tea' | 'zither' | 'poem' | 'book' | 'nap';
export const ACTS: Act[] = ['look', 'tea', 'zither', 'poem', 'book', 'nap'];
export type Mode = 'walk' | 'sit' | 'boat';
export type Emote = 'bow' | 'wave' | 'nod';
export type Figure = ReturnType<typeof figure>;
/** everything a figure's pose depends on: the walker's own state, or what the network says about someone else */
export type PoseState = { pos: THREE.Vector3; yaw: number; mode: Mode; act: Act; vel: number; phase: number; sitK: number; napK: number; eatT: number; emote: Emote | null; emoteT: number };
export const EMOTE_TIME = 1.8;

/** set a figure's pose: walking, sitting and its pastimes, a nap, eating, and the greetings (읍, a wave, a nod) */
export function pose(f: Figure, s: PoseState, dt: number, t: number) {
  const act = s.mode === 'sit' ? s.act : null; s.eatT = Math.max(0, s.eatT - dt); s.emoteT = Math.max(0, s.emoteT - dt); if (!s.emoteT) s.emote = null;
  // where the hands are (right, up, forward), when they are not just hanging from the shoulders
  let left: Hand = null, right: Hand = null, headX = 0, headY = 0, bow = 0; const sip = (t % 7) < 1.8;
  if (s.mode === 'boat') { const k = Math.sin(s.phase * 2.2) * .07; left = [-.12, .60, .25 + k]; right = [.12, .60, .25 + k]; bow = .08 + k * .6; }
  else if (act === 'look') { left = [-.035, .60, .20]; right = [.035, .60, .20]; headY = Math.sin(t * .25) * .35; }
  else if (act === 'tea') { right = sip ? [.05, .90, .23] : [.09, .66, .24]; left = sip ? [-.05, .88, .21] : [-.07, .63, .22]; headX = sip ? -.06 : .08; }
  else if (act === 'zither') { right = [.20 + Math.sin(t * 5.3) * .045, .63, .36]; left = [-.20 + Math.sin(t * 2.1) * .03, .63, .36]; headX = .14; }
  else if (act === 'book') { right = [.13, .70, .30]; left = [-.13, .70, .30]; headX = .2; }
  else if (act === 'poem') { right = [.10 + Math.sin(t * 2.6) * .05, .60, .42]; left = [-.14, .55, .26]; headX = .24; bow = .16; }
  else if (act === 'nap') { right = [.05, .62, .16]; left = [-.05, .60, .16]; }
  if (s.eatT > 0) { right = [.0, .87 + Math.sin(t * 14) * .012, .21]; headX = -.04 + Math.sin(t * 14) * .03; }
  if (s.emote) {
    const k = Math.sin(Math.min(1, (EMOTE_TIME - s.emoteT) / EMOTE_TIME) * Math.PI);   // in and out
    if (s.emote === 'bow') { left = [-.03, .74, .25]; right = [.03, .74, .25]; bow = .75 * k * (s.mode === 'sit' ? .6 : 1); }   // 읍: hands joined before the chest, a deep bow
    else if (s.emote === 'wave') right = [.40 + Math.sin(t * 9) * .05, .96, .20];
    else headX = .42 * Math.max(0, Math.sin((EMOTE_TIME - s.emoteT) * 7));
  }
  s.napK = damp(s.napK, act === 'nap' ? 1 : 0, 3, dt); if (s.napK < .004) s.napK = 0;
  f.cup.visible = act === 'tea' && !s.emote; f.brush.visible = act === 'poem'; f.food.visible = s.eatT > 0;
  f.zither.visible = act === 'zither'; f.book.visible = act === 'book'; f.paper.visible = act === 'poem'; f.tray.visible = act === 'tea';
  f.move({ pos: s.pos, yaw: s.yaw, vel: s.mode === 'walk' ? s.vel : 0, phase: s.mode === 'walk' ? s.phase : 0, sit: s.sitK, nap: s.napK, bow, free: s.emote === 'bow' || s.emote === 'wave', busy: !!right && act !== 'look', headX, headY, left, right, afloat: s.mode === 'boat' }, dt, t);
}

export function buildWalker(scene: THREE.Scene, look: Look) {
  let f = figure({ ...look, plain: true }, true); scene.add(f.root);
  const boat = boatMesh(); scene.add(boat);
  const home = { x: SPOT.boat.x, z: SPOT.boat.z };
  // find water for the mooring: step toward the lake until it floats
  for (let i = 0; i < 40 && !floatable(home.x, home.z); i++) home.z += .5;
  boat.position.set(home.x, WATER_Y, home.z); boat.rotation.y = -Math.PI / 2;
  const s = {
    pos: new THREE.Vector3(2, 0, 40), yaw: Math.PI, vel: 0, mode: 'walk' as Mode, act: 'look' as Act, eatT: 0, napK: 0, emote: null as Emote | null, emoteT: 0, running: false, slowFor: 0, phase: 0, sitK: 0, step: 0,
    boatYaw: Math.PI / 2, boatV: 0, boatTurn: 0,
  };
  const out = { stepped: false, surface: 'earth' as 'earth' | 'wood' | 'water' | 'stone' };
  // what stands in the way is looked up by where it is (there are thousands of trees), in squares of 8 m
  const cells = new Map<number, typeof blockers>(); let sorted = 0;
  function around(x: number, z: number) {
    for (; sorted < blockers.length; sorted++) { const b = blockers[sorted], r = b.r + 2; for (let j = Math.floor((b.z - r) / 8); j <= Math.floor((b.z + r) / 8); j++) for (let i = Math.floor((b.x - r) / 8); i <= Math.floor((b.x + r) / 8); i++) { const k = j * 1000 + i, c = cells.get(k); if (c) c.push(b); else cells.set(k, [b]); } }
    return cells.get(Math.floor(z / 8) * 1000 + Math.floor(x / 8)) || [];
  }
  function resolve(x: number, z: number) {
    for (let it = 0; it < 2; it++) for (const b of around(x, z)) {
      const dx = x - b.x, dz = z - b.z, rr = b.r + .3, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; x += dx * k; z += dz * k; }
    }
    return [x, z];
  }
  return {
    s, boat, get root() { return f.root; },
    /** move with a camera-relative input (ix right, iz forward), returns footstep info */
    update(dt: number, ix: number, iz: number, run: boolean, camYaw: number, t: number) {
      out.stepped = false;
      const mag = Math.min(1, Math.hypot(ix, iz));
      if (s.mode === 'boat') {
        // A/D turn, W/S row; the boat glides on and slows by itself
        s.boatTurn = damp(s.boatTurn, -ix * .9, 4, dt); s.boatYaw += s.boatTurn * dt;
        s.boatV = damp(s.boatV, iz * 2.6, iz ? 1.2 : .5, dt);
        const nx = boat.position.x + Math.sin(s.boatYaw) * s.boatV * dt, nz = boat.position.z + Math.cos(s.boatYaw) * s.boatV * dt;
        if (floatable(nx, nz)) { boat.position.x = nx; boat.position.z = nz; } else s.boatV *= -.3;
        boat.position.y = WATER_Y + Math.sin(t * 1.3) * .03; boat.rotation.set(Math.sin(t * 1.1) * .03, s.boatYaw - Math.PI / 2, Math.sin(t * .9) * .025);
        s.pos.set(boat.position.x, boat.position.y + .05, boat.position.z); s.yaw = s.boatYaw; s.sitK = damp(s.sitK, 1, 5, dt);
        s.running = false; s.phase += Math.abs(s.boatV) * dt;
      } else if (s.mode === 'sit') {
        s.sitK = damp(s.sitK, 1, 4, dt); s.vel = 0; s.running = false;
      } else {
        s.sitK = damp(s.sitK, 0, 6, dt);
        const sp = mag * (run ? 4.6 : 2.1);
        s.vel = damp(s.vel, sp, 8, dt); s.running = run && mag > .3;
        if (mag > .05) {
          const want = camYaw + Math.PI - Math.atan2(ix, iz);
          s.yaw += angDiff(s.yaw, want) * Math.min(1, dt * 9);
        }
        if (s.vel > .02) {
          const dx = Math.sin(s.yaw) * s.vel * dt, dz = Math.cos(s.yaw) * s.vel * dt;
          let [x, z] = resolve(s.pos.x + dx, s.pos.z + dz);
          if (!walkable(x, z)) { if (walkable(s.pos.x + dx, s.pos.z)) { x = s.pos.x + dx; z = s.pos.z; } else if (walkable(s.pos.x, s.pos.z + dz)) { x = s.pos.x; z = s.pos.z + dz; } else { x = s.pos.x; z = s.pos.z; } }
          s.pos.x = x; s.pos.z = z;
          const before = Math.floor(s.phase / Math.PI); s.phase += s.vel * dt * 3.1; if (Math.floor(s.phase / Math.PI) !== before) out.stepped = true;
        }
        s.pos.y = damp(s.pos.y, floorY(s.pos.x, s.pos.z), 14, dt);
        const g = groundY(s.pos.x, s.pos.z);
        out.surface = s.pos.y > g + .3 ? 'wood' : g < WATER_Y + .25 ? 'water' : 'earth';
      }
      pose(f, s, dt, t);
      if (s.mode !== 'boat') { boat.position.y = WATER_Y + Math.sin(t * 1.3) * .03; boat.rotation.x = Math.sin(t * 1.1) * .03; }
      return out;
    },
    sit(a: Act = 'look') { if (s.mode === 'walk' || s.mode === 'sit') { s.mode = 'sit'; s.act = a; } },
    /** change clothes (after the 쉼 유형 test): the figure is rebuilt in place */
    setLook(l: Look) { const old = f; f = figure({ ...l, plain: true }, true); scene.add(f.root); f.root.position.copy(old.root.position); f.root.rotation.copy(old.root.rotation); scene.remove(old.root); },
    greet(e: Emote) { s.emote = e; s.emoteT = EMOTE_TIME; },
    eat(col: number) { f.setFood(col); s.eatT = 2.4; },
    stand() { if (s.mode === 'sit') s.mode = 'walk'; },
    /** can a walker standing here step away in a few directions? (guards a remembered spot that has become a trap) */
    free(x: number, z: number) {
      let n = 0;
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, [nx, nz] = resolve(x + Math.sin(a) * 1.2, z + Math.cos(a) * 1.2); if (walkable(nx, nz) && Math.hypot(nx - x, nz - z) > .6) n++; }
      return n >= 3;
    },
    nearBoat() { return s.mode === 'walk' && Math.hypot(s.pos.x - boat.position.x, s.pos.z - boat.position.z) < 3.4; },
    board() { s.mode = 'boat'; s.boatYaw = boat.rotation.y + Math.PI / 2; s.boatV = 0; },
    /** step ashore onto the nearest walkable ground */
    land() {
      for (let r = 1.5; r < 6; r += .5) for (let a = 0; a < TAU; a += TAU / 16) {
        const x = boat.position.x + Math.sin(a) * r, z = boat.position.z + Math.cos(a) * r;
        if (walkable(x, z)) { s.mode = 'walk'; s.pos.set(x, floorY(x, z), z); s.yaw = a; return true; }
      }
      return false;
    },
  };
}
export type Walker = ReturnType<typeof buildWalker>;
