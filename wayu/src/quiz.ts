// The 나의 쉼 유형 test: the questions one by one, the result card (with compatibility against the friend whose link
// brought you here, or the types that suit you best), the shareable picture, and the invitation link itself.
// Answering paints a landscape (scroll.ts); a friend's link carries theirs, and the two are joined into one scroll.
import { QUESTIONS, TYPES, SLUGS, WType, Meet, decide, compat, bestWith, farFrom, nickName, SEASON_K, WEATHER_K, hourK, irae, twist, traceKind } from './types';
import { $ } from './util';
import { Scroll, encode, decode, answersOf, sayOf, titleOf, single, joined, figure, castOf } from './scroll';
export { hourK };

/** an invitation: the friends' highland to meet in, the inviter's type, nickname words and (if they gave one) name */
export type Invite = { code: string; type: WType | null; na: number; nb: number; name: string; paint: number[] | null };
export type Pair = { title: string; text: string; tier: number; with: string; meet: Meet; titles: [string, string] };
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
  return { code, type: TYPES[t] || null, na: Number.isInteger(n[0]) && n[0] >= 0 ? n[0] : 0, nb: Number.isInteger(n[1]) && n[1] >= 0 ? n[1] : 0, name: cleanName(q.get('w') || ''), paint: TYPES[t] ? decode(q.get('p')) || answersOf(TYPES[t]) : null };
}
/** With a type, the link goes through a tiny page of that type (r/<n>/; older links use i/<n>/ and t/<n>/) whose link preview shows the type's own
 *  picture and title; it forwards straight on to the game with the same invitation. */
export function inviteLink(code: string, type: number | null, na: number, nb: number, name = '', paint = '') {
  const u = new URL(type !== null && type >= 0 ? `r/${type}/` : './', new URL('./', location.href)); u.search = ''; u.hash = '';
  u.searchParams.set('m', code); if (type !== null && type >= 0) u.searchParams.set('t', String(type)); u.searchParams.set('n', `${na}.${nb}`);
  if (type !== null && type >= 0 && decode(paint)) u.searchParams.set('p', paint);
  const w = cleanName(name); if (w) u.searchParams.set('w', w);
  return u.toString();
}

/** the title page of someone who came through a friend's link: what the friend turned out to be, and the question back */
let greeted = '';
export function showInvite(v: Invite, mine: WType | null) {
  const key = location.search + (mine?.id ?? ''); if (greeted === key) return; greeted = key;   // boot.ts has shown it already
  $('#invite').hidden = false; $('.titleBtns').classList.add('invited');
  const who = v.name ? `${v.name} 님` : '벗';
  $('#inviteWho').textContent = v.type ? `${who}은 쉬는 날` : `${v.name || nickName(v.na, v.nb)} 님이`;
  $('#inviteName').textContent = v.type ? `「${v.type.name}」${irae(v.type.name)}요` : '함께 거닐자고 합니다';
  const how = $('#inviteHow'), say = $('#inviteLine'); how.hidden = false; say.hidden = !v.type;
  how.textContent = v.type && mine ? '내 그림과 이어 붙이면 어떤 풍경이 될까요?' : '질문 여덟 개, 1분이면 돼요';
  say.textContent = v.type ? `“${twist(v.type)}”` : '';
  $('#quizBtn').textContent = !v.type ? '내 산수화 그려 보기' : mine ? '내 그림 이어 보기' : '이어서 그리기';
  if (v.type && v.paint) void joined(v.paint, v.type, null).then(c => hang('#inviteArt', c, `${who}이 그린 산수화. 오른쪽 반은 비어 있어요`));
}

/** hang a finished painting on the page */
function hang(sel: string, c: HTMLCanvasElement, label: string) { const box = $(sel); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); box.replaceChildren(c); box.hidden = false; }

/** run the questions, painting a little more with each answer; calls back with the type and the answers once the
 *  picture is finished and has been looked at for a moment */
