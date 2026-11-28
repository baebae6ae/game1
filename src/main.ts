import './style.css';
import { setMuted, muted, initAudio, sfx, music } from './core/audio';
import { PROLOGUE, Screen, buildCards, markCards, showResult, bestLine, showUpgrades, buildMoves } from './ui/screens';
import { ORDER, CHAPTERS } from './game/data';
import type { RunResult } from './game/game';
import { artMode, setArt } from './ink/sprites';

const app = document.getElementById('app')!;
const stage = document.getElementById('stage')!;
const cards = document.getElementById('cards')!;
let screen: Screen = 'title', back: Screen = 'title', pick = 'gangrim', storyI = 0, chapterTO = 0;
let game: { newRun(id: string): void; startChapter(i: number): void; upgradeChoices(): any[]; applyUpgrade(id: string): void; toTitle(): void; setPaused(p: boolean): void; result(c: boolean): RunResult } | null = null;
let lines = PROLOGUE, afterStory: () => void = () => toSelect(), nextChapter = 0;

function go(s: Screen) {
  screen = s; app.dataset.screen = s;
  if (s === 'title' || s === 'select') music.play('title'); else if (s === 'story' || s === 'upgrade') music.play('calm');
  if (s === 'title') document.getElementById('best')!.textContent = bestLine();
  const first = app.querySelector<HTMLElement>(`.s-${s} .menu button, .s-${s} .go`);
  if (first && s !== 'select') first.focus({ preventScroll: true });
}
function story(i: number) {
  storyI = i; if (i >= lines.length) { afterStory(); return; }
  const el = document.getElementById('storyLine')!; el.textContent = lines[i]; el.style.whiteSpace = 'pre-line';
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}
function toSelect() { go('select'); markCards(cards, pick); (cards.querySelector(`[data-id="${pick}"]`) as HTMLElement)?.focus({ preventScroll: true }); }
function chapterCard(i: number) {
  const c = CHAPTERS[i]; document.getElementById('chK')!.textContent = `제${c.n}장`; document.getElementById('chT')!.textContent = c.title; document.getElementById('chS')!.textContent = c.sub;
  go('chapter'); sfx.charge(); clearTimeout(chapterTO);
  chapterTO = window.setTimeout(() => { if (screen === 'chapter') go('play'); }, 2300);
}
function launch() {
  if (!game) return; clearTimeout(chapterTO);
  game.newRun(pick); chapterCard(0);
}
/** After a boss: the chapter's closing lines, then 수련, then the next chapter (or the final result). */
function chapterClear(n: number, last: boolean) {
  lines = CHAPTERS[n - 1].outro; nextChapter = n;
  afterStory = () => {
    lines = PROLOGUE; afterStory = () => toSelect();
    if (last) { showResult(game!.result(true)); go('result'); return; }
    showUpgrades(document.getElementById('ups')!, game!.upgradeChoices(), id => { game!.applyUpgrade(id); sfx.perfect(); game!.startChapter(nextChapter); chapterCard(nextChapter); });
    go('upgrade');
  };
  go('story'); story(0);
}
function pause() { if (screen !== 'play' && screen !== 'chapter') return; game?.setPaused(true); go('pause'); }
function resume() { game?.setPaused(false); go('play'); }
function toTitle() { game?.setPaused(false); game?.toTitle(); go('title'); }

const artLabel = () => (artMode() === 'dot' ? '캐릭터 그림 · 도트' : '캐릭터 그림 · 수묵');
document.getElementById('artBtn')!.textContent = artLabel();
const showMoves = buildMoves(document.getElementById('moves')!); let movesId = 'gangrim';
buildCards(cards, id => { pick = id; markCards(cards, id); sfx.blink(); }, id => { pick = id; launch(); });

