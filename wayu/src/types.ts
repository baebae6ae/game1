// 나의 산수(山水) 유형: eight light questions about taste settle on one of twelve kinds of wanderer, each with a
// landscape of its own (season, hour, weather and a favourite spot on the highland). Two types make a pair whose
// compatibility is read from when they like to be out, where, and in what mood.
import type { Season } from './paint';
import type { Weather } from './sky';
import type { Act } from './walker';

type Time = 'dawn' | 'day' | 'dusk' | 'night';
type Elem = 'water' | 'peak' | 'bloom';
export type WType = {
  id: number; name: string; seal: string; line: string; desc: string; keys: string[];
  season: Season; hour: number; weather: Weather; place: string; act: Act;
  time: Time; elem: Elem; calm: boolean;
};

/** where each type likes to be; resolved to coordinates by the game (pavilion names or a few named spots) */
export const TYPES: WType[] = [
  { id: 0, name: '새벽 폭포형 나그네', seal: '晨瀑', line: '남보다 먼저 길을 나서는 사람', desc: '모두가 잠든 새벽, 물소리를 따라 먼저 길을 나서요. 시작을 좋아하고, 맑은 머리로 하루를 여는 데서 힘을 얻어요. 혼자서도 잘 걷지만 같이 걸으면 길을 잘 찾아 줘요.', keys: ['부지런함', '맑음', '첫걸음'], season: 'spring', hour: 5.7, weather: 'clear', place: '폭포 정자', act: 'look', time: 'dawn', elem: 'water', calm: true },
  { id: 1, name: '달밤 거문고형 은자', seal: '月琴', line: '조용히 깊어지는 사람', desc: '달이 뜨면 비로소 마음이 열려요. 말수는 적지만 한 번 마음을 주면 오래 가고, 남들이 지나치는 작은 아름다움을 알아봐요.', keys: ['깊이', '고요', '취향'], season: 'autumn', hour: 21.5, weather: 'clear', place: '호숫가 정자', act: 'zither', time: 'night', elem: 'water', calm: true },
  { id: 2, name: '꽃그늘 낮잠형 한량', seal: '花眠', line: '서두르지 않는 행복을 아는 사람', desc: '볕 좋은 날 꽃그늘이면 그걸로 충분해요. 느긋한 마음이 주변까지 편하게 만들어서, 곁에 있으면 다들 어깨에 힘이 빠져요.', keys: ['여유', '다정', '느긋함'], season: 'spring', hour: 13, weather: 'clear', place: '꽃동산 정자', act: 'nap', time: 'day', elem: 'bloom', calm: false },
  { id: 3, name: '벼랑 끝 운해형 시인', seal: '雲詩', line: '높은 곳에서 멀리 보는 사람', desc: '구름이 발아래 깔리는 곳에서 생각이 가장 잘 떠올라요. 큰 그림을 보는 눈이 있고, 가끔 엉뚱하지만 그 엉뚱함이 길을 열어요.', keys: ['상상력', '시야', '자유'], season: 'summer', hour: 6.4, weather: 'mist', place: '북쪽 벼랑 정자', act: 'poem', time: 'dawn', elem: 'peak', calm: false },
  { id: 4, name: '대숲 바람형 선비', seal: '竹風', line: '곧고 시원한 사람', desc: '댓잎 스치는 소리처럼 담백하고 곧아요. 할 말은 하지만 날이 서지 않고, 흔들려도 부러지지 않는 단단함이 있어요.', keys: ['곧음', '담백함', '단단함'], season: 'summer', hour: 15, weather: 'cloudy', place: '대숲', act: 'book', time: 'day', elem: 'bloom', calm: true },
  { id: 5, name: '노을 차 한 잔형 벗', seal: '霞茶', line: '하루 끝을 함께 나누는 사람', desc: '해 질 녘 차 한 잔을 같이 마시고 싶은 사람이에요. 이야기를 잘 들어 주고, 같이 있는 시간을 따뜻하게 만드는 재주가 있어요.', keys: ['따뜻함', '경청', '정'], season: 'autumn', hour: 18.2, weather: 'clear', place: '서쪽 벼랑 정자', act: 'tea', time: 'dusk', elem: 'peak', calm: false },
  { id: 6, name: '첫눈 매화형 기다림', seal: '梅雪', line: '차갑지만 먼저 피어나는 사람', desc: '겨울 끝자락에 가장 먼저 피는 매화처럼, 조용히 견디다 누구보다 먼저 봄을 알려요. 약속을 잘 지키고 한결같아요.', keys: ['한결같음', '인내', '기품'], season: 'winter', hour: 10, weather: 'snow', place: '초당', act: 'tea', time: 'day', elem: 'bloom', calm: true },
  { id: 7, name: '빗소리 책읽기형 서생', seal: '雨書', line: '비 오는 날을 좋아하는 사람', desc: '빗소리가 들리면 책을 펴요. 혼자만의 시간에서 힘을 얻고, 알게 된 것을 조용히 나누는 걸 좋아해요. 생각이 깊고 차분해요.', keys: ['사색', '차분함', '배움'], season: 'summer', hour: 14, weather: 'rain', place: '언덕 정자', act: 'book', time: 'day', elem: 'water', calm: true },
  { id: 8, name: '단풍길 산책형 유람객', seal: '楓遊', line: '발길 닿는 대로 즐기는 사람', desc: '계획보다 발길을 믿어요. 새로운 길, 새로운 사람에게 쉽게 마음을 열고, 어디를 가든 그곳의 좋은 점을 먼저 찾아내요.', keys: ['호기심', '활기', '개방'], season: 'autumn', hour: 11, weather: 'clear', place: '들꽃 들판', act: 'look', time: 'day', elem: 'bloom', calm: false },
  { id: 9, name: '나룻배 물안개형 어부', seal: '舟霧', line: '흐름에 몸을 맡기는 사람', desc: '안개 낀 물 위를 천천히 노 저어 가요. 서두르지 않고 흐름을 읽을 줄 알아서, 어려운 순간에도 차분하게 길을 찾아요.', keys: ['유연함', '침착함', '흐름'], season: 'spring', hour: 7, weather: 'mist', place: '나루', act: 'look', time: 'dawn', elem: 'water', calm: false },
  { id: 10, name: '반딧불 여름밤형 몽상가', seal: '螢夢', line: '작은 빛을 쫓는 사람', desc: '여름밤 반딧불을 따라가다 길을 잃어도 좋아해요. 상상이 많고 감수성이 풍부해서, 평범한 하루도 이야기로 만들어요.', keys: ['감수성', '상상', '설렘'], season: 'summer', hour: 21.8, weather: 'clear', place: '나무다리', act: 'look', time: 'night', elem: 'water', calm: false },
  { id: 11, name: '눈 덮인 솔숲형 고수', seal: '雪松', line: '말없이 곁을 지키는 사람', desc: '눈이 쌓여도 푸른 소나무처럼, 상황이 어떻든 제자리를 지켜요. 겉으론 무뚝뚝해도 가장 힘들 때 곁에 있는 사람이에요.', keys: ['듬직함', '의리', '침묵'], season: 'winter', hour: 16, weather: 'snow', place: '천년송', act: 'poem', time: 'dusk', elem: 'peak', calm: true },
];

