// The 나의 산수 유형 test: the questions one by one, the result card (with compatibility against the friend whose link
// brought you here, or the types that suit you best), the shareable picture, and the invitation link itself.
import { QUESTIONS, TYPES, WType, decide, compat, bestWith, nickName } from './types';
import { $ } from './util';

export type Invite = { code: string; type: WType | null; na: number; nb: number };
const SEASON_K: Record<string, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
const WEATHER_K: Record<string, string> = { clear: '맑은 날', cloudy: '흐린 날', mist: '안개 낀 날', rain: '비 오는 날', snow: '눈 오는 날' };
const ACT_K: Record<string, string> = { look: '풍경 바라보기', tea: '차 한 잔', zither: '거문고', poem: '시 한 수', book: '책 읽기', nap: '낮잠' };
export const hourK = (h: number) => h < 4.5 ? '깊은 밤' : h < 6.2 ? '새벽' : h < 9 ? '아침' : h < 11.5 ? '오전' : h < 13.5 ? '한낮' : h < 17 ? '오후' : h < 19.2 ? '해질녘' : h < 21.5 ? '저녁' : '밤';
/** "가을 밤 · 맑은 날 · 호숫가 정자" */
export const sceneLine = (t: WType) => `${SEASON_K[t.season]} ${hourK(t.hour)} · ${WEATHER_K[t.weather]} · ${t.place}`;

/** read an invitation from the address (?m=code&t=type&n=a.b); anything malformed is ignored */
export function readInvite(): Invite | null {
  const q = new URLSearchParams(location.search), code = (q.get('m') || '').toLowerCase();
  if (!/^[a-z0-9]{4,8}$/.test(code)) return null;
  const t = parseInt(q.get('t') || '', 10), n = (q.get('n') || '').split('.').map(x => parseInt(x, 10));
  return { code, type: TYPES[t] || null, na: Number.isInteger(n[0]) && n[0] >= 0 ? n[0] : 0, nb: Number.isInteger(n[1]) && n[1] >= 0 ? n[1] : 0 };
}
/** With a type, the link goes through a tiny page of that type (t/<n>/) whose link preview shows the type's own
 *  picture and title; it forwards straight on to the game with the same invitation. */
export function inviteLink(code: string, type: number | null, na: number, nb: number) {
  const u = new URL(type !== null && type >= 0 ? `t/${type}/` : './', new URL('./', location.href)); u.search = ''; u.hash = '';
  u.searchParams.set('m', code); if (type !== null && type >= 0) u.searchParams.set('t', String(type)); u.searchParams.set('n', `${na}.${nb}`);
  return u.toString();
}

/** run the questions; calls back with the type once the last one is answered */
export function runQuiz(onDone: (t: WType) => void) {
  const answers: number[] = [];
  const show = () => {
    const i = answers.length, Q = QUESTIONS[i];
    $('#quizN').textContent = `${i + 1} / ${QUESTIONS.length}`;
    $('#quizBar').style.width = `${i / QUESTIONS.length * 100}%`;
    $('#quizQ').textContent = Q.q;
    const box = $('#quizA'); box.innerHTML = '';
    Q.a.forEach(([txt], k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.onclick = () => { answers.push(k); if (answers.length >= QUESTIONS.length) onDone(decide(answers)); else show(); }; box.appendChild(b); });
    ($('#quizBack') as HTMLButtonElement).hidden = i === 0;
  };
  ($('#quizBack') as HTMLButtonElement).onclick = () => { answers.pop(); show(); };
  show();
}

/** fill the result card; returns what the shareable picture needs */
export function showResult(t: WType, invite: Invite | null) {
  $('#resSeal').innerHTML = [...t.seal].map(c => `<i>${c}</i>`).join('');
  $('#resName').textContent = t.name;
  $('#resLine').textContent = t.line;
  $('#resDesc').textContent = t.desc;
  $('#resKeys').innerHTML = t.keys.map(k => `<li>${k}</li>`).join('');
  $('#resWhere').innerHTML = `<small>나의 풍경</small><b>${sceneLine(t)}</b><span>좋아하는 일 · ${ACT_K[t.act]}</span>`;
  let pair: { title: string; text: string; tier: number; with: string } | null = null;
  if (invite?.type) {
    const c = compat(t, invite.type), who = nickName(invite.na, invite.nb);
    pair = { ...c, with: who };
    $('#resCompat').innerHTML = `<small>${who} 님과 나</small><b>${c.title}</b><span class="stars">${'●'.repeat(c.tier + 1)}${'○'.repeat(4 - c.tier)}</span><p>${c.text}</p>`;
  } else {
    const best = bestWith(t);
    $('#resCompat').innerHTML = `<small>잘 맞는 벗</small><b>${best.map(b => b.name).join(' · ')}</b><p>링크를 보내면 벗의 유형과 궁합이 나와요.</p>`;
  }
  $('#enterBtn').textContent = invite ? '함께 거닐기' : '고원으로 들어가기';
  return pair;
}

