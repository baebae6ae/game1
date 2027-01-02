// Work that can wait: the far parts of the land, the shadows and the reflections are made a little at a time while the
// walk goes on, never more than a few thousandths of a second in one frame, so that arriving is quick and nothing stutters.
import * as THREE from 'three';
type Job = Generator<void, void, void>;
const jobs: { g: Job; near: () => number }[] = [];
/** near: how soon it is wanted (smaller first); asked again whenever a job is picked up */
export function grow(g: Job, near: () => number = () => 0) { jobs.push({ g, near }); }
let cur: { g: Job; near: () => number } | null = null;
export function growTick(ms: number) {
  const t = performance.now();
  while (performance.now() - t < ms) {
    if (!cur) { if (!jobs.length) return; let b = 0; for (let i = 1, d = jobs[0].near(); i < jobs.length; i++) { const e = jobs[i].near(); if (e < d) { d = e; b = i; } } cur = jobs.splice(b, 1)[0]; }
    let done = true; try { done = !!cur.g.next().done; } catch (e) { console.error('와유:', e); } if (done) cur = null;
  }
}
/** all of it, now (for pictures and checks) */
export function growAll() { while (jobs.length || cur) growTick(1e3); }
export const growing = () => jobs.length + (cur ? 1 : 0);

/** something that never moves: its place is worked out once, not every frame */
export function still<T extends THREE.Object3D>(o: T): T { o.updateMatrix(); o.matrixWorld.copy(o.matrix); o.matrixAutoUpdate = false; o.updateMatrixWorld = () => {}; return o; }
/** something often out of sight: while it is, it and all it holds are left alone */
export function asleep<T extends THREE.Object3D>(root: T): T { root.traverse(o => { o.updateMatrixWorld = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; }); return root; }
