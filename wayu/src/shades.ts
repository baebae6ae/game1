// 먹그림 벗: friends are seldom on the highland at the same hour, so each one I know is also here as a painting: a
// small figure in washes of ink, sitting where they last sat (or where their type likes to be) and doing what they did.
// It is never taken for the friend themself: it has no colour, does not walk, and its label says when they were here.
import * as THREE from 'three';
import { figure, pose, Figure, PoseState, Act, FIG } from './walker';
import { place2d } from './net';

export type Shade = { key: string; na: number; nb: number; ty: number; nick: string; note: string; act: Act; x: number; y: number; z: number; yaw: number };
type Live = { d: Shade; fig: Figure; st: PoseState; tag: HTMLElement; blob: THREE.Mesh };

/** the same figure with its colours washed out to ink on paper */
function inked(ty: number) {
  const f = figure({ robe: 0, sash: 0, ty }), done = new Map<THREE.Material, THREE.Material>();
  f.root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return;
    let w = done.get(m.material);
    if (!w) {
      const src = m.material as THREE.MeshLambertMaterial; const c = src.clone();
      const l = src.color.r * .3 + src.color.g * .59 + src.color.b * .11, g = .16 + .74 * Math.sqrt(Math.min(1, l));
      c.color.setRGB(g, g * .985, g * .95); c.emissive?.setRGB(.05, .05, .048);
      w = c; done.set(m.material, w);
    }
    m.material = w as THREE.Material;
  });
  return { f, mats: [...done.values()] };
}

export function buildShades(scene: THREE.Scene) {
  const live = new Map<string, Live & { mats: THREE.Material[] }>(), layer = document.getElementById('bubbles')!;
  const blobGeo = new THREE.CircleGeometry(.5, 20), blobMat = new THREE.MeshBasicMaterial({ color: 0x1b1820, transparent: true, opacity: .16, depthWrite: false });
  const v = new THREE.Vector3();
  function remove(key: string) {
    const s = live.get(key); if (!s) return;
    scene.remove(s.fig.root); scene.remove(s.blob); s.tag.remove(); s.mats.forEach(m => m.dispose()); live.delete(key);
  }
  return {
    /** show exactly these */
    set(list: Shade[]) {
      const keep = new Set(list.map(d => d.key));
      for (const k of [...live.keys()]) if (!keep.has(k) || live.get(k)!.d.ty !== list.find(d => d.key === k)!.ty) remove(k);
      for (const d of list) {
        let s = live.get(d.key);
        if (!s) {
          const { f, mats } = inked(d.ty); scene.add(f.root);
          const blob = new THREE.Mesh(blobGeo, blobMat); blob.rotation.x = -Math.PI / 2; scene.add(blob);
          const tag = document.createElement('div'); tag.className = 'nametag shade'; tag.innerHTML = '<b></b><small></small>'; layer.appendChild(tag);
          s = { d, fig: f, mats, blob, tag, st: { pos: new THREE.Vector3(), yaw: d.yaw, mode: 'sit', act: d.act, vel: 0, phase: 0, sitK: 1, napK: d.act === 'nap' ? 1 : 0, eatT: 0, emote: null, emoteT: 0 } };
          live.set(d.key, s);
        }
        s.d = d; s.st.pos.set(d.x, d.y, d.z); s.st.yaw = d.yaw; s.st.act = d.act; s.blob.position.set(d.x, d.y + .03, d.z);
        s.tag.querySelector('b')!.textContent = `${d.nick} 님의 먹그림`; s.tag.querySelector('small')!.textContent = d.note;
      }
    },
    /** beside: whom I am sitting with (no label over them then).
     *  A slow breath, as if the painting were still wet: poses move at a third of the usual pace */
    update(dt: number, t: number, camera: THREE.Camera, w: number, h: number, show: boolean, beside = '') {
      for (const s of live.values()) {
        const dist = s.st.pos.distanceTo(camera.position), on = show && dist < 160;
        s.fig.root.visible = s.blob.visible = on;
        if (on) pose(s.fig, s.st, dt, t * .33 + s.d.x);
        s.tag.classList.toggle('on', on && dist < 26 && s.d.key !== beside);
        place2d(s.tag, v.copy(s.st.pos).setY(s.st.pos.y + FIG.tag - FIG.sitDrop + .34), camera, w, h);
      }
    },
    get(na: number, nb: number) { return live.get(`${na}.${nb}`)?.d || null; },
    list: () => [...live.values()].map(s => s.d),
    near(p: { x: number; z: number }, reach = 2.6) { let best: Shade | null = null, bd = reach; for (const { d } of live.values()) { const k = Math.hypot(d.x - p.x, d.z - p.z); if (k < bd) { bd = k; best = d; } } return best ? { shade: best, d: bd } : null; },
  };
}
