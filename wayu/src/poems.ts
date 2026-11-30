// Short poems the scholar writes when you sit down with paper and brush, chosen by the season, the hour and the weather.
import { Season } from './paint';

const BY_SEASON: Record<Season, string[][]> = {
  spring: [
    ['꽃잎 하나', '찻잔에 내려앉으니', '봄이 먼저 마신다'],
    ['진달래 붉은 언덕', '바람이 지나가며', '제 이름을 부른다'],
    ['얼음 풀린 개울가', '물소리 한 줌 떠서', '마음을 헹군다'],
    ['벚꽃 그늘 아래', '할 일을 잊었더니', '하루가 길어졌다'],
    ['새 잎 돋는 가지마다', '연둣빛 먹을 찍어', '봄을 그려 둔다'],
  ],
  summer: [
    ['소나기 지나간 자리', '흙냄새 피어오르고', '새가 다시 운다'],
    ['연잎 위 물방울', '굴러가다 멈추니', '나도 따라 멈춘다'],
    ['메밀꽃 하얀 밤', '달빛을 소금처럼', '들판에 뿌려 두었다'],
    ['그늘 한 평', '바람 한 줄기면', '여름도 넉넉하다'],
  ],
  autumn: [
    ['기러기 줄지어', '하늘에 글을 쓰니', '나는 읽기만 한다'],
    ['단풍 한 잎', '물 위에 띄워 보내고', '소식은 묻지 않는다'],
    ['억새 흰 머리', '바람에 빗질하며', '저녁을 맞는다'],
    ['감 하나 남겨 둔', '가지 끝 까치밥에', '가을이 머문다'],
  ],
  winter: [
    ['눈 덮인 산', '발자국 하나 없이', '마음도 그렇다'],
    ['매화 한 송이', '추위 속에 먼저 피어', '봄을 데려온다'],
    ['화로에 밤 굽는 소리', '창밖엔 눈 내리고', '이야기는 길어진다'],
  ],
};
const DAWN = [['새벽 안개 걷히며', '봉우리 하나씩', '이름을 되찾는다']];
const DUSK = [['해 지는 벼랑 끝', '구름 바다 붉게 물들어', '하루를 덮어 준다']];
const NIGHT = [['달 하나 하늘에', '하나는 호수에', '또 하나는 찻잔에'], ['별이 내려와', '풀잎마다 앉으니', '밤이 환하다']];
const RAIN = [['빗소리 처마에', '차 한 잔 식는 동안', '생각도 젖는다']];
const MIST = [['안개 속을 걸으면', '길은 한 걸음씩만', '보여 주어도 된다']];

let last = '';
export function pickPoem(season: Season, hour: number, weather: string) {
  const pool = [...BY_SEASON[season]];
  if (hour > 4.5 && hour < 7.5) pool.push(...DAWN);
  if (hour > 17.5 && hour < 19.8) pool.push(...DUSK);
  if (hour > 20 || hour < 4.5) pool.push(...NIGHT, ...NIGHT);
  if (weather === 'rain') pool.push(...RAIN, ...RAIN);
  if (weather === 'mist') pool.push(...MIST, ...MIST);
  let p = pool[Math.floor(Math.random() * pool.length)];
  for (let i = 0; i < 5 && p.join() === last; i++) p = pool[Math.floor(Math.random() * pool.length)];
  last = p.join(); return p;
}
