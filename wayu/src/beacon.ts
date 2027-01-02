// When someone sits in a pavilion it lights up for everyone: a red lantern glows under the eaves, and smoke from a little
// tea brazier rises through the roof and drifts with the wind, tall enough to be seen from across the highland.
import * as THREE from 'three';
import { PAVS } from './terrain';
import { glowArt, snowArt } from './paint';
import { tex } from './mats';
import { damp, smooth } from './util';
import { asleep } from './grow';

const SMOKE = 22;
export function buildBeacons(scene: THREE.Scene) {
  const glowTex = tex(glowArt(255, 170, 110)), puffTex = tex(snowArt());
  const lanternM = () => new THREE.MeshLambertMaterial({ color: 0xb8322a, emissive: 0x000000 });
  const beacons = PAVS.map(pv => {
    const g = new THREE.Group(); g.position.set(pv.x, pv.y, pv.z); scene.add(g);
    // the lantern hangs from the roof's centre on a cord
    const lm = lanternM(), lantern = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .34, 12), lm); lantern.position.y = 2.35; g.add(lantern);
    const caps: THREE.Mesh[] = []; for (const y of [2.16, 2.54]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .04, 12), new THREE.MeshLambertMaterial({ color: 0x2f3f6a })); cap.position.y = y; g.add(cap); caps.push(cap); }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .4, 4), new THREE.MeshLambertMaterial({ color: 0x2a2420 })); cord.position.y = 2.72; g.add(cord);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.position.y = 2.35; g.add(glow);
    // a small brazier on the floor where the tea is kept warm
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(.2, .15, .22, 10), new THREE.MeshLambertMaterial({ color: 0x3a3430 })); brazier.position.set(0, .11, 0); g.add(brazier);
    const smoke = Array.from({ length: SMOKE }, (_, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, color: 0xd8d4cc }));
      sp.userData.ph = i / SMOKE; g.add(sp); return sp;
    });
    for (const o of [lantern, brazier, cord, ...caps]) o.visible = false;
    asleep(g); return { pv, g, caps, lantern, lm, glow, brazier, cord, smoke, k: 0 };
  });
  const dir = new THREE.Vector2();
  return {
    /** sitters: everyone sitting (others and me); light: daylight 0..1; night: 0..1; wind: 0..1; eye: the camera */
    update(dt: number, t: number, sitters: THREE.Vector3Like[], light: number, night: number, wind: number, eye: THREE.Vector3Like) {
      dir.set(Math.cos(t * .05), Math.sin(t * .05)).multiplyScalar(.6 + wind * 2.4);
      for (const b of beacons) {
        const lit = sitters.some(s => Math.hypot(s.x - b.pv.x, s.z - b.pv.z) < b.pv.r + .6);
        b.k = damp(b.k, lit ? 1 : 0, lit ? 1.2 : .35, dt);    // lights up quickly, fades out slowly
        const on = b.k > .01; b.g.visible = on; if (!on) continue;
        b.lantern.visible = b.brazier.visible = b.cord.visible = on; for (const c of b.caps) c.visible = on;
        b.lm.emissive.setRGB(.75 * b.k, .25 * b.k, .12 * b.k);
        b.lantern.rotation.z = Math.sin(t * 1.3 + b.pv.x) * .05 * (1 + wind);
        const gm = b.glow.material as THREE.SpriteMaterial; gm.opacity = b.k * (.45 + night * .55); b.glow.scale.setScalar((1.2 + night * 5.5) * (.95 + Math.sin(t * 7 + b.pv.z) * .05));
        b.glow.visible = on;
        // the plume is a sign for those far off; from close by it would only be a dark bar across the sky
        const far = smooth(16, 40, Math.hypot(eye.x - b.pv.x, eye.z - b.pv.z)), smoking = on && far > .01;
        for (const sp of b.smoke) {
          sp.visible = smoking;
          if (!smoking) continue;
          // each puff rises from the brazier, swelling and thinning, leaning with the wind
          const k = (t * .06 + sp.userData.ph) % 1, h = .4 + k * 22;
          sp.position.set(dir.x * k * k * 7 + Math.sin(t * .6 + sp.userData.ph * 9) * .4 * k, h, dir.y * k * k * 7);
          sp.scale.setScalar(.8 + k * 8);
          const m = sp.material as THREE.SpriteMaterial; m.opacity = b.k * far * Math.sin(Math.min(1, k * 1.15) * Math.PI) * .9 * (h < 3 ? .5 : 1);
          // an ink-grey plume: dark enough to read against a paper sky, paler as it thins out
          // ink-dark against a day sky, pale and lit from below against a night sky
          const day = (.16 + k * .3) * (.6 + light * .4), nite = .62 + k * .15, v = day + (nite - day) * night; m.color.setRGB(v, v * .96 * (1 - night * .1), v * .92 * (1 - night * .18));
        }
      }
    },
  };
}