/** eight questions; each answer leans toward a few types */
export const QUESTIONS: { q: string; a: [string, number[]][] }[] = [
  { q: '하루 중 가장 좋아하는 때는?', a: [['새벽 안개가 걷힐 무렵', [0, 3, 9]], ['볕 좋은 한낮', [2, 4, 8, 7, 6]], ['노을이 질 무렵', [5, 11]], ['달이 뜬 밤', [1, 10]]] },
  { q: '마음이 답답할 때 나는', a: [['물소리를 들으러 간다', [0, 9, 10, 7]], ['높은 곳에 올라간다', [3, 5, 11]], ['꽃 핀 길을 걷는다', [2, 8, 6]], ['조용한 숲에 숨는다', [4, 1]]] },
  { q: '쉬는 날 딱 하나만 한다면', a: [['늘어지게 낮잠', [2, 10]], ['책 한 권', [7, 4]], ['좋아하는 음악', [1, 5]], ['그냥 정처 없이 걷기', [8, 0, 9]]] },
  { q: '가장 좋아하는 계절은?', a: [['봄', [2, 0, 9]], ['여름', [3, 4, 7, 10]], ['가을', [1, 5, 8]], ['겨울', [6, 11]]] },
  { q: '여행을 간다면', a: [['계획 없이 발길 닿는 대로', [8, 9, 10]], ['아무도 없는 곳으로', [11, 3, 0]], ['좋아하는 사람과 함께라면 어디든', [5, 2]], ['머물 곳부터 꼼꼼히 고른다', [6, 7, 4, 1]]] },
  { q: '비가 오는 날이면', a: [['창가에서 빗소리를 듣는다', [7, 6]], ['우산 쓰고 산책을 나간다', [9, 4]], ['낮잠 자기 좋은 날', [2, 10]], ['비 갠 뒤 하늘을 기다린다', [0, 3, 5]]] },
  { q: '친구들 사이에서 나는', a: [['분위기를 띄우는 쪽', [5, 8, 2]], ['조용히 들어 주는 쪽', [1, 7, 11]], ['엉뚱한 생각을 내는 쪽', [10, 3]], ['든든하게 챙기는 쪽', [6, 4, 0, 9]]] },
  { q: '가장 마음이 놓이는 소리는', a: [['거문고 한 줄', [1, 5]], ['댓잎 스치는 바람', [4, 11]], ['쏟아지는 폭포', [0, 3]], ['풀벌레와 빗소리', [10, 7, 8, 9, 6, 2]]] },
];

