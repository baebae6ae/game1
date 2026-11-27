import './style.css';
import { buildRoster, buildSheets, markRoster } from './ui/sheets';
import { setMuted, muted } from './core/audio';

const stage = document.getElementById('stage')!;
const roster = document.getElementById('roster')!;
buildSheets(document.getElementById('chars')!, document.getElementById('foes')!);

let game: { setChar(id: string): void; start(): void } | null = null;
buildRoster(roster, id => { if (game) { game.setChar(id); game.start(); } });

const muteBtn = document.getElementById('mute')!;
muteBtn.addEventListener('click', e => { e.stopPropagation(); setMuted(!muted); muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON'; });

// Load the 3D game lazily so the page (and the character sheets) appear immediately.
import('./game/game').then(({ startGame }) => {
  try {
    game = startGame(stage, id => markRoster(roster, id));
  } catch (err) {
    console.error(err);
    document.getElementById('startMsg')!.textContent = '이 기기에서 WebGL을 사용할 수 없어 게임을 실행할 수 없습니다.';
    (document.getElementById('startBtn') as HTMLElement).hidden = true;
  }
});
