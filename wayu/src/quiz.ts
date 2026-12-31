// The 나의 쉼 유형 test: the questions one by one, the result card (with compatibility against the friend whose link
// brought you here, or the types that suit you best), the shareable picture, and the invitation link itself.
import { QUESTIONS, TYPES, WType, Meet, decide, compat, bestWith, farFrom, nickName, SEASON_K, WEATHER_K, hourK, irae } from './types';
import { $ } from './util';
import { traceKind } from './traces';
export { hourK };

/** an invitation: the friends' highland to meet in, the inviter's type, nickname words and (if they gave one) name */
export type Invite = { code: string; type: WType | null; na: number; nb: number; name: string };
export type Pair = { title: string; text: string; tier: number; with: string; meet: Meet };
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
/** With a type, the link goes through a tiny page of that type (r/<n>/; older links use i/<n>/ and t/<n>/) whose link preview shows the type's own
 *  picture and title; it forwards straight on to the game with the same invitation. */
export function inviteLink(code: string, type: number | null, na: number, nb: number, name = '') {
  const u = new URL(type !== null && type >= 0 ? `r/${type}/` : './', new URL('./', location.href)); u.search = ''; u.hash = '';
  u.searchParams.set('m', code); if (type !== null && type >= 0) u.searchParams.set('t', String(type)); u.searchParams.set('n', `${na}.${nb}`);
  const w = cleanName(name); if (w) u.searchParams.set('w', w);
  return u.toString();
}

