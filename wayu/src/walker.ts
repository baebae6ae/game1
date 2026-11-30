// The walker: a small scholar in a white 도포 and a horsehair 갓, leaning on a staff, the figure who always
// crosses the bridge in a landscape painting. Walks, sits, and rows the little boat on the lake.
import * as THREE from 'three';
import { floorY, walkable, floatable, WATER_Y, SPOT, groundY } from './terrain';
import { blockers, boatMesh } from './world';
import { damp, angDiff, clamp, TAU } from './util';

const lam = (c: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }

function figure() {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head);
  const robe = lam(0xeeeae0), sash = lam(0x6d7f9a), skin = lam(0xe0c4a0), hat = lam(0x15141a, { transparent: true, opacity: .9 }), wood = lam(0x5a3e2a);
  const prof = [[.001, 0], [.36, 0], [.33, .3], [.27, .7], [.22, 1.05], [.24, 1.18], [.2, 1.3], [.08, 1.36], [.001, 1.37]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(new THREE.LatheGeometry(prof, 14), robe, body);
  mesh(new THREE.CylinderGeometry(.235, .235, .07, 14), sash, body, 0, 1.02, 0);
  // sleeves hang wide, as 도포 sleeves do
  const sleeve = new THREE.CylinderGeometry(.08, .17, .6, 8);
  const armL = mesh(sleeve, robe, body, -.27, .93, 0), armR = mesh(sleeve, robe, body, .27, .93, .02); armL.rotation.z = -.18; armR.rotation.z = .25;
  head.position.y = 1.36;
  mesh(new THREE.CylinderGeometry(.06, .07, .08, 8), skin, head, 0, .03, 0);
  mesh(new THREE.SphereGeometry(.13, 14, 10), skin, head, 0, .17, 0).scale.set(1, 1.08, 1);
  mesh(new THREE.ConeGeometry(.05, .12, 6), lam(0x2a2626), head, 0, .03, .1).rotation.x = Math.PI;   // beard
  mesh(new THREE.CylinderGeometry(.4, .4, .012, 28), hat, head, 0, .27, 0);
  mesh(new THREE.CylinderGeometry(.1, .12, .19, 16), hat, head, 0, .36, 0);
  const staff = new THREE.Group(); staff.position.set(.38, .72, .12); body.add(staff);
  mesh(new THREE.CylinderGeometry(.018, .024, 1.55, 6), wood, staff, 0, 0, 0);
  mesh(new THREE.SphereGeometry(.04, 6, 5), wood, staff, 0, .78, 0);
  return { root, body, head, armL, armR, staff };
}

export type Mode = 'walk' | 'sit' | 'boat';

export function buildWalker(scene: THREE.Scene) {
  const f = figure(); scene.add(f.root);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.45, 20), new THREE.MeshBasicMaterial({ color: 0x1b1820, transparent: true, opacity: .18, depthWrite: false })); blob.rotation.x = -Math.PI / 2; scene.add(blob);
  const boat = boatMesh(); scene.add(boat);
  const home = { x: SPOT.boat.x, z: SPOT.boat.z };
  // find water for the mooring: step toward the lake until it floats
  for (let i = 0; i < 40 && !floatable(home.x, home.z); i++) home.z += .5;
  boat.position.set(home.x, WATER_Y, home.z); boat.rotation.y = -Math.PI / 2;
  const s = {
    pos: new THREE.Vector3(2, 0, 40), yaw: Math.PI, vel: 0, mode: 'walk' as Mode, running: false, slowFor: 0, phase: 0, sitK: 0, step: 0,
    boatYaw: Math.PI / 2, boatV: 0, boatTurn: 0,
  };
  const out = { stepped: false, surface: 'earth' as 'earth' | 'wood' | 'water' | 'stone' };
  function resolve(x: number, z: number) {
    for (let it = 0; it < 2; it++) for (const b of blockers) {
      const dx = x - b.x, dz = z - b.z, rr = b.r + .3, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; x += dx * k; z += dz * k; }
    }
    return [x, z];
  }
  return {
    s, boat, root: f.root,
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
      // pose
      const walkK = s.mode === 'walk' ? clamp(s.vel / 2.1, 0, 1.6) : 0, sw = Math.sin(s.phase);
      f.root.position.copy(s.pos); f.root.rotation.y = s.yaw;
      f.body.position.y = Math.abs(Math.cos(s.phase)) * .045 * walkK - s.sitK * .02;
      f.body.scale.set(1 + s.sitK * .32, 1 - s.sitK * .44, 1 + s.sitK * .32);
      f.head.scale.set(1 / (1 + s.sitK * .32), 1 / (1 - s.sitK * .44), 1 / (1 + s.sitK * .32));
      f.body.rotation.z = sw * .03 * walkK; f.body.rotation.x = .04 * walkK + (s.mode === 'boat' ? Math.sin(s.phase * 3) * .08 : 0);
      f.armL.rotation.x = -sw * .35 * walkK; f.armR.rotation.x = sw * .15 * walkK;
      f.staff.visible = s.mode !== 'boat'; f.staff.rotation.x = -sw * .25 * walkK - .1; f.staff.position.y = .72 - s.sitK * .5; f.staff.rotation.z = s.sitK * 1.2;
      f.head.rotation.y = s.mode === 'sit' ? Math.sin(t * .25) * .35 : 0;
      blob.position.set(s.pos.x, (s.mode === 'boat' ? WATER_Y : floorY(s.pos.x, s.pos.z)) + .03, s.pos.z); blob.visible = s.mode !== 'boat';
      if (s.mode !== 'boat') { boat.position.y = WATER_Y + Math.sin(t * 1.3) * .03; boat.rotation.x = Math.sin(t * 1.1) * .03; }
      return out;
    },
    sit() { if (s.mode === 'walk') s.mode = 'sit'; },
    stand() { if (s.mode === 'sit') s.mode = 'walk'; },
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