/** the result as a picture: the type's landscape on top, the card below, a seal in the corner */
export function composeCard(t: WType, scene: HTMLCanvasElement, pair: { title: string; with: string; tier: number } | null) {
  const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#ebe3d1'; g.fillRect(0, 0, W, H);
  // the landscape, cropped to fill the top
  const PH = 860, k = Math.max(W / scene.width, PH / scene.height), dw = scene.width * k, dh = scene.height * k;
  g.save(); g.beginPath(); g.rect(0, 0, W, PH); g.clip(); g.drawImage(scene, (W - dw) / 2, (PH - dh) / 2, dw, dh); g.restore();
  const fade = g.createLinearGradient(0, PH - 160, 0, PH); fade.addColorStop(0, 'rgba(235,227,209,0)'); fade.addColorStop(1, 'rgba(235,227,209,1)'); g.fillStyle = fade; g.fillRect(0, PH - 160, W, 160);
  const ink = '#1b1820', seal = '#b3262b';
  g.textAlign = 'left'; g.fillStyle = '#6d6676'; g.font = '30px "Gowun Batang", serif'; g.fillText('나의 산수 유형', 80, PH + 30);
  g.fillStyle = ink; g.font = '108px "Nanum Brush Script", serif'; g.fillText(t.name, 80, PH + 140);
  g.fillStyle = '#4a4552'; g.font = '36px "Gowun Batang", serif'; g.fillText(t.line, 84, PH + 205);
  g.fillText(sceneLine(t), 84, PH + 265);
  g.fillStyle = seal; g.font = '700 34px "Gowun Batang", serif'; g.fillText(t.keys.map(k => '#' + k).join('  '), 84, PH + 325);
  if (pair) {
    g.fillStyle = '#6d6676'; g.font = '30px "Gowun Batang", serif'; g.fillText(`${pair.with} 님과 나`, 84, PH + 395);
    g.fillStyle = ink; g.font = '66px "Nanum Brush Script", serif'; g.fillText(pair.title, 82, PH + 462);
    g.fillStyle = seal; g.font = '30px "Gowun Batang", serif'; g.fillText('●'.repeat(pair.tier + 1) + '○'.repeat(4 - pair.tier), 84 + g.measureText('').width + 520, PH + 455);
  }
  // the seal: the type's two characters, red, in the top right of the card
  const sx = W - 190, sy = PH + 40; g.fillStyle = seal; g.fillRect(sx, sy, 110, 200);
  g.fillStyle = '#f2ead6'; g.font = '700 78px "Gowun Batang", serif'; g.textAlign = 'center'; [...t.seal].forEach((ch, i) => g.fillText(ch, sx + 55, sy + 86 + i * 92));
  g.fillStyle = '#6d6676'; g.font = '28px "Gowun Batang", serif'; g.textAlign = 'right'; g.fillText('와유 臥遊 · 너는 어떤 풍경이야?', W - 80, H - 50);
  return c;
}

/** share a link (and the picture where the phone allows it); falls back to copying the link */
export async function share(url: string, text: string, picture?: HTMLCanvasElement) {
  try {
    if (picture && navigator.canShare) {
      const blob: Blob | null = await new Promise(r => picture.toBlob(r, 'image/png'));
      if (blob) { const file = new File([blob], '와유-나의-산수-유형.png', { type: 'image/png' }); if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text}\n${url}`, title: '와유' }); return 'shared'; } }
    }
    if (navigator.share) { await navigator.share({ title: '와유', text, url }); return 'shared'; }
  } catch (e) { if ((e as Error)?.name === 'AbortError') return 'cancelled'; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied'; } catch { /* no clipboard */ }
  prompt('이 링크를 복사해서 보내세요', url); return 'shown';
}
export function savePicture(c: HTMLCanvasElement) { const a = document.createElement('a'); a.download = '와유-나의-산수-유형.png'; a.href = c.toDataURL('image/png'); a.click(); }
