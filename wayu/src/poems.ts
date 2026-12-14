// Classical 시조 the scholar copies out with a brush, chosen by the season, the hour and the weather.
// Texts are Joseon-era sijo in common modern spelling. Each line (장) is split into its two halves (구) with ' / ',
// so a narrow screen breaks a line only between halves, never in the middle of a word.
import { Season } from './paint';

export type Sijo = { lines: string[]; by: string; title?: string; season?: Season; time?: 'dawn' | 'night'; water?: boolean };

export const SIJO: Sijo[] = [
  // 맹사성 「강호사시가」: one for each season
  { by: '맹사성', title: '강호사시가', season: 'spring', lines: ['강호에 봄이 드니 / 미친 흥이 절로 난다', '탁료계변에 / 금린어 안주로다', '이 몸이 한가하옴도 / 역군은이샷다'] },
  { by: '맹사성', title: '강호사시가', season: 'summer', lines: ['강호에 여름이 드니 / 초당에 일이 없다', '유신한 강파는 / 보내나니 바람이로다', '이 몸이 서늘하옴도 / 역군은이샷다'] },
  { by: '맹사성', title: '강호사시가', season: 'autumn', lines: ['강호에 가을이 드니 / 고기마다 살져 있다', '소정에 그물 실어 / 흘리 띄워 던져 두고', '이 몸이 소일하옴도 / 역군은이샷다'] },
  { by: '맹사성', title: '강호사시가', season: 'winter', lines: ['강호에 겨울이 드니 / 눈 깊이 자히 넘는다', '삿갓 비스듬히 쓰고 / 누역으로 옷을 삼아', '이 몸이 춥지 아니하옴도 / 역군은이샷다'] },
  // spring
  { by: '이조년', title: '다정가', season: 'spring', time: 'night', lines: ['이화에 월백하고 / 은한이 삼경인 제', '일지춘심을 / 자규야 알랴마는', '다정도 병인 양하여 / 잠 못 들어 하노라'] },
  { by: '조식', season: 'spring', water: true, lines: ['두류산 양단수를 / 예 듣고 이제 보니', '도화 뜬 맑은 물에 / 산영조차 잠겼어라', '아희야 무릉이 어디오 / 나는 옌가 하노라'] },
  { by: '남구만', season: 'spring', time: 'dawn', lines: ['동창이 밝았느냐 / 노고지리 우지진다', '소 치는 아이는 / 상기 아니 일었느냐', '재 너머 사래 긴 밭을 / 언제 갈려 하느니'] },
  // summer
  { by: '윤선도', title: '오우가', season: 'summer', lines: ['나무도 아닌 것이 / 풀도 아닌 것이', '곧기는 뉘 시키며 / 속은 어이 비었는가', '저렇게 사시에 푸르니 / 그를 좋아하노라'] },
  { by: '윤선도', title: '오우가', season: 'summer', water: true, lines: ['구름 빛이 좋다 하나 / 검기를 자주 한다', '바람 소리 맑다 하나 / 그칠 적이 하노매라', '좋고도 그칠 뉘 없기는 / 물뿐인가 하노라'] },
  // autumn
  { by: '월산대군', season: 'autumn', time: 'night', water: true, lines: ['추강에 밤이 드니 / 물결이 차노매라', '낚시 드리치니 / 고기 아니 무노매라', '무심한 달빛만 싣고 / 빈 배 저어 오노라'] },
  { by: '윤선도', title: '오우가', season: 'autumn', lines: ['꽃은 무슨 일로 / 피면서 쉬이 지고', '풀은 어이하여 / 푸르는 듯 누르나니', '아마도 변치 아닐손 / 바위뿐인가 하노라'] },
  // winter
  { by: '신흠', season: 'winter', time: 'night', lines: ['산촌에 눈이 오니 / 돌길이 묻혔어라', '시비를 열지 마라 / 날 찾을 이 뉘 있으리', '밤중만 일편명월이 / 긔 벗인가 하노라'] },
  { by: '안민영', title: '매화사', season: 'winter', lines: ['어리고 성근 가지 / 너를 믿지 않았더니', '눈 기약 능히 지켜 / 두세 송이 피었구나', '촉 잡고 가까이 사랑할 제 / 암향조차 부동터라'] },
  { by: '윤선도', title: '오우가', season: 'winter', lines: ['더우면 꽃 피고 / 추우면 잎 지거늘', '솔아 너는 어찌 / 눈서리를 모르는다', '구천에 뿌리 곧은 줄을 / 글로 하여 아노라'] },
  { by: '황진이', season: 'winter', time: 'night', lines: ['동짓달 기나긴 밤을 / 한 허리를 버혀 내어', '춘풍 이불 아래 / 서리서리 넣었다가', '어론 님 오신 날 밤이어든 / 굽이굽이 펴리라'] },
  // any season
  { by: '성혼', lines: ['말 없는 청산이요 / 태 없는 유수로다', '값 없는 청풍이요 / 임자 없는 명월이라', '이 중에 병 없는 이 몸이 / 분별 없이 늙으리라'] },
  { by: '송순', lines: ['십 년을 경영하여 / 초려삼간 지어 내니', '나 한 칸 달 한 칸에 / 청풍 한 칸 맡겨 두고', '강산은 들일 데 없으니 / 둘러 두고 보리라'] },
  { by: '이황', title: '도산십이곡', lines: ['이런들 어떠하며 / 저런들 어떠하리', '초야우생이 / 이렇다 어떠하리', '하물며 천석고황을 / 고쳐 무엇하리'] },
  { by: '이황', title: '도산십이곡', water: true, lines: ['청산은 어찌하여 / 만고에 푸르르며', '유수는 어찌하여 / 주야에 긋지 아니는고', '우리도 그치지 마라 / 만고상청 하리라'] },
  { by: '윤선도', title: '오우가', lines: ['내 벗이 몇이나 하니 / 수석과 송죽이라', '동산에 달 오르니 / 그 더욱 반갑구나', '두어라 이 다섯 밖에 / 또 더하여 무엇하리'] },
  { by: '윤선도', title: '오우가', time: 'night', lines: ['작은 것이 높이 떠서 / 만물을 다 비추니', '밤중의 광명이 / 너만한 이 또 있느냐', '보고도 말 아니하니 / 내 벗인가 하노라'] },
  { by: '황진이', water: true, lines: ['청산리 벽계수야 / 수이 감을 자랑 마라', '일도 창해하면 / 다시 오기 어려우니', '명월이 만공산하니 / 쉬어 간들 어떠리'] },
  { by: '이현보', title: '어부단가', water: true, lines: ['이 중에 시름없으니 / 어부의 생애로다', '일엽편주를 / 만경파에 띄워 두고', '인세를 다 잊었거니 / 날 가는 줄을 알랴'] },
];

let last = -1;
/** a 시조 that suits where and when you are sitting: this season's (or any season's), favouring the hour and nearby water */
export function pickPoem(season: Season, hour: number, nearWater: boolean) {
  const t = hour > 4.5 && hour < 7.5 ? 'dawn' : hour > 20 || hour < 4.5 ? 'night' : null;
  const pool: number[] = [];
  SIJO.forEach((s, i) => {
    if (s.season && s.season !== season) return;
    if (s.time && s.time !== t) return;
    let w = s.season ? 3 : 2; if (s.time) w += 3; if (s.water && nearWater) w += 2;
    for (let k = 0; k < w; k++) pool.push(i);
  });
  let i = pool[Math.floor(Math.random() * pool.length)];
  for (let n = 0; n < 6 && i === last; n++) i = pool[Math.floor(Math.random() * pool.length)];
  last = i; return SIJO[i];
}
