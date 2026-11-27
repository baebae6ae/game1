import { CHARS, PX } from '../art/characters';
import { EPOSE, BPOSE, Pose } from '../art/rig';
import { Sprite } from '../art/sprite';
import { stillFrame } from '../art/dot';
import { PLAYERS, ORDER } from '../game/data';

/** Cut the character out of its 128px working canvas (sprites stand on row 119). */
function crop(src: HTMLCanvasElement, w = 64, h = 68, label = '') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(src, 64 - w / 2, 120 - h, w, h, 0, 0, w, h);
  c.setAttribute('role', 'img'); if (label) c.setAttribute('aria-label', label); return c;
}
const heroFrame = (id: string, f: string, phase = 0, label = '') => crop(stillFrame(PLAYERS[id].dot, f, PX, phase), 64, 68, label);
function foeFrame(id: string, p: Pose, label: string) { const s = new Sprite(CHARS[id]); s.render(p, { ground: true }); return crop(s.canvas, 64, 68, label); }

/** Character picker under the stage. */
export function buildRoster(host: HTMLElement, onPick: (id: string) => void) {
  ORDER.forEach((id, i) => {
    const c = PLAYERS[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.dataset.id = id; b.style.setProperty('--c', c.accent);
    b.setAttribute('aria-pressed', String(id === 'gangrim'));
    b.appendChild(crop(stillFrame(c.dot, 'idle0', PX), 40, 48, c.def.name));
    b.insertAdjacentHTML('beforeend', `<b>${c.def.name}<small>${c.def.en}</small></b><span>${c.role}</span><kbd>${i + 1}</kbd>`);
    b.addEventListener('click', () => onPick(id));
    host.appendChild(b);
  });
}
export function markRoster(host: HTMLElement, id: string) { host.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id))); }

/** Character and enemy sheets in the dossier, drawn with the same sprites as the game. */
export function buildSheets(chars: HTMLElement, foes: HTMLElement) {
  const SPECIAL: Record<string, string> = { taeho: 'g4w', gangrim: 'dash', seolhwa: 'g2s' };
  ORDER.forEach(id => {
    const c = PLAYERS[id];
    const card = document.createElement('article'); card.className = 'char'; card.style.setProperty('--c', c.accent);
    const poses = document.createElement('div'); poses.className = 'poses';
    ['idle0', 'run1', 'g1s', SPECIAL[id]].forEach((f, i) => poses.appendChild(heroFrame(id, f, i, `${c.def.name} ${['대기', '이동', '공격', '특수'][i]} 포즈`)));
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
    f.poses.forEach((p, i) => poses.appendChild(foeFrame(f.id, p, `${d.name} 포즈 ${i + 1}`)));
    const info = document.createElement('div'); info.className = 'info'; info.innerHTML = `<b>${d.name}<small>${d.en}</small></b><span class="role">${f.role}</span><p>${f.desc}</p>`;
    card.append(poses, info); foes.appendChild(card);
  }
}