/** the answers (one index per question) decide the type; ties go to whichever the last answers favoured */
/** how much each type can collect over all answers: scores are divided by it, so types that appear in fewer
 *  answers are just as likely to come out as those that appear in many */
const BALANCE = .85;   // every type now comes out 6-10% of the time over all 65,536 answer sets
const REACH = (() => { const r = new Array(TYPES.length).fill(0); for (const q of QUESTIONS) for (const [, ts] of q.a) ts.forEach((t, k) => { r[t] += (k === 0 ? 3 : 2) / q.a.length; }); return r; })();
export function decide(answers: number[]) {
  const score = new Array(TYPES.length).fill(0);
  answers.forEach((ai, qi) => { const opt = QUESTIONS[qi]?.a[ai]; if (!opt) return; opt[1].forEach((t, k) => { score[t] += ((k === 0 ? 3 : 2) + qi * .01) / Math.pow(REACH[t], BALANCE); }); });
  let best = 0; score.forEach((v, i) => { if (v > score[best]) best = i; });
  return TYPES[best];
}

/** how well two types walk together. Every pair is at least a good match (tier 2..4 of 0..4); each tier has several
 *  kind phrasings, chosen by the pair so the same two types always read the same way. */
const PAIR_WORDS: { title: string; text: string }[][] = [
  [],
  [],
  [ // tier 2 · 보통 이상
    { title: '차 한 잔 나눌 벗', text: '같이 있으면 마음이 편안해져요. 말이 없어도 어색하지 않은 사이예요.' },
    { title: '산책길이 즐거운 사이', text: '서로 다른 걸 좋아해서 함께 걸으면 늘 새로운 길이 열려요.' },
    { title: '서로를 물들이는 벗', text: '닮지 않은 듯 닮은 둘. 만날수록 서로의 좋은 점이 스며들어요.' },
    { title: '은은하게 오래 가는 사이', text: '요란하지 않지만 오래 곁에 두고 싶은, 은은한 인연이에요.' },
  ],
  [ // tier 3
    { title: '한 정자에 앉을 벗', text: '서로의 빈 곳을 채워 주는 짝이에요. 같이 걸으면 먼 길도 짧게 느껴져요.' },
    { title: '같은 노을을 보는 사이', text: '좋아하는 순간이 닮았어요. 아무 말 없이 같은 곳을 바라보기만 해도 좋아요.' },
    { title: '서로의 쉼터', text: '지칠 때 가장 먼저 생각나는 사이예요. 곁에 있으면 숨이 고르게 쉬어져요.' },
    { title: '웃음이 많은 벗', text: '만나면 시간 가는 줄 모르는 사이예요. 사소한 이야기도 즐거워져요.' },
  ],
  [ // tier 4
    { title: '오래 함께 거닐 벗', text: '좋아하는 때와 곳이 꼭 맞아요. 오래오래 함께 거닐 사이예요.' },
    { title: '천생연분 길동무', text: '발걸음 속도까지 꼭 맞는 길동무예요. 어디를 가도 함께라면 좋은 풍경이 돼요.' },
    { title: '마음이 통하는 지음(知音)', text: '거문고 소리만 듣고도 마음을 안다는 그런 벗이에요. 말하지 않아도 알아요.' },
    { title: '서로의 봄', text: '서로에게 봄 같은 사람이에요. 함께 있으면 꽃이 피듯 마음이 환해져요.' },
  ],
];
// ------------------------------------------------------------ words for seasons, hours, weather (cards, toasts, pairs)
export const SEASON_K: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export const WEATHER_K: Record<Weather, string> = { clear: '맑은 날', cloudy: '흐린 날', mist: '안개 낀 날', rain: '비 오는 날', snow: '눈 오는 날' };
export const hourK = (h: number) => h < 4.5 ? '깊은 밤' : h < 6.2 ? '새벽' : h < 9 ? '아침' : h < 11.5 ? '오전' : h < 13.5 ? '한낮' : h < 17 ? '오후' : h < 19.2 ? '해질녘' : h < 21.5 ? '저녁' : '밤';
const ACT_DOING: Record<Act, string> = { look: '풍경을 바라보는', tea: '차를 끓이는', zither: '거문고를 타는', poem: '시를 읊는', book: '책을 읽는', nap: '낮잠을 자는' };
const ACT_LIKE: Record<Act, string> = { look: '풍경 바라보기를', tea: '차 한 잔을', zither: '거문고 소리를', poem: '시 한 수를', book: '책 읽기를', nap: '낮잠을' };
const ELEM_BOTH: Record<Elem, string> = { water: '둘 다 물가를 좋아해서, 물소리만 있으면 말이 없어도 편해요.', peak: '둘 다 높은 곳을 좋아해서, 나란히 서서 같은 먼 산을 바라봐요.', bloom: '둘 다 꽃길을 좋아해서, 걷다 보면 발길이 자꾸 겹쳐요.' };
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
/** 을/를 after a word, by whether its last syllable ends in a consonant */
export const eul = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? '을' : '를'); };

