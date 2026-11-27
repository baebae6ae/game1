import { PX } from '../art/characters';
import { stillFrame } from '../art/dot';
import { PLAYERS, ORDER } from '../game/data';
import type { RunResult } from '../game/game';

export type Screen = 'title' | 'story' | 'select' | 'chapter' | 'play' | 'pause' | 'help' | 'result';

/** Cut the character out of its 128px working canvas (sprites stand on row 119). */
export function crop(src: HTMLCanvasElement, w = 64, h = 68) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(src, 64 - w / 2, 120 - h, w, h, 0, 0, w, h); return c;
}

export const PROLOGUE = [
  '조선, 한양.\n백 년에 한 번, 이승과 저승의 경계가 얇아지는 월식의 밤.',
  '그 밤, 누군가 저승문을 열었다.',
  '망자와 요괴가 거리로 쏟아졌고\n세 사람은 소중한 사람을 잃었다.',
  '태호는 동생을.\n강림은 함께 걷던 선배를.\n설화는… 언니를.',
  '잃은 것을 되찾으려면\n문까지 가야 한다.',
];

const RANK = (s: number) => (s >= 8000 ? 'S' : s >= 6500 ? 'A' : s >= 5000 ? 'B' : 'C');
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

type Best = { score: number; rank: string; char: string };
export function loadBest(): Best | null { try { const v = localStorage.getItem('janyeong.best'); return v ? JSON.parse(v) : null; } catch { return null; } }
function saveBest(b: Best) { try { localStorage.setItem('janyeong.best', JSON.stringify(b)); } catch { /* storage unavailable */ } }

/** Character cards for the select screen; frames swap for a breathing idle. */
export function buildCards(host: HTMLElement, onPick: (id: string) => void, onConfirm: (id: string) => void) {
  const anim: { cv: HTMLCanvasElement; frames: HTMLCanvasElement[] }[] = [];
  ORDER.forEach((id, i) => {
    const c = PLAYERS[id];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.id = id; b.style.setProperty('--c', c.accent);
    const pic = document.createElement('div'); pic.className = 'pic';
    const frames = ['idle0', 'idle1', 'g1s'].map((f, k) => crop(stillFrame(c.dot, f, PX, k)));
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 68; cv.getContext('2d')!.drawImage(frames[0], 0, 0);
    pic.appendChild(cv); b.appendChild(pic); anim.push({ cv, frames });
    const stats = Object.entries(c.stats).map(([k, v]) => `<span>${k}</span><i style="--v:${v}%"></i>`).join('');
    b.insertAdjacentHTML('beforeend', `<kbd>${i + 1}</kbd><b>${c.def.name}<small>${c.def.en}</small></b><span class="role">${c.role}</span><p>${c.desc.split('. ').slice(-2).join('. ')}</p><div class="stats">${stats}</div>`);
    b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') onConfirm(id); else onPick(id); });
    host.appendChild(b);
  });
  let tick = 0;
  setInterval(() => {
    tick++; host.querySelectorAll<HTMLElement>('.card').forEach((b, i) => {
      const sel = b.getAttribute('aria-pressed') === 'true', f = sel && tick % 6 === 5 ? 2 : tick % 2;
      const x = anim[i].cv.getContext('2d')!; x.clearRect(0, 0, 64, 68); x.drawImage(anim[i].frames[f], 0, 0);
    });
  }, 420);
}
export function markCards(host: HTMLElement, id: string) { host.querySelectorAll('.card').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id))); }

export function showResult(r: RunResult) {
  const $ = (id: string) => document.getElementById(id)!;
  const rank = r.cleared ? RANK(r.score) : '—';
  $('resTitle').textContent = r.cleared ? '한양 거리 돌파' : '쓰러졌다';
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
  return `최고 기록 ${b.score.toLocaleString('ko-KR')} · ${b.rank} · ${PLAYERS[b.char]?.def.name ?? ''}`;
}