app.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b) return;
  initAudio(); const a = b.dataset.act;
  if (a === 'story') { lines = PROLOGUE; afterStory = () => toSelect(); go('story'); story(0); }
  else if (a === 'help') { back = screen; movesId = (game as any)?.pl?.cfg?.id || pick || movesId; showMoves(movesId); go('help'); }
  else if (a === 'close') go(back);
  else if (a === 'art') { setArt(artMode() === 'dot' ? 'ink' : 'dot'); b.textContent = artLabel(); (game as any)?.refreshHeroes(); }
  else if (a === 'sound') { setMuted(!muted); b.textContent = muted ? '소리 꺼짐' : '소리 켜짐'; }
  else if (a === 'skip') afterStory();
  else if (a === 'back') go('title');
  else if (a === 'go') launch();
  else if (a === 'resume') resume();
  else if (a === 'restart' || a === 'retry') { game?.setPaused(false); launch(); }
  else if (a === 'select') { game?.setPaused(false); game?.toTitle(); toSelect(); }
  else if (a === 'title') toTitle();
});
document.getElementById('sStory')!.addEventListener('click', e => { if (!(e.target as HTMLElement).closest('[data-act]')) story(storyI + 1); });

window.addEventListener('keydown', e => {
  if (screen === 'upgrade' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { e.preventDefault(); (document.querySelectorAll<HTMLElement>('#ups .up')[+e.code.slice(5) - 1])?.click(); return; }
  if (screen === 'story') { if (e.code === 'Escape') afterStory(); else if (['Enter', 'Space', 'KeyZ'].includes(e.code)) { e.preventDefault(); story(storyI + 1); } return; }
  if (screen === 'select') {
    const i = ORDER.indexOf(pick);
    if (['ArrowLeft', 'KeyA'].includes(e.code)) { pick = ORDER[(i + 2) % 3]; markCards(cards, pick); }
    else if (['ArrowRight', 'KeyS'].includes(e.code)) { pick = ORDER[(i + 1) % 3]; markCards(cards, pick); }
    else if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { pick = ORDER[+e.code.slice(5) - 1]; markCards(cards, pick); }
    else if (['Enter', 'KeyZ', 'Space'].includes(e.code)) { e.preventDefault(); launch(); return; }
    else if (e.code === 'Escape') go('title');
    else return;
    (cards.querySelector(`[data-id="${pick}"]`) as HTMLElement)?.focus({ preventScroll: true }); return;
  }
  if (screen === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); resume(); return; }
  if (screen === 'help' && e.code === 'Escape') { go(back); return; }
  if (screen === 'help' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { const i = ORDER.indexOf(movesId); movesId = ORDER[(i + (e.code === 'ArrowLeft' ? 2 : 1)) % 3]; showMoves(movesId); return; }
  if (screen === 'upgrade' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyS'].includes(e.code)) {
    const b = [...document.querySelectorAll<HTMLElement>('#ups .up')], i = b.indexOf(document.activeElement as HTMLElement), d = ['ArrowLeft', 'KeyA'].includes(e.code) ? -1 : 1;
    b[(i + d + b.length) % b.length]?.focus(); e.preventDefault(); return;
  }
  if (['title', 'pause', 'help', 'result'].includes(screen) && ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
    const btns = [...app.querySelectorAll<HTMLElement>(`.s-${screen} .menu button`)]; if (!btns.length) return;
    const i = btns.indexOf(document.activeElement as HTMLElement), d = ['ArrowUp', 'KeyW'].includes(e.code) ? -1 : 1;
    btns[(i + d + btns.length) % btns.length].focus(); e.preventDefault();
  }
});

// no page zoom on phones: pinch, double-tap and the long-press menu are all off
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false } as any);
document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if ((e as any).scale !== undefined && (e as any).scale !== 1) e.preventDefault(); }, { passive: false });
let lastTap = 0;
document.addEventListener('touchend', e => { const t = performance.now(); if (t - lastTap < 320 && !(e.target as HTMLElement).closest('button')) e.preventDefault(); lastTap = t; }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());

go('title');
import('./game/game').then(({ startGame }) => {
  try {
    game = startGame(stage, {
      onCharChange: id => { pick = id; },
      onEnd: r => { showResult(r); go('result'); },
      onChapterClear: chapterClear,
      onPauseRequest: pause,
    });
  } catch (err) {
    console.error(err);
    document.querySelector('.s-title .menu')!.innerHTML = '<p>이 기기에서 WebGL을 사용할 수 없어 게임을 실행할 수 없습니다.</p>';
  }
});
