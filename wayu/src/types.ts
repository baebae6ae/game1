// 나의 쉼 유형: eight everyday moments (a plan falls through, thirty-seven unread messages...) settle on one of twelve
// ways of resting, each drawn as a wanderer with a landscape of their own on the highland: the rest they need. Two types
// make a pair with a small scene of its own (pairs.ts).
import type { Season } from './paint';
import type { Weather } from './sky';
import type { Act } from './walker';
import { PAIRS } from './pairs';

export type WType = {
  /** name: two letters that sound like something else, and who they are. no/but: "it is not that..., it is this": the
   *  misreading waved off, then what it really means (said the way one tells a friend). seal: the two letters in hanja */
  /** nick: the noun the pair scenes call them by; said: what they are always saying; need: the rest that would do them good */
  id: number; name: string; nick: string; seal: string; no: string; but: string; line: string; said: string; desc: string; need: string; keys: string[];
  season: Season; hour: number; weather: Weather; place: string; act: Act;
};

/** `place` is where the rest they need is found; resolved to coordinates by the game (pavilion names or a few named spots) */
export const TYPES: WType[] = [
  { id: 0, name: '조조 나그네', nick: '나그네', seal: '早朝', no: '삼국지 조조는 아니고', but: '쉬는 날에도 조조할인 시간에 눈떠', line: '알람은 껐는데 눈은 떠졌다', said: '벌써 일어났냐고? 응, 빨래도 돌렸어',
    desc: '출근하는 날엔 그렇게 힘들더니 쉬는 날엔 새벽에 눈이 번쩍 떠져요. 남들이 일어날 즈음이면 하루치 일을 다 해 놓고 뿌듯해하죠. 대신 저녁 아홉 시면 말수가 줄어요.',
    need: '할 일 없이 맞는 아침. 폭포 소리만 듣고 아무것도 시작하지 않기', keys: ['새벽형', '혼자 뿌듯', '아홉 시 방전'], season: 'spring', hour: 5.7, weather: 'clear', place: '폭포 정자', act: 'look' },
  { id: 1, name: '할증 은자', nick: '은자', seal: '割增', no: '돈 더 받는 건 아니고', but: '밤 11시부터 기운에 할증 붙어', line: '모두 잠들면 비로소 내 하루가 시작된다', said: '지금 자면 하루가 너무 아깝잖아',
    desc: '낮에는 조용하다가 다들 잠들 때쯤 눈이 맑아져요. 밤의 고요가 아까워서 조금만 더, 조금만 더 하다가 내일의 나에게 미안해지죠. 그래도 그 시간에 듣는 노래 한 곡이 하루를 버티게 해요.',
    need: '일찍 찾아온 밤. 달 뜬 호숫가에서 거문고 한 줄 듣고 제때 잠들기', keys: ['올빼미', '혼자만의 밤', '내일의 나 미안'], season: 'autumn', hour: 21.5, weather: 'clear', place: '호숫가 정자', act: 'zither' },
  { id: 2, name: '대자 한량', nick: '한량', seal: '大字', no: '큰사람은 아니고', but: '집에 오면 큰대자로 뻗어', line: '앉을 수 있으면 눕고, 누우면 잔다', said: '일단 좀 누워서 생각해 보자',
    desc: '쉬는 재능만큼은 타고났어요. 침대에서 소파까지가 오늘의 외출이고, "이제 일어나야지"는 세 시간째 말만 하고 있죠. 그런데 곁에 있으면 이상하게 다들 어깨에 힘이 빠져요. 그것도 재주예요.',
    need: '죄책감 없는 낮잠. 꽃그늘에서 푹 자고 개운하게 일어나기', keys: ['눕기 고수', '느긋함', '세 시간째 일어나는 중'], season: 'spring', hour: 13, weather: 'clear', place: '꽃동산 정자', act: 'nap' },
  { id: 3, name: '부재 시인', nick: '시인', seal: '不在', no: '어디 간 건 아니고', but: '몸은 여기 있는데 정신만 외출했어', line: '쉬긴 쉬었는데 뭘 했는지 기억이 없다', said: '미안, 방금 뭐라고 했어?',
    desc: '창밖을 잠깐 봤을 뿐인데 해가 졌어요. 몸은 여기 있어도 생각은 벌써 세 나라쯤 다녀왔죠. 엉뚱해 보여도 좋은 생각은 꼭 그 멍한 시간에 나와요. 잊어버리기 전에 적어 두기만 하면요.',
    need: '마음껏 멍 때려도 되는 곳. 구름바다 앞에서 아무 생각이나 흘려보내기', keys: ['딴생각', '상상력', '방금 뭐라고?'], season: 'summer', hour: 6.4, weather: 'mist', place: '북쪽 벼랑 정자', act: 'poem' },
  { id: 4, name: '정각 선비', nick: '선비', seal: '正刻', no: '바쁜 건 아니고', but: '지금 1시\u00a058분이라 두\u00a0시 정각부터 쉬려고', line: '열한 시부터 한 시까지 휴식, 정각에 시작', said: '괜찮아, 비 올 때 갈 곳도 정해 뒀어',
    desc: '쉬는 것도 제대로 해야 마음이 편해요. 동선을 맞추고, 문 여는 시간을 확인하고, 비가 올 때 갈 곳까지 정해 두죠. 덕분에 곁에 있는 사람은 참 편한데, 가게가 임시휴업이면 마음도 잠깐 휴업해요.',
    need: '계획 없는 한나절. 대숲에 앉아 바람이 부는 대로 두기', keys: ['계획형 휴식', '꼼꼼함', '임시휴업에 약함'], season: 'summer', hour: 15, weather: 'cloudy', place: '대숲', act: 'book' },
  { id: 5, name: '서론 이야기꾼', nick: '이야기꾼', seal: '序論', no: '논문 쓰는 건 아니고', but: '두\u00a0시간째 수다가 아직 서론이야', line: '집에서 쉬면 오히려 더 피곤하다', said: '나와, 딱 차 한 잔만',
    desc: '혼자 누워 있으면 기운이 빠져요. 얼굴을 보고 밀린 이야기를 쏟아 내야 비로소 쉰 것 같죠. "딱 한 잔만"으로 시작해 막차 시간을 확인하게 만드는 사람이지만, 헤어질 땐 모두 웃고 있어요.',
    need: '말이 없어도 편한 시간. 노을 앞에 나란히 앉아 차 한 잔', keys: ['사람 충전', '딱 한 잔만', '정이 많음'], season: 'autumn', hour: 18.2, weather: 'clear', place: '서쪽 벼랑 정자', act: 'tea' },
  { id: 6, name: '자가 주인장', nick: '주인장', seal: '自家', no: '집을 산 건 아니고', but: '집에서 안 나가', line: '집에 있어도 집에 가고 싶다', said: '나 지금 집. 앞으로도 집',
    desc: '신발을 신는 순간부터 돌아올 생각을 해요. 집에는 좋아하는 담요와 컵, 몸에 딱 맞는 자리가 다 있으니까요. 나가기까지가 어렵지 막상 나가면 제일 잘 놀아서, 친구들은 조금 억울해해요.',
    need: '내 집 같은 바깥. 눈 내린 초당에서 따뜻한 차 앞에 앉기', keys: ['집이 최고', '담요 한 장', '나가면 잘 놂'], season: 'winter', hour: 10, weather: 'snow', place: '초당', act: 'tea' },
  { id: 7, name: '우천 서생', nick: '서생', seal: '雨天', no: '비 온다는 건 아니고', but: '약속 날 우천 취소만 기다려', line: '답장은 “아쉽다”, 마음은 만세', said: '아 정말? 너무 아쉽다. 다음에 꼭 보자!',
    desc: '약속을 잡을 땐 진심이었어요. 그런데 날이 다가올수록 비가 왔으면 좋겠죠. 취소 연락을 받으면 아쉬운 얼굴로 잠옷을 다시 입어요. 사람이 싫은 게 아니라 혼자 있는 시간이 꼭 필요한 거예요. 만나면 누구보다 다정하니까요.',
    need: '아무 약속 없는 비 오는 날. 언덕 정자에서 빗소리 들으며 책 읽기', keys: ['속으로 만세', '혼자 충전', '만나면 다정'], season: 'summer', hour: 14, weather: 'rain', place: '언덕 정자', act: 'book' },
  { id: 8, name: '만보 유람객', nick: '유람객', seal: '漫步', no: '운동하는 건 아니고', but: '쉬러 가서 이만\u00a0보 걸었어', line: '쉬러 왔는데 왜 다리가 아프지', said: '온 김에 저기까지만 가 보자',
    desc: '쉬는 날일수록 밖으로 나가요. "온 김에"가 입에 붙어서, 카페 하나 가려다 동네를 한 바퀴 돌죠. 월요일에 제일 피곤한 사람이지만 이야깃거리도 제일 많아요. 같이 간 친구의 발은 조금 걱정해 주세요.',
    need: '걷다가 멈추는 연습. 들꽃 들판에 앉아 지나온 길 바라보기', keys: ['온 김에', '호기심', '월요일 방전'], season: 'autumn', hour: 11, weather: 'clear', place: '들꽃 들판', act: 'look' },
  { id: 9, name: '잠잠 어부', nick: '어부', seal: '潛潛', no: '자는 건 아니고', but: '단톡방에서만 잠잠해', line: '안 읽은 메시지 37개, 마음은 잔잔', said: '미안, 이제 봤어',
    desc: '쉬는 날엔 휴대폰도 같이 쉬어요. 알림은 쌓이는데 마음은 호수처럼 잔잔하죠. "이제 봤어"는 절반만 사실이지만, 누가 미운 게 아니라 숨을 고르는 중이에요. 물 위로 올라오면 아무 일 없었다는 듯 다정해요.',
    need: '아무도 찾지 않는 아침. 물안개 낀 나루에서 배에 몸 맡기기', keys: ['연락 두절', '잔잔함', '이제 봤어'], season: 'spring', hour: 7, weather: 'mist', place: '나루', act: 'look' },
  { id: 10, name: '일편 몽상가', nick: '몽상가', seal: '一篇', no: '일편단심은 아니고', but: '딱 한\u00a0편만 더 보다 해\u00a0떴어', line: '쉬려고 켠 영상이 벌써 서른 개째', said: '이것만 보고 진짜 잘게',
    desc: '짧은 영상 하나로 시작했는데 어느새 남의 집 고양이 이름까지 알게 됐어요. 작은 빛을 따라가다 보면 시간이 훌쩍 가죠. 재미있는 걸 제일 먼저 찾아 보내 주는 사람이라, 친구들의 대화방은 덕분에 심심할 틈이 없어요.',
    need: '화면 대신 반딧불. 여름밤 나무다리에서 작은 빛 세어 보기', keys: ['하나만 더', '재미 배달', '충전기 필수'], season: 'summer', hour: 21.8, weather: 'clear', place: '나무다리', act: 'look' },
  { id: 11, name: '무휴 고수', nick: '고수', seal: '無休', no: '무술 고수는 아니고', but: '쉬는 날에도 연중무휴야', line: '쉬고 있는데 왜 불안하지', said: '괜찮아, 이것만 하고 쉴게',
    desc: '가만히 있으면 뭔가 빠뜨린 것 같아요. 쉬는 날에도 괜히 메일을 열어 보고, 남의 일까지 슬쩍 챙기죠. 다들 이 사람에게 기대는데 정작 본인은 "이것만 하고"를 입에 달고 살아요. 오늘은 누가 먼저 챙겨 줄 차례예요.',
    need: '아무것도 안 해도 괜찮은 오후. 눈 덮인 천년송 아래 가만히 서 있기', keys: ['이것만 하고', '듬직함', '쉬면 불안'], season: 'winter', hour: 16, weather: 'snow', place: '천년송', act: 'poem' },
];

