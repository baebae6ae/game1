import { CHARS } from '../art/characters';
import { CPOSE } from '../art/charPoses';
import { AP, POSE, EPOSE, BPOSE, Pose } from '../art/rig';
import { Sprite } from '../art/sprite';
import { PLAYERS, ORDER } from '../game/data';

function spriteCanvas(id: string, p: Pose, o: { glow?: boolean; phase?: number } = {}, label = '') {
  const s = new Sprite(CHARS[id]); s.render(p, { ground: true, glow: o.glow, phase: o.phase });
  const cv = s.canvas; cv.setAttribute('role', 'img'); if (label) cv.setAttribute('aria-label', label); return cv;
}

/** Character picker under the stage. */
export function buildRoster(host: HTMLElement, onPick: (id: string) => void) {
  ORDER.forEach((id, i) => {
    const c = PLAYERS[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.dataset.id = id; b.style.setProperty('--c', c.accent);
    b.setAttribute('aria-pressed', String(id === 'gangrim'));
    b.appendChild(spriteCanvas(id, CPOSE[id].idle(0), {}, c.def.name));
    b.insertAdjacentHTML('beforeend', `<b>${c.def.name}<small>${c.def.en}</small></b><span>${c.role}</span><kbd>${i + 1}</kbd>`);
    b.addEventListener('click', () => onPick(id));
    host.appendChild(b);
  });
}
export function markRoster(host: HTMLElement, id: string) { host.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id))); }

/** Character and enemy sheets in the dossier, drawn with the same renderer as the game. */
export function buildSheets(chars: HTMLElement, foes: HTMLElement) {
  const SPECIAL: Record<string, Pose> = { taeho: AP.g4.w, gangrim: POSE.blink, seolhwa: AP.g2.s };
  ORDER.forEach(id => {
    const c = PLAYERS[id], cp = CPOSE[id];
    const card = document.createElement('article'); card.className = 'char'; card.style.setProperty('--c', c.accent);
    const poses = document.createElement('div'); poses.className = 'poses';
    [cp.idle(0), cp.run(1.2), AP.g1.s, SPECIAL[id]].forEach((p, i) => poses.appendChild(spriteCanvas(id, p, { glow: i === 2, phase: i }, `${c.def.name} ${['대기', '이동', '공격', '특수'][i]} 포즈`)));
    const stats = Object.entries(c.stats).map(([k, v]) => `<span>${k}</span><i style="--v:${v}%"></i>`).join('');
    const info = document.createElement('div'); info.className = 'info';
    info.innerHTML = `<b>${c.def.name}<small>${c.def.en}</small></b><span class="role">${c.role} · 체력 ${c.hp}</span><p>${c.desc}</p><div class="stats">${stats}</div><div class="sw">${c.sw.map(s => `<i style="background:${s}"></i>`).join('')}</div>`;
    card.append(poses, info); chars.appendChild(card);
  });
  const F = [
    { id: 'grunt', role: '일반 적 · 망자 창병', c: '#ff5468', desc: '하회탈에 전립을 쓴 저승의 병사. 탈 안에서 보랏빛 혼불이 타오릅니다. 찌르기 전에 붉게 깜빡이며 ! 로 예고합니다.', poses: [EPOSE.idle(0), EPOSE.walk(1), EPOSE.wind, EPOSE.thrust] },
    { id: 'dokkaebi', role: '중형 적 · 슈퍼아머', c: '#ffc24a', desc: '뿔 달린 거구와 징 박힌 방망이. 약공격에는 경직되지 않아 강공격, 띄우기, 특수기로 무너뜨려야 합니다.', poses: [BPOSE.idle(0), BPOSE.walk(1), BPOSE.wind, BPOSE.thrust] },
  ];
  for (const f of F) {
    const d = CHARS[f.id], card = document.createElement('article'); card.className = 'char'; card.style.setProperty('--c', f.c);
    const poses = document.createElement('div'); poses.className = 'poses';
    f.poses.forEach((p, i) => poses.appendChild(spriteCanvas(f.id, p, {}, `${d.name} 포즈 ${i + 1}`)));
    const info = document.createElement('div'); info.className = 'info'; info.innerHTML = `<b>${d.name}<small>${d.en}</small></b><span class="role">${f.role}</span><p>${f.desc}</p>`;
    card.append(poses, info); foes.appendChild(card);
  }
}
