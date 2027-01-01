// 와유 without 3D: the title, the 쉼 유형 test with its result, sharing, and the pictures and reading further down the
// title page. Only walking needs the 3D highland. Uses the same saved records as the game (wayu.v2, wayu.look).
import { readInvite, inviteLink, runQuiz, dropQuiz, showResult, resultPicture, share, savePicture, showInvite, cleanName, Pair } from './quiz';
import { TYPES, WType, NICK_A, NICK_B } from './types';
import { encode, decode, answersOf } from './scroll';
import { showAd, titleAds } from './ads';
import { $ } from './util';

const read = (k: string): any => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const write = (k: string, v: object) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
const save = read('wayu.v2'), look = read('wayu.look'), app = $('#app'), invite = readInvite();
if (!/^[a-z0-9]{6}$/.test(save.code || '')) save.code = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
const pick = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? v as number : Math.floor(Math.random() * n);
look.na = pick(look.na, NICK_A.length); look.nb = pick(look.nb, NICK_B.length);
write('wayu.v2', save); write('wayu.look', look);

const paintOf = (t: WType) => decode(save.paint) || answersOf(t);
let shown: WType | null = null, pair: Pair | null = null, toastT = 0;
const mine = (): WType | undefined => TYPES[save.type];
const go = (s: 'title' | 'quiz' | 'result') => { if (s !== 'title' && app.dataset.screen === 'title') history.pushState({ in: 1 }, ''); app.dataset.screen = s; if (s === 'result') showAd('adResult'); };
const toast = (t: string) => { $('#toastK').textContent = ''; $('#toastT').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => $('#toast').classList.remove('on'), 2600); };

app.classList.add('flat');
$('#flatNote').hidden = false;
function labels() {
  if (!invite?.type || mine()) $('#quizBtn').textContent = mine() ? '내 쉼 유형 보기' : '나는 어떻게 쉬는 사람일까?';
  $('#startBtn').textContent = '풍경 둘러보기';
}
labels(); titleAds();
if (invite) showInvite(invite, mine() || null);
const nameBox = $('#myName') as HTMLInputElement; nameBox.value = cleanName(save.name || '');
nameBox.addEventListener('change', () => { save.name = nameBox.value = cleanName(nameBox.value); write('wayu.v2', save); });

function result(t: WType) {
  shown = t; pair = showResult(t, invite, paintOf(t));
  $('#enterBtn').textContent = '풍경 둘러보기'; go('result');
}
function quiz() { go('quiz'); runQuiz((t, a) => { save.type = t.id; save.paint = encode(a); write('wayu.v2', save); labels(); if (invite) showInvite(invite, t); result(t); }); }
function lookAround() { go('title'); $('#home').scrollIntoView({ behavior: 'smooth' }); }
function toTitle() { dropQuiz(); $('#keep').hidden = true; go('title'); $('#sTitle').scrollTop = 0; }
addEventListener('popstate', () => { if (app.dataset.screen !== 'title') toTitle(); });

document.addEventListener('click', e => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (a === 'quiz') { const t = mine(); if (t) result(t); else quiz(); }
  else if (a === 'retake') quiz();
  else if (a === 'home') { if (history.state?.in) history.back(); else toTitle(); }
  else if (a === 'start' || a === 'enter') lookAround();
  else if (a === 'saveCard' && shown) resultPicture(shown, paintOf(shown), pair, invite).then(savePicture).catch(() => toast('그림을 저장하지 못했어요'));
  else if (a === 'shareType' && shown) {
    const url = inviteLink(invite ? invite.code : save.code, shown.id, look.na, look.nb, cleanName(nameBox.value), encode(paintOf(shown)));
    void share(url).then(r => { if (r === 'copied') toast('링크를 복사했어요. 벗에게 붙여 보내세요'); });
  }
});