/** each type's reading page: /types/<slug>/ */
export const SLUGS = ['jojo', 'haljeung', 'daeja', 'bujae', 'jeonggak', 'seoron', 'jaga', 'ucheon', 'manbo', 'jamjam', 'ilpyeon', 'muhyu'];

/** eight questions about real moments; each answer leans toward a few types (the first strongest) */
export const QUESTIONS: { q: string; a: [string, number[]][] }[] = [
  { q: '쉬는 날 아침, 눈을 떴다. 지금 몇 시?', a: [['여섯 시. 왜 깼지…', [0, 11]], ['아홉 시. 딱 계획한 시간', [4, 8]], ['열한 시. 아직 아침이다', [2, 7, 5]], ['모르겠다. 어제 언제 잤더라', [10, 1, 3]]] },
  { q: '오늘 약속이 갑자기 취소됐다. 솔직한 내 마음은?', a: [['“아쉽다” 보내고 잠옷으로 갈아입는다', [7, 6]], ['바로 다른 사람에게 전화한다', [5, 8]], ['잘됐다, 밀린 일이나 하자', [11, 4, 0]], ['약속이 있었나? 깜빡 잊고 있었다', [3, 9]]] },
  { q: '누워서 휴대폰을 켰다. 한 시간 뒤 나는?', a: [['아직 보고 있다. 하나만 더', [10, 1]], ['얼굴에 떨어뜨리고 잠들었다', [2]], ['알림만 지우고 도로 껐다', [9, 6]], ['누워 있기 찔려서 일어났다', [11, 0, 8]]] },
  { q: '친구가 묻는다. “주말에 뭐 했어?”', a: [['“집에 있었어.” 사실 제일 행복했다', [6, 7]], ['“잠깐 나갔다가 이만 보 걸었어”', [8, 0]], ['“어… 나 뭐 했지?”', [3, 2, 9]], ['“말도 마, 들어 봐.” 한 시간짜리다', [5, 10]]] },
  { q: '단체 대화방에 안 읽은 메시지가 37개', a: [['내일의 내가 읽을 것이다', [9, 7]], ['그중 스무 개는 내가 보냈다', [5, 10]], ['다 읽고 답장하는 걸 잊었다', [3, 1, 2]], ['밀린 것부터 차례로 답한다', [4, 11, 0]]] },
  { q: '드디어 여행! 첫날 아침의 나는?', a: [['이미 동네 한 바퀴 돌고 왔다', [0, 8]], ['오늘 일정표를 다시 확인한다', [4, 11]], ['숙소가 너무 좋다. 꼭 나가야 하나', [6, 2, 7]], ['발길 닿는 대로. 어디든 되겠지', [9, 3, 5]]] },
  { q: '일요일 밤 열한 시', a: [['이제야 내 시간이다. 잠이 안 온다', [1, 10]], ['벌써 깊이 잠들었다', [0, 2]], ['내일 할 일을 미리 적고 있다', [11, 4]], ['주말이 왜 벌써 끝났는지 따지는 중', [6, 8, 5]]] },
  { q: '하루가 통째로 비었다. 아무도 안 말리면?', a: [['불 끄고 좋아하는 노래나 책', [1, 7]], ['사람들을 불러 모은다', [5, 8]], ['물이나 산을 보며 가만히 있는다', [9, 3]], ['이불 속에서 나오지 않는다', [2, 6, 10]]] },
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

// ------------------------------------------------------------ words for seasons, hours, weather (cards, toasts, pairs)
export const SEASON_K: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export const WEATHER_K: Record<Weather, string> = { clear: '맑은 날', cloudy: '흐린 날', mist: '안개 낀 날', rain: '비 오는 날', snow: '눈 오는 날' };
export const hourK = (h: number) => h < 4.5 ? '깊은 밤' : h < 6.2 ? '새벽' : h < 9 ? '아침' : h < 11.5 ? '오전' : h < 13.5 ? '한낮' : h < 17 ? '오후' : h < 19.2 ? '해질녘' : h < 21.5 ? '저녁' : '밤';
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

/** How two ways of resting get on: the pair's own scene (pairs.ts), never below a good match (tier 2..4 of 0..4),
 *  and the landscape where they meet. The same whichever of the two asks. */
export function compat(me: WType, friend: WType) {
  const [tier, title, text] = PAIRS[`${Math.min(me.id, friend.id)}-${Math.max(me.id, friend.id)}`];
  return { tier, title, text, meet: meetScene(me, friend) };
}
const byTier = (a: WType, sign: number) => TYPES.filter(b => b.id !== a.id).sort((x, y) => sign * (compat(a, x).tier - compat(a, y).tier) || (x.id - a.id + 12) % 12 - (y.id - a.id + 12) % 12);
/** the types that rest best beside this one, and the one whose pace is the most different (for a result without a friend) */
export const bestWith = (a: WType) => byTier(a, -1).slice(0, 2);
export const farFrom = (a: WType) => byTier(a, 1)[0];
/** 이래 / 래 after a name ("나는 「…」이래") */
/** "비 온다는 건 아니고, 약속 날 우천 취소만 기다려" */
export const twist = (t: WType) => `${t.no}, ${t.but}`;
export const irae = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이래' : '래'; };

// ------------------------------------------------------------ nicknames: two words from fixed lists, so nothing unkind can be made
export const NICK_A = ['졸린', '느긋한', '수줍은', '배부른', '꿈꾸는', '콧노래 하는', '산책하는', '달 보는', '차 마시는', '낮잠 자는', '노래하는', '동그란', '말랑한', '바람 타는', '꽃 든', '책 읽는'];
export const NICK_B = ['두루미', '다람쥐', '고양이', '수달', '너구리', '참새', '거북이', '사슴', '토끼', '부엉이', '오리', '반딧불이', '청설모', '까치', '잉어', '곰'];
export const nickName = (a: number, b: number) => `${NICK_A[a % NICK_A.length]} ${NICK_B[b % NICK_B.length]}`;

/** one kind per 쉼 유형 (the same order as TYPES) */
export const TRACE_KINDS: { name: string; seal: string }[] = [
  { name: '돌탑', seal: '돌' }, { name: '거문고 한 줄', seal: '줄' }, { name: '꽃잎 방석', seal: '꽃' }, { name: '바위에 적은 시 한 구절', seal: '시' },
  { name: '대나무에 매단 글귀', seal: '글' }, { name: '김이 나는 찻잔', seal: '차' }, { name: '매화 가지', seal: '매' }, { name: '펼쳐 둔 책', seal: '책' },
  { name: '단풍잎 책갈피', seal: '잎' }, { name: '종이배', seal: '배' }, { name: '반딧불 유리병', seal: '빛' }, { name: '솔방울 더미', seal: '솔' },
]
/** what someone of this type leaves behind. (Kept here, away from the 3D code, so the test can be shown before that is loaded) */
export const traceKind = (ty: number) => TRACE_KINDS[ty] || TRACE_KINDS[0];