let running: Scroll | null = null;
/** the test is left in the middle: nothing comes of it */
export function dropQuiz() { running?.drop(); running = null; }
export function runQuiz(onDone: (t: WType, answers: number[]) => void) {
  const answers: number[] = [], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, box0 = $('.qbox');
  running?.drop(); const art = running = new Scroll().on($('#quizArt') as HTMLCanvasElement); art.set([]); document.querySelector('#quizArt ~ .near')?.remove(); $('.qart').classList.remove('met');
  box0.classList.remove('done');
  /** the last stroke: me, sitting in it */
  const finish = async () => {
    const t = decide(answers); box0.classList.add('done'); $('#quizBar').style.width = '100%'; $('#quizSay').textContent = sayOf(answers);
    await Promise.all(castOf(answers, t.id).map(figure)); if (running !== art) return;
    art.set(answers, t.id, calm);
    // the figure sits down far off; then the ink spreads and there they are, close
    const close = single(answers.slice(), t).catch(() => null), sheet = $('#quizArt'), at = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms));
    await at(calm ? 300 : 2100); const c = await Promise.race([close, at(1500).then(() => null)]); if (running !== art) return;
    if (c) { c.className = 'near'; const q = getComputedStyle(sheet); c.style.cssText = `left:${sheet.offsetLeft}px;top:${sheet.offsetTop}px;width:${sheet.offsetWidth}px;height:${sheet.offsetHeight}px;box-sizing:border-box;border:${q.border};box-shadow:${q.boxShadow}`; c.setAttribute('aria-hidden', 'true'); sheet.after(c); c.offsetWidth; c.classList.add('on'); $('#quizSay').textContent = `「${t.name}」`; $('.qart').classList.add('met'); }
    await at(calm ? 900 : 2300); if (running !== art) { c?.remove(); return; }
    onDone(t, answers.slice()); running = null; art.drop(); setTimeout(() => c?.remove(), 800);
  };
  const show = () => {
    const i = answers.length, Q = QUESTIONS[i]; $('#quizSay').textContent = sayOf(answers);
    if (i === QUESTIONS.length - 1) for (let k = 0; k < Q.a.length; k++) { const t = decide([...answers, k]); castOf([...answers, k], t.id).forEach(n => void figure(n)); }   // whoever I turn out to be, ready to sit down
    $('#quizN').textContent = `${i + 1} / ${QUESTIONS.length}`;
    $('#quizBar').style.width = `${i / QUESTIONS.length * 100}%`;
    $('#quizQ').textContent = Q.q;
    const box = $('#quizA'); box.innerHTML = '';
    Q.a.forEach(([txt], k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.onclick = () => { if (answers.length >= QUESTIONS.length) return; answers.push(k); if (answers.length === QUESTIONS.length) void finish(); else { show(); requestAnimationFrame(() => setTimeout(() => art.set(answers, -1, calm))); } }; box.appendChild(b); });
    $('#quizBack').style.visibility = i ? '' : 'hidden';   // its place is kept, so nothing moves
  };
  ($('#quizBack') as HTMLButtonElement).onclick = () => { answers.pop(); show(); art.set(answers, -1, true); };
  show();
}

