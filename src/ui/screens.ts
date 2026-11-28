import { PLAYERS, ORDER, CHAPTERS, Upgrade } from '../game/data';
import type { RunResult } from '../game/game';
import { drawHero } from '../ink/portrait';
import type { HeroId } from '../ink/heroes';

export type Screen = 'title' | 'story' | 'select' | 'chapter' | 'play' | 'pause' | 'help' | 'result' | 'upgrade';

export const PROLOGUE = [
  '조선, 한양.\n백 년에 한 번, 이승과 저승의 경계가 얇아지는 월식의 밤.',
  '그 밤, 누군가 저승문을 열었다.',
  '망자와 요괴가 거리로 쏟아졌고\n세 사람은 소중한 사람을 잃었다.',
  '태호는 동생을.\n강림은 함께 걷던 선배를.\n설화는… 언니를.',
  '잃은 것을 되찾으려면\n문까지 가야 한다.',
];

const RANK = (s: number) => (s >= 26000 ? 'S' : s >= 20000 ? 'A' : s >= 14000 ? 'B' : 'C');
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

type Best = { score: number; rank: string; char: string };
export function loadBest(): Best | null { try { const v = localStorage.getItem('janyeong.best'); return v ? JSON.parse(v) : null; } catch { return null; } }
function saveBest(b: Best) { try { localStorage.setItem('janyeong.best', JSON.stringify(b)); } catch { /* storage unavailable */ } }

/** Character cards for the select screen; portraits breathe, and the chosen one strikes now and then. */
export function buildCards(host: HTMLElement, onPick: (id: string) => void, onConfirm: (id: string) => void) {
  const pics: HTMLCanvasElement[] = [];
  ORDER.forEach((id, i) => {
    const c = PLAYERS[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.id = id; b.style.setProperty('--c', c.accent);
    const pic = document.createElement('div'); pic.className = 'pic';
    const cv = document.createElement('canvas'); cv.width = 300; cv.height = 300; drawHero(cv, id as HeroId, 'idle', 0, true);
    pic.appendChild(cv); b.appendChild(pic); pics.push(cv);
    const stats = Object.entries(c.stats).map(([k, v]) => `<span>${k}</span><i style="--v:${v}%"></i>`).join('');
    b.insertAdjacentHTML('beforeend', `<kbd>${i + 1}</kbd><b>${c.name}<small>${c.en}</small></b><span class="role">${c.role}</span><p>${c.desc.split('. ').slice(-2).join('. ')}</p><p class="trait">${c.trait.split(' — ')[0]} · ${c.trait.split(' — ')[1]}</p><div class="stats">${stats}</div>`);
    b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') onConfirm(id); else onPick(id); });
    host.appendChild(b);
  });
  let t = 0;
  setInterval(() => {
    if (!host.offsetParent) return; t += 1 / 15;
    host.querySelectorAll<HTMLElement>('.card').forEach((b, i) => {
      const sel = b.getAttribute('aria-pressed') === 'true', beat = (t * .5) % 3;
      drawHero(pics[i], ORDER[i] as HeroId, sel && beat > 2.4 ? (beat > 2.6 ? 'g1s' : 'g1w') : 'idle', t + i);
    });
  }, 66);
}
/** Per-hero move list with tabs (조작법 screen). */
export function buildMoves(host: HTMLElement) {
  const tabs = document.createElement('div'); tabs.className = 'mv-tabs'; tabs.setAttribute('role', 'tablist');
  const body = document.createElement('div'); body.className = 'mv-body';
  const show = (id: string) => {
    const c = PLAYERS[id]; host.style.setProperty('--c', c.accent);
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.id === id)));
    body.innerHTML = `<p class="mv-trait">${c.trait}</p><ul>${c.moves.map(([k, n, d]) => `<li><kbd>${k}</kbd><b>${n}</b><span>${d}</span></li>`).join('')}</ul>`;
  };
  ORDER.forEach(id => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.setAttribute('role', 'tab'); b.textContent = PLAYERS[id].name; b.addEventListener('click', () => show(id)); tabs.appendChild(b); });
  host.append(tabs, body); show(ORDER[1]);
  return show;
}
export function markCards(host: HTMLElement, id: string) { host.querySelectorAll('.card').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id))); }

export function showResult(r: RunResult) {
  const $ = (id: string) => document.getElementById(id)!;
  const rank = r.cleared ? RANK(r.score) : '—', ch = CHAPTERS[r.chapter - 1] || CHAPTERS[0];
  $('resKicker').textContent = `제${ch.n}장 · ${ch.title}`;
  $('resTitle').textContent = r.cleared ? '대숲을 지나다' : '쓰러졌다';
  $('resRank').textContent = rank;
  $('resScore').textContent = r.score.toLocaleString('ko-KR');
  $('resCombo').textContent = String(r.maxCombo);
  $('resKills').textContent = String(r.kills);
  $('resTime').textContent = mmss(r.time);
  const best = loadBest();
  let note = r.cleared ? '저승문은 아직 열려 있다. 이야기는 계속된다…' : '잃은 것을 되찾으려면 다시 일어서야 한다.';
  if (r.cleared && (!best || r.score > best.score)) { saveBest({ score: r.score, rank, char: r.char }); note = '최고 기록 · ' + note; }
  $('resNote').textContent = note;
}
export function bestLine() {
  const b = loadBest(); if (!b) return '';
  return `최고 기록 ${b.score.toLocaleString('ko-KR')} · ${b.rank} · ${PLAYERS[b.char]?.name ?? ''}`;
}

/** The 수련 screen: three cards, pick one. */
export function showUpgrades(host: HTMLElement, list: Upgrade[], onPick: (id: string) => void) {
  host.innerHTML = '';
  list.forEach((u, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'up';
    b.innerHTML = `<i>${i + 1}</i><b>${u.name}</b><span>${u.desc}</span>`;
    b.addEventListener('click', () => onPick(u.id)); host.appendChild(b);
  });
  (host.firstElementChild as HTMLElement)?.focus({ preventScroll: true });
}