/** Where two types meet: a landscape made of both. It is the same whichever of the two asks (the pair is put in
 *  order first), so two friends who look each other up see the same place and walk into the same landscape. */
export type Meet = { season: Season; hour: number; weather: Weather; place: string; name: string };
export function meetScene(a: WType, b: WType): Meet {
  if (a.id === b.id) return { season: a.season, hour: a.hour, weather: a.weather, place: a.place, name: `${SEASON_K[a.season]} ${hourK(a.hour)} · ${a.place}` };
  const [lo, hi] = a.id < b.id ? [a, b] : [b, a], flip = (lo.id * 7 + hi.id * 3) % 2 === 1;
  // the season: shared, or where one turns into the next (여름 + 가을 → 초가을), or for opposite seasons one of them
  const i = SEASONS.indexOf(lo.season), j = SEASONS.indexOf(hi.season), d = (j - i + 4) % 4;
  let season: Season, seasonName: string;
  if (d === 0) { season = lo.season; seasonName = SEASON_K[season]; }
  else if (d === 1 || d === 3) { season = d === 1 ? hi.season : lo.season; seasonName = '초' + SEASON_K[season]; }
  else { season = flip ? hi.season : lo.season; seasonName = SEASON_K[season]; }
  // the hour: halfway between theirs, the short way round the clock
  let h1 = lo.hour, h2 = hi.hour; if (Math.abs(h1 - h2) > 12) { if (h1 < h2) h1 += 24; else h2 += 24; }
  const hour = Math.round(((h1 + h2) / 2 % 24) * 10) / 10;
  // the weather: the one with more character, unless it would be snow outside winter
  let weather: Weather = lo.weather === hi.weather ? lo.weather : lo.weather === 'clear' ? hi.weather : hi.weather === 'clear' ? lo.weather : flip ? hi.weather : lo.weather;
  if (weather === 'snow' && season !== 'winter') weather = 'cloudy';
  const place = lo.place === hi.place ? lo.place : flip ? hi.place : lo.place;
  return { season, hour, weather, place, name: `${seasonName} ${hourK(hour)} · ${WEATHER_K[weather]} · ${place}` };
}