// the folded part of the result card opens and closes
const MORE = '내 유형 더 보기';
document.getElementById('resMoreBtn')?.addEventListener('click', () => {
  const m = $('#resMore'), open = m.hidden; m.hidden = !open; $('#resMoreBtn').setAttribute('aria-expanded', String(open));
  $('#resMoreBtn').textContent = open ? '접기' : MORE;
});
/** fill the result card; returns what the shareable picture needs */
export function showResult(t: WType, invite: Invite | null, answers: number[]) {
  const el = (to: HTMLElement, tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; to.appendChild(e); return e; };
  $('#resSeal').innerHTML = [...t.seal].map(c => `<i>${c}</i>`).join('');
  $('#resName').textContent = t.name;
  $('#resLine').textContent = `${t.no}, `; el($('#resLine'), 'b', t.but);
  $('#resSaid').textContent = `“${t.said}”`;
  $('#resRead').textContent = '내 유형의 하루 더 읽기'; ($('#resRead') as HTMLAnchorElement).href = `/types/${SLUGS[t.id]}/`;
  $('#resDesc').textContent = t.desc;
  $('#resNeed').textContent = t.need;
  $('#resKeys').innerHTML = t.keys.map(k => `<li>${k}</li>`).join('');
  $('#resWhere').innerHTML = `<small>이 유형이 좋아하는 풍경</small><b>${sceneLine(t)}</b><span>좋아하는 일 · ${ACT_K[t.act]}</span><span>내가 남기는 흔적 · <i class="sealS">${traceKind(t.id).seal}</i> ${traceKind(t.id).name}</span>`;
  let pair: Pair | null = null; $('#resArt').replaceChildren(); $('#resArt').classList.toggle('two', !!invite?.type);
  // how the two of us get on (when a friend's link brought me), or whom to think of
  const pl = $('#resPairLine'), box = $('#resCompat'); pl.innerHTML = ''; box.innerHTML = '';
  if (invite?.type) {
    const c = compat(t, invite.type), who = callName(invite);
    const theirs = invite.paint || answersOf(invite.type);
    pair = { ...c, with: who, titles: [titleOf(theirs), titleOf(answers)] };
    void joined(theirs, invite.type, { a: answers, t }).then(p => hang('#resArt', p, `${who} 님의 그림과 내 그림을 이은 산수화`));
    $('#resTitle').innerHTML = `<span><small></small>${pair.titles[0]}</span><span><small>나</small>${pair.titles[1]}</span>`; $('#resTitle small').textContent = invite.name || '벗';
    el(pl, 'small', `${who} 님과 나`); el(pl, 'b', c.title); el(pl, 'span', stars(c.tier), 'stars'); el(pl, 'p', c.text);
    const m = el(box, 'div', '', 'meet'); el(m, 'small', '둘이 만나는 풍경'); el(m, 'b', c.meet.name); el(m, 'span', '함께 거닐기를 누르면 이 풍경 속으로 들어가요');
  } else {
    void single(answers, t).then(p => hang('#resArt', p, `내가 그린 산수화, ${titleOf(answers)}`));
    $('#resTitle').innerHTML = `<span><small>내가 그린 산수화</small>${titleOf(answers)}</span>`;
    el(pl, 'small', '이런 벗이 떠오르면 보내 보세요');
    for (const [k, list] of [['찰떡 쉼', bestWith(t)], ['속도가 제일 다른', [farFrom(t)]]] as const) { const r = el(pl, 'p', '', 'who'); el(r, 'i', k); r.append(list.map(b => b.name).join(' · ')); }
  }
  box.hidden = !pair; pl.classList.toggle('first', !!pair);   // the two of us come before the reading of me alone
  $('#resMore').hidden = true; $('#resMoreBtn').textContent = MORE; $('#resMoreBtn').setAttribute('aria-expanded', 'false');
  document.querySelector('[data-act="shareType"]')!.textContent = invite ? '내 그림 답장하기' : '벗과 이어 그리기';
  $('#enterBtn').textContent = invite ? '함께 거닐기' : '내 그림 속으로';
  return pair;
}
export const stars = (tier: number) => '●'.repeat(tier + 1) + '○'.repeat(4 - tier);