/** the title page of someone who came through a friend's link: what the friend turned out to be, and the question back */
export function showInvite(v: Invite, mine: WType | null) {
  $('#invite').hidden = false; $('.titleBtns').classList.add('invited');
  const who = v.name ? `${v.name} 님` : '벗';
  $('#inviteWho').textContent = v.type ? `${who}은 쉬는 날` : `${v.name || nickName(v.na, v.nb)} 님이`;
  $('#inviteName').textContent = v.type ? `「${v.type.name}」${irae(v.type.name)}요` : '함께 거닐자고 합니다';
  $('#inviteHow').textContent = mine ? `나는 「${mine.name}」. 둘이 쉬면 어떤 사이일까요?` : '나는 어떻게 쉬는 사람일까요? 질문 8개면 둘의 궁합도 나와요';
  $('#quizBtn').textContent = mine ? '벗과 나의 궁합 보기' : '나도 해 보기';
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
const MORE = '나의 풍경과 만나는 곳 보기';
document.getElementById('resMoreBtn')?.addEventListener('click', () => {
  const m = $('#resMore'), open = m.hidden; m.hidden = !open; $('#resMoreBtn').setAttribute('aria-expanded', String(open));
  $('#resMoreBtn').textContent = open ? '접기' : MORE;
});
/** fill the result card; returns what the shareable picture needs */
export function showResult(t: WType, invite: Invite | null) {
  $('#resSeal').innerHTML = [...t.seal].map(c => `<i>${c}</i>`).join('');
  $('#resName').textContent = t.name;
  $('#resLine').textContent = t.line;
  $('#resSaid').textContent = `“${t.said}”`;
  $('#resRead').textContent = '내 유형의 하루 더 읽기'; ($('#resRead') as HTMLAnchorElement).href = `/types/#t${t.id}`;
  $('#resDesc').textContent = t.desc;
  $('#resNeed').textContent = t.need;
  $('#resKeys').innerHTML = t.keys.map(k => `<li>${k}</li>`).join('');
  $('#resWhere').innerHTML = `<small>나의 풍경</small><b>${sceneLine(t)}</b><span>좋아하는 일 · ${ACT_K[t.act]}</span><span>내가 남기는 흔적 · <i class="sealS">${traceKind(t.id).seal}</i> ${traceKind(t.id).name}</span>`;
  let pair: Pair | null = null;
  // how the two of us get on (when a friend's link brought me), or whom to think of
  const pl = $('#resPairLine'), box = $('#resCompat'); pl.innerHTML = ''; box.innerHTML = '';
  const el = (to: HTMLElement, tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; to.appendChild(e); return e; };
  if (invite?.type) {
    const c = compat(t, invite.type), who = callName(invite);
    pair = { ...c, with: who };
    el(pl, 'small', `${who} 님과 나`); el(pl, 'b', c.title); el(pl, 'span', stars(c.tier), 'stars'); el(pl, 'p', c.text);
    const m = el(box, 'div', '', 'meet'); el(m, 'small', '둘이 만나는 풍경'); el(m, 'b', c.meet.name); el(m, 'span', '함께 거닐기를 누르면 이 풍경 속으로 들어가요');
  } else {
    el(pl, 'small', '이런 벗이 떠오르면 보내 보세요');
    for (const [k, list] of [['찰떡 쉼', bestWith(t)], ['속도가 제일 다른', [farFrom(t)]]] as const) { const r = el(pl, 'p', '', 'who'); el(r, 'i', k); r.append(list.map(b => b.name).join(' · ')); }
  }
  box.hidden = !pair; pl.classList.toggle('first', !!pair);   // the two of us come before the reading of me alone
  $('#resMore').hidden = true; $('#resMoreBtn').textContent = MORE; $('#resMoreBtn').setAttribute('aria-expanded', 'false');
  document.querySelector('[data-act="shareType"]')!.textContent = invite ? '내 결과 답장하기' : '벗에게도 시켜 보기';
  $('#enterBtn').textContent = invite ? '함께 거닐기' : '이 풍경에서 쉬기';
  return pair;
}
export const stars = (tier: number) => '●'.repeat(tier + 1) + '○'.repeat(4 - tier);

const CARD_WORDS = ['나의 쉼 유형', '나에게 필요한 쉼', '와유 臥遊 · 너는 어떻게 쉬는 사람이야?', 'wayuwalk.com'];
/** every character the picture will use (the fonts are fetched for them first) */
export const cardText = (t: WType, pair: Pair | null) => [t.name, t.line, t.said, t.need, t.seal, ...t.keys, ...CARD_WORDS, '#“”●○님과 나', pair ? pair.with + pair.title + pair.text : ''].join('');
/** break a line at spaces so that each part fits */
function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) { const next = line ? line + ' ' + w : w; if (line && g.measureText(next).width > width) { out.push(line); line = w; } else line = next; }
  return [...out, line];
}
/** the result as a picture: the type's landscape on top, the card below, a seal in the corner */
export function composeCard(t: WType, scene: HTMLCanvasElement, pair: Pair | null) {
  const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#ebe3d1'; g.fillRect(0, 0, W, H);
  // the landscape, cropped to fill the top
  const PH = 750, k = Math.max(W / scene.width, PH / scene.height), dw = scene.width * k, dh = scene.height * k;
  g.save(); g.beginPath(); g.rect(0, 0, W, PH); g.clip(); g.drawImage(scene, (W - dw) / 2, (PH - dh) / 2, dw, dh); g.restore();
  const fade = g.createLinearGradient(0, PH - 160, 0, PH); fade.addColorStop(0, 'rgba(235,227,209,0)'); fade.addColorStop(1, 'rgba(235,227,209,1)'); g.fillStyle = fade; g.fillRect(0, PH - 160, W, 160);
  const ink = '#1b1820', ink2 = '#4a4552', mute = '#6d6676', seal = '#b3262b', L = 80;
  const batang = (px: number, bold = false) => `${bold ? '700 ' : ''}${px}px "Gowun Batang", serif`, brush = (px: number) => `${px}px "Nanum Brush Script", serif`;
  const put = (text: string, y: number, color: string, font: string, max = W - L * 2) => { g.fillStyle = color; g.font = font; g.fillText(text, L, y, max); };
  g.textAlign = 'left';
  put(CARD_WORDS[0], PH + 6, mute, batang(30));
  // the name in one or two lines of brush letters (they hang well below their line)
  const px = 112, words = t.name.split(' '); let lines = [t.name]; g.font = brush(px);
  if (g.measureText(t.name).width > W - L * 2 - 140) {   // broken where the two halves come out most even
    let bd = 1e9; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), d = Math.abs(g.measureText(a).width - g.measureText(b).width); if (d < bd) { bd = d; lines = [a, b]; } }
  }
  let y = PH + 14; for (const l of lines) { y += px * .92; put(l, y, ink, brush(px)); }
  y += 88; put(t.line, y, ink2, batang(36));
  y += 54; put(`“${t.said}”`, y, seal, batang(34, true));
  y += 70;
  if (pair) {
    put(`${pair.with} 님과 나  ${stars(pair.tier)}`, y, mute, batang(28));
    y += 62; put(pair.title, y, ink, brush(64));
    y += 54; g.font = batang(29); for (const l of wrap(g, pair.text, W - L * 2).slice(0, 3)) { put(l, y, ink2, batang(29)); y += 42; }
  } else {
    put(CARD_WORDS[1], y, mute, batang(28));
    y += 48; g.font = batang(32); for (const l of wrap(g, t.need, W - L * 2).slice(0, 2)) { put(l, y, ink, batang(32)); y += 46; }
    put(t.keys.map(k => '#' + k.replace(/ /g, '')).join('  '), y + 10, seal, batang(28, true));
  }
  // the seal: the type's two characters, red, in the top right of the card
  const sx = W - 190, sy = PH + 20; g.fillStyle = seal; g.fillRect(sx, sy, 110, 200);
  g.fillStyle = '#f2ead6'; g.font = batang(78, true); g.textAlign = 'center'; [...t.seal].forEach((ch, i) => g.fillText(ch, sx + 55, sy + 86 + i * 92));
  g.textAlign = 'left'; put(CARD_WORDS[2], H - 36, mute, batang(27)); g.textAlign = 'right'; g.fillText(CARD_WORDS[3], W - L, H - 36); g.textAlign = 'left';
  return c;
}

/** share a link; falls back to copying it. The link goes alone, with no words or picture: chat apps draw the card from
 *  it, and KakaoTalk would send any words as a second message saying the same thing under the card */
export async function share(url: string) {
  try {
    if (navigator.share) { await navigator.share({ url }); return 'shared'; }
  } catch (e) { if ((e as Error)?.name === 'AbortError') return 'cancelled'; }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { /* no clipboard */ }
  prompt('이 링크를 복사해서 보내세요', url); return 'shown';
}
export function savePicture(c: HTMLCanvasElement) { const a = document.createElement('a'); a.download = '와유-나의-쉼-유형.png'; a.href = c.toDataURL('image/png'); a.click(); }
