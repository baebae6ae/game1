import { CHARS } from '../art/characters';
import { CPOSE } from '../art/charPoses';
import { AP, POSE, EPOSE, BPOSE } from '../art/rig';
import { Sprite } from '../art/sprite';
const out = document.getElementById('out')!;
const big = new URLSearchParams(location.search).has('big');
const rows: [string, any[]][] = [
  ['gangrim', [CPOSE.gangrim.idle(0), CPOSE.gangrim.run(1.2), AP.g1.s, POSE.blink, AP.g4.w]],
  ['seolhwa', [CPOSE.seolhwa.idle(0), CPOSE.seolhwa.run(1.2), AP.g1.s, AP.g2.s, AP.g4.w]],
  ['taeho', [CPOSE.taeho.idle(0), CPOSE.taeho.run(1.2), AP.g1.s, AP.g4.w, AP.up.s]],
  ['grunt', [EPOSE.idle(0), EPOSE.walk(1), EPOSE.wind, EPOSE.thrust, EPOSE.hurt]],
  ['dokkaebi', [BPOSE.idle(0), BPOSE.walk(1), BPOSE.wind, BPOSE.thrust, EPOSE.hurt]],
];
if (big) document.body.classList.add('big');
for (const [id, poses] of rows) {
  const r = document.createElement('div'); r.className = 'row';
  (big ? poses.slice(0, 1) : poses).forEach((p, i) => { const s = new Sprite(CHARS[id], undefined, 1); s.render(p, { ground: true, glow: i === 2, phase: i }); r.appendChild(s.canvas); });
  out.appendChild(r);
}
(window as any).__ready = true;