const CARD_WORDS = ['내가 그린 산수화', '벗과 이어 그린 산수화', '와유 臥遊 · 너는 어떻게 쉬는 사람이야?', 'wayuwalk.com'];
/** every character the picture will use (the fonts are fetched for them first) */
export const cardText = (t: WType, pair: Pair | null, title: string) => [t.name, twist(t), t.said, t.seal, ...t.keys, ...CARD_WORDS, '#“”●○·님과 나', title, pair ? pair.with + pair.title + pair.text + pair.titles.join('') : ''].join('');
/** break a line at spaces so that each part fits */
function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) { const next = line ? line + ' ' + w : w; if (line && g.measureText(next).width > width) { out.push(line); line = w; } else line = next; }
  return [...out, line];
}
/** the result as a picture to keep or post: my painting (or the two of ours joined), and who I turned out to be */
export async function resultPicture(t: WType, answers: number[], pair: Pair | null, invite: Invite | null) {
  const title = titleOf(answers), text = cardText(t, pair, title);
  const art = pair && invite?.type ? await joined(invite.paint || answersOf(invite.type), invite.type, { a: answers, t }) : await single(answers, t);
  // web fonts arrive in slices of characters, and a canvas does not wait for a missing one: fetch just those it will use
  try { await Promise.all(['48px "Nanum Brush Script"', '48px "Gowun Batang"', '700 48px "Gowun Batang"'].map(f => document.fonts.load(f, text))); } catch { /* draw anyway */ }
  const W = 1080, PH = Math.round(W * art.height / art.width), H = PH + 860, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#ebe3d1'; g.fillRect(0, 0, W, H); g.drawImage(art, 0, 0, W, PH);
  const ink = '#1b1820', ink2 = '#4a4552', mute = '#6d6676', seal = '#b3262b', L = 80;
  const batang = (px: number, bold = false) => `${bold ? '700 ' : ''}${px}px "Gowun Batang", serif`, brush = (px: number) => `${px}px "Nanum Brush Script", serif`;
  const put = (text: string, y: number, color: string, font: string, max = W - L * 2) => { g.fillStyle = color; g.font = font; g.fillText(text, L, y, max); };
  g.textAlign = 'left';
  put(pair ? `${pair.titles[0]}  ·  ${pair.titles[1]}` : `${CARD_WORDS[0]}  「${title}」`, PH + 62, mute, batang(30));
  // the name in one or two lines of brush letters (they hang well below their line)
  const px = 106, words = t.name.split(' '); let lines = [t.name]; g.font = brush(px);
  if (g.measureText(t.name).width > W - L * 2) {   // broken where the two halves come out most even
    let bd = 1e9; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), d = Math.abs(g.measureText(a).width - g.measureText(b).width); if (d < bd) { bd = d; lines = [a, b]; } }
  }
  let y = PH + 72; for (const l of lines) { y += px * .92; put(l, y, ink, brush(px)); }
  if (pair) {
    y += 78; put(`${t.no},`, y, ink2, batang(36)); y += 54; put(t.but, y, seal, batang(40, true));
    y += 80; put(`${pair.with} 님과 나  ${stars(pair.tier)}`, y, mute, batang(28));
    y += 62; put(pair.title, y, ink, brush(64));
    y += 60; g.font = batang(29); for (const l of wrap(g, pair.text, W - L * 2).slice(0, 3)) { put(l, y, ink2, batang(29)); y += 42; }
  } else {
    y += 84; put(`${t.no},`, y, ink2, batang(38)); y += 60; put(t.but, y, seal, batang(44, true));
  }
  y += pair ? 62 : 118; put(CARD_WORDS[2], y, mute, batang(27)); g.textAlign = 'right'; g.fillText(CARD_WORDS[3], W - L, y); g.textAlign = 'left';
  // cut to just below the last line
  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(H, y + 46); out.getContext('2d')!.drawImage(c, 0, 0); return out;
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
/** keep a picture. A phone (and above all a browser inside a messenger) often ignores a download, so there the finished
 *  picture is simply held up to be kept the way any picture is, or sent on as a picture. Says whether it was downloaded */
export function savePicture(c: HTMLCanvasElement, name = '와유-나의-쉼-유형') {
  if (!matchMedia('(pointer:coarse)').matches) { const a = document.createElement('a'); a.download = name + '.png'; a.href = c.toDataURL('image/png'); a.click(); return true; }
  const box = $('#keep'), img = $('#keepImg') as HTMLImageElement, send = $('#keepSend'), url = c.toDataURL('image/jpeg', .92);
  img.src = url; box.hidden = false; send.hidden = true;
  const shut = () => { box.hidden = true; img.removeAttribute('src'); }; $('#keepShut').onclick = shut; box.onclick = e => { if (e.target === box) shut(); };
  c.toBlob(b => {
    if (!b) return; const file = new File([b], name + '.jpg', { type: 'image/jpeg' });
    try { if (!navigator.canShare?.({ files: [file] })) return; } catch { return; }
    send.hidden = false; send.onclick = () => { void navigator.share({ files: [file] }).catch(() => { /* changed their mind */ }); };
  }, 'image/jpeg', .92);
  return false;
}
