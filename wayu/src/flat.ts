// 와유 without 3D: the title, the 산수 유형 test with its result, sharing, and the pictures and reading further down the
// title page. Only walking needs the 3D highland. Uses the same saved records as the game (wayu.v2, wayu.look).
import { readInvite, inviteLink, runQuiz, showResult, composeCard, share, savePicture, callName, cleanName, Pair } from './quiz';
import { TYPES, WType, NICK_A, NICK_B } from './types';
import { showAd, titleAds } from './ads';
import { $ } from './util';

const read = (k: string): any => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const write = (k: string, v: object) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
const save = read('wayu.v2'), look = read('wayu.look'), app = $('#app'), invite = readInvite();
if (!/^[a-z0-9]{6}$/.test(save.code || '')) save.code = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
const pick = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? v as number : Math.floor(Math.random() * n);
look.na = pick(look.na, NICK_A.length); look.nb = pick(look.nb, NICK_B.length);
write('wayu.v2', save); write('wayu.look', look);

let shown: WType | null = null, pair: Pair | null = null, toastT = 0;
const mine = (): WType | undefined => TYPES[save.type];
const go = (s: 'title' | 'quiz' | 'result') => { app.dataset.screen = s; if (s === 'result') showAd('adResult'); };
const toast = (t: string) => { $('#toastK').textContent = ''; $('#toastT').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => $('#toast').classList.remove('on'), 2600); };

app.classList.add('flat');
$('#flatNote').hidden = false;
function labels() {
  $('#quizBtn').textContent = mine() ? (invite ? '벗과 나의 궁합 보기' : '나의 산수 유형 보기') : '나의 산수 유형 알아보기';
  $('#startBtn').textContent = '풍경 둘러보기';
}
labels(); titleAds();
if (invite) {
  $('#invite').hidden = false; $('#inviteName').textContent = callName(invite); $('.titleBtns').classList.add('invited');
  $('#inviteHow').textContent = mine() ? `나는 「${mine()!.name}」. 바로 궁합을 볼 수 있어요` : '먼저 나의 산수 유형을 알아보세요';
}
const nameBox = $('#myName') as HTMLInputElement; nameBox.value = cleanName(save.name || '');
nameBox.addEventListener('change', () => { save.name = nameBox.value = cleanName(nameBox.value); write('wayu.v2', save); });

function result(t: WType) {
  shown = t; pair = showResult(t, invite);
  $('.s-result').style.backgroundImage = `url(./home/${t.season}.jpg)`;
  $('#enterBtn').textContent = '풍경 둘러보기'; go('result');
}
function quiz() { go('quiz'); runQuiz(t => { save.type = t.id; write('wayu.v2', save); labels(); result(t); }); }
function lookAround() { go('title'); $('#home').scrollIntoView({ behavior: 'smooth' }); }

/** the result as a picture, over the season's landscape */
async function card(t: WType) {
  const img = new Image(); img.src = `./home/${t.season}.jpg`; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d')!.drawImage(img, 0, 0);
  const text = t.name + t.line + t.keys.join('') + '나의 산수 유형내가 남기는 흔적와유臥遊너는 어떤 풍경이야?' + t.seal + (pair ? pair.with + pair.title + pair.meet.name : '');
  try { await Promise.all(['48px "Nanum Brush Script"', '48px "Gowun Batang"', '700 48px "Gowun Batang"'].map(f => document.fonts.load(f, text))); } catch { /* draw anyway */ }
  return composeCard(t, c, pair);
}
document.addEventListener('click', e => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (a === 'quiz') { const t = mine(); if (t) result(t); else quiz(); }
  else if (a === 'retake') quiz();
  else if (a === 'start' || a === 'enter') lookAround();
  else if (a === 'saveCard' && shown) card(shown).then(savePicture).catch(() => toast('그림을 저장하지 못했어요'));
  else if (a === 'shareType' && shown) {
    const url = inviteLink(invite ? invite.code : save.code, shown.id, look.na, look.nb, cleanName(nameBox.value));
    void share(url, `나는 「${shown.name}」래. 너는 어떤 풍경이야? 와유에서 같이 거닐자`).then(r => { if (r === 'copied') toast('링크를 복사했어요. 벗에게 붙여 보내세요'); });
  }
});