/** How well two types walk together, and why. `me` is whoever is reading. Every pair is at least a good match
 *  (tier 2..4 of 0..4); the title is one of several kind phrasings, chosen by the pair so it never changes. */
export function compat(me: WType, friend: WType) {
  const meet = meetScene(me, friend);
  if (me.id === friend.id) return { tier: 4, title: '거울 같은 벗', why: `둘 다 「${me.name}」. 좋아하는 때도, 곳도, 하는 일도 같아요.`, text: '말하지 않아도 같은 풍경을 보고 있는 사이예요.', meet };
  let s = 0;
  if (me.time === friend.time) s++;
  if (me.elem === friend.elem) s++;
  if (me.calm !== friend.calm) s++;                     // a quiet one and a lively one balance each other
  if (me.season === friend.season) s++;
  const tier = s >= 2 ? 4 : s === 1 ? 3 : 2 + ((me.id + friend.id) % 2);   // never below 2: even the most different pairs read well
  const words = PAIR_WORDS[tier], pick = words[(Math.min(me.id, friend.id) * 7 + Math.max(me.id, friend.id) * 3) % words.length];
  // why: when each likes to be out, then the one thing that matters most between them
  const when = me.season === friend.season && me.time === friend.time ? `둘 다 ${eul(SEASON_K[me.season] + ' ' + hourK(me.hour))} 기다려요.`
    : `${SEASON_K[me.season]} ${hourK(me.hour)}의 나, ${SEASON_K[friend.season]} ${hourK(friend.hour)}의 벗.`;
  const most = me.elem === friend.elem ? ELEM_BOTH[me.elem]
    : me.calm !== friend.calm ? `${me.calm ? '고요한 나와 활기찬 벗' : '활기찬 나와 고요한 벗'}, 서로의 걸음 속도를 배워 가요.`
    : me.act === friend.act ? `둘 다 ${ACT_LIKE[me.act]} 좋아해서, 한 정자에 앉으면 시간 가는 줄 몰라요.`
    : `나는 ${ACT_DOING[me.act].replace(/는$/, '고')}, 벗은 ${ACT_DOING[friend.act]} 사이. 한 정자에 앉아도 심심할 틈이 없어요.`;
  return { tier, title: pick.title, why: `${when} ${most}`, text: pick.text, meet };
}
/** the types that walk best with this one (for a result without a friend) */
export const bestWith = (a: WType) => TYPES.filter(b => b.id !== a.id).map(b => ({ b, c: compat(a, b) })).sort((x, y) => y.c.tier - x.c.tier).slice(0, 2).map(x => x.b);

// ------------------------------------------------------------ nicknames: two words from fixed lists, so nothing unkind can be made
export const NICK_A = ['졸린', '느긋한', '수줍은', '배부른', '꿈꾸는', '콧노래 하는', '산책하는', '달 보는', '차 마시는', '낮잠 자는', '노래하는', '동그란', '말랑한', '바람 타는', '꽃 든', '책 읽는'];
export const NICK_B = ['두루미', '다람쥐', '고양이', '수달', '너구리', '참새', '거북이', '사슴', '토끼', '부엉이', '오리', '반딧불이', '청설모', '까치', '잉어', '곰'];
export const nickName = (a: number, b: number) => `${NICK_A[a % NICK_A.length]} ${NICK_B[b % NICK_B.length]}`;

/** one kind per 산수 유형 (the same order as TYPES) */
export const TRACE_KINDS: { name: string; seal: string }[] = [
  { name: '돌탑', seal: '石' }, { name: '거문고 한 줄', seal: '琴' }, { name: '꽃잎 방석', seal: '花' }, { name: '바위에 적은 시 한 구절', seal: '詩' },
  { name: '대나무에 매단 글귀', seal: '竹' }, { name: '김이 나는 찻잔', seal: '茶' }, { name: '매화 가지', seal: '梅' }, { name: '펼쳐 둔 책', seal: '書' },
  { name: '단풍잎 책갈피', seal: '楓' }, { name: '종이배', seal: '舟' }, { name: '반딧불 유리병', seal: '螢' }, { name: '솔방울 더미', seal: '松' },
]
