// The 나의 산수 유형 test: the questions one by one, the result card (with compatibility against the friend whose link
// brought you here, or the types that suit you best), the shareable picture, and the invitation link itself.
import { QUESTIONS, TYPES, WType, Meet, decide, compat, bestWith, nickName, SEASON_K, WEATHER_K, hourK } from './types';
import { $ } from './util';
import { traceKind } from './traces';
export { hourK };

/** an invitation: the friends' highland to meet in, the inviter's type, nickname words and (if they gave one) name */
export type Invite = { code: string; type: WType | null; na: number; nb: number; name: string };
export type Pair = { title: string; text: string; why: string; tier: number; with: string; meet: Meet };
const ACT_K: Record<string, string> = { look: '풍경 바라보기', tea: '차 한 잔', zither: '거문고', poem: '시 한 수', book: '책 읽기', nap: '낮잠' };
/** a name to be called by: letters, numbers and single spaces only, at most 8 characters */
export const cleanName = (s: string) => [...(s || '').normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 8).join('').trim();
/** what to call the friend on a card: their name, or their type, or (an old link) their nickname */
export const callName = (v: Invite) => v.name || (v.type ? `「${v.type.name}」` : nickName(v.na, v.nb));
/** "가을 밤 · 맑은 날 · 호숫가 정자" */
export const sceneLine = (t: WType) => `${SEASON_K[t.season]} ${hourK(t.hour)} · ${WEATHER_K[t.weather]} · ${t.place}`;

/** read an invitation from the address (?m=code&t=type&n=a.b); anything malformed is ignored */
export function readInvite(): Invite | null {
  const q = new URLSearchParams(location.search), code = (q.get('m') || '').toLowerCase();
  if (!/^[a-z0-9]{4,8}$/.test(code)) return null;
  const t = parseInt(q.get('t') || '', 10), n = (q.get('n') || '').split('.').map(x => parseInt(x, 10));
  return { code, type: TYPES[t] || null, na: Number.isInteger(n[0]) && n[0] >= 0 ? n[0] : 0, nb: Number.isInteger(n[1]) && n[1] >= 0 ? n[1] : 0, name: cleanName(q.get('w') || '') };
}
/** With a type, the link goes through a tiny page of that type (t/<n>/) whose link preview shows the type's own
 *  picture and title; it forwards straight on to the game with the same invitation. */
export function inviteLink(code: string, type: number | null, na: number, nb: number, name = '') {
  const u = new URL(type !== null && type >= 0 ? `t/${type}/` : './', new URL('./', location.href)); u.search = ''; u.hash = '';
  u.searchParams.set('m', code); if (type !== null && type >= 0) u.searchParams.set('t', String(type)); u.searchParams.set('n', `${na}.${nb}`);
  const w = cleanName(name); if (w) u.searchParams.set('w', w);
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

// the folded part of the result card opens and closes
document.getElementById('resMoreBtn')?.addEventListener('click', () => {
  const m = $('#resMore'), open = m.hidden; m.hidden = !open; $('#resMoreBtn').setAttribute('aria-expanded', String(open));
  $('#resMoreBtn').textContent = open ? '접기' : ($('#resPairLine').hidden ? '풀이 더 보기' : '궁합 풀이와 둘이 만나는 풍경 보기');
});
/** fill the result card; returns what the shareable picture needs */
export function showResult(t: WType, invite: Invite | null) {
  $('#resSeal').innerHTML = [...t.seal].map(c => `<i>${c}</i>`).join('');
  $('#resName').textContent = t.name;
  $('#resLine').textContent = t.line;
  $('#resRead').textContent = '내 유형의 하루와 어울리는 벗 읽기'; ($('#resRead') as HTMLAnchorElement).href = `/types/#t${t.id}`;
  $('#resDesc').textContent = t.desc;
  $('#resKeys').innerHTML = t.keys.map(k => `<li>${k}</li>`).join('');
  $('#resWhere').innerHTML = `<small>나의 풍경</small><b>${sceneLine(t)}</b><span>좋아하는 일 · ${ACT_K[t.act]}</span><span>내가 남기는 흔적 · <i class="sealS">${traceKind(t.id).seal}</i> ${traceKind(t.id).name}</span>`;
  let pair: Pair | null = null;
  const box = $('#resCompat'); box.innerHTML = '';
  const el = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; box.appendChild(e); return e; };
  if (invite?.type) {
    const c = compat(t, invite.type), who = callName(invite);
    pair = { ...c, with: who };
    el('small', `${who} 님과 나`); el('b', c.title); el('span', '●'.repeat(c.tier + 1) + '○'.repeat(4 - c.tier), 'stars');
    el('p', c.why, 'why'); el('p', c.text);
    const m = el('div', '', 'meet'); m.innerHTML = '<small>둘이 만나는 풍경</small><b></b><span>함께 거닐기를 누르면 이 풍경 속을 함께 걸어요</span>'; m.querySelector('b')!.textContent = c.meet.name;
  } else {
    const best = bestWith(t);
    box.innerHTML = `<small>잘 맞는 벗</small><b>${best.map(b => b.name).join(' · ')}</b><p>링크를 보내면 벗의 유형과 궁합, 둘이 만나는 풍경이 나와요.</p>`;
  }
  // first sight: who you are in a line (and how you suit the friend who sent you); the rest folds away
  const pl = $('#resPairLine'); pl.hidden = !pair;
  if (pair) { pl.innerHTML = ''; const a = document.createElement('small'); a.textContent = `${pair.with} 님과 나`; const b = document.createElement('b'); b.textContent = pair.title; const c = document.createElement('span'); c.className = 'stars'; c.textContent = '●'.repeat(pair.tier + 1) + '○'.repeat(4 - pair.tier); pl.append(a, b, c); }
  $('#resMore').hidden = true; $('#resMoreBtn').textContent = pair ? '궁합 풀이와 둘이 만나는 풍경 보기' : '풀이 더 보기'; $('#resMoreBtn').setAttribute('aria-expanded', 'false');
  $('#enterBtn').textContent = invite ? '함께 거닐기' : '고원으로 들어가기';
  return pair;
}

/** the result as a picture: the type's landscape on top, the card below, a seal in the corner */
export function composeCard(t: WType, scene: HTMLCanvasElement, pair: Pair | null) {
  const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#ebe3d1'; g.fillRect(0, 0, W, H);
  // the landscape, cropped to fill the top
  const PH = 860, k = Math.max(W / scene.width, PH / scene.height), dw = scene.width * k, dh = scene.height * k;
  g.save(); g.beginPath(); g.rect(0, 0, W, PH); g.clip(); g.drawImage(scene, (W - dw) / 2, (PH - dh) / 2, dw, dh); g.restore();
  const fade = g.createLinearGradient(0, PH - 160, 0, PH); fade.addColorStop(0, 'rgba(235,227,209,0)'); fade.addColorStop(1, 'rgba(235,227,209,1)'); g.fillStyle = fade; g.fillRect(0, PH - 160, W, 160);
  const ink = '#1b1820', seal = '#b3262b';
  g.textAlign = 'left'; g.fillStyle = '#6d6676'; g.font = '30px "Gowun Batang", serif'; g.fillText('나의 산수 유형', 80, PH + 30);
  g.fillStyle = ink; g.font = '108px "Nanum Brush Script", serif'; g.fillText(t.name, 80, PH + 140);
  g.fillStyle = '#4a4552'; g.font = '36px "Gowun Batang", serif'; g.fillText(t.line, 84, PH + 200);
  g.fillText(sceneLine(t), 84, PH + 255);
  g.fillStyle = seal; g.font = '700 34px "Gowun Batang", serif'; g.fillText(t.keys.map(k => '#' + k).join('  '), 84, PH + 312);
  if (pair) {
    g.fillStyle = '#6d6676'; g.font = '30px "Gowun Batang", serif'; g.fillText(`${pair.with} 님과 나`, 84, PH + 375);
    g.fillStyle = ink; g.font = '66px "Nanum Brush Script", serif'; g.fillText(pair.title, 82, PH + 440);
    const tw = g.measureText(pair.title).width;
    g.fillStyle = seal; g.font = '30px "Gowun Batang", serif'; g.fillText('●'.repeat(pair.tier + 1) + '○'.repeat(4 - pair.tier), 82 + tw + 24, PH + 432);
    g.fillStyle = '#4a4552'; g.font = '28px "Gowun Batang", serif'; g.fillText(`둘이 만나는 풍경 · ${pair.meet.name}`, 84, PH + 490, W - 170);
  }
  // the trace this type leaves, under the seal
  g.textAlign = 'right'; g.fillStyle = '#6d6676'; g.font = '24px "Gowun Batang", serif'; g.fillText('내가 남기는 흔적', W - 80, PH + 282);
  g.fillStyle = ink; g.font = '38px "Nanum Brush Script", serif'; g.fillText(traceKind(t.id).name, W - 80, PH + 322); g.textAlign = 'left';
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
