// Writes the plain pages that sit beside the game: 소개 (about, with every 산수 유형) and 개인정보처리방침 (privacy).
// They are ordinary HTML so search engines and ad reviewers can read them. Run after changing the types or the policy.
// CONTACT: the address shown for questions about privacy (fill it in; leave empty to omit the line).
import { writeFileSync, readFileSync } from 'node:fs';
const CONTACT = 'contact@wayuwalk.com';
const SITE = 'https://wayuwalk.com/';
const root = new URL('../public/', import.meta.url).pathname;
const types = Array.from({ length: 12 }, (_, i) => JSON.parse(readFileSync(new URL(`./og-data/t${i}.json`, import.meta.url), 'utf8')));
const shell = (title, desc, body) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="${SITE}og/wayu.jpg">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nanum+Brush+Script&family=Gowun+Batang:wght@400;700&display=swap">
<style>
:root{--paper:#ebe3d1;--ink:#1b1820;--ink2:#4a4552;--mute:#6d6676;--line:rgba(27,24,32,.18);--seal:#b3262b}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.75 "Gowun Batang","Noto Serif KR",serif;word-break:keep-all}
main{max-width:720px;margin:0 auto;padding:28px 20px 60px}
h1{font:400 56px/1 "Nanum Brush Script",serif;margin:.2em 0 .1em}h2{font:400 34px/1.2 "Nanum Brush Script",serif;margin:1.6em 0 .3em}h3{margin:1.2em 0 .2em;font-size:17px}
.seal{display:inline-block;background:var(--seal);color:var(--paper);font-weight:700;font-size:14px;line-height:1.05;padding:5px;border-radius:3px;vertical-align:top}
.sub{color:var(--ink2)}a{color:var(--seal)}small,.mute{color:var(--mute)}
.types{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;margin-top:10px}
.t{border:1px solid var(--line);border-radius:4px;padding:10px 12px;background:rgba(255,255,255,.25)}.t img{width:100%;border-radius:2px;display:block}
.t b{font:400 26px/1.1 "Nanum Brush Script",serif;display:block;margin-top:6px}.t p{margin:.2em 0;font-size:14px;color:var(--ink2)}
.go{display:inline-block;font:400 28px/1 "Nanum Brush Script",serif;background:var(--seal);color:var(--paper);text-decoration:none;padding:9px 26px 7px;border-radius:4px 2px 6px 2px;margin:14px 0}
nav{display:flex;gap:16px;font-size:14px;margin-bottom:8px}
</style></head><body><main>
<nav><a href="../">와유로 가기</a><a href="../about/">소개</a><a href="../privacy/">개인정보처리방침</a></nav>
${body}
</main></body></html>
`;
writeFileSync(`${root}about/index.html`, shell('와유 소개 · 누워서 노니는 산수', '수묵 산수화 속 구름 위 고원을 천천히 거니는 웹 산책. 나의 산수 유형 12가지, 즐기는 법, 함께 거닐기.', `
<h1>와유 <span class="seal">臥<br>遊</span></h1>
<p class="sub">누워서 노니는 산수</p>
<p>옛사람들은 산수화를 방에 걸어 두고 누워서 그 그림 속을 거닐었습니다. 이를 <b>와유(臥遊)</b>라고 합니다. 와유는 그 마음을 빌려 온, 수묵화로 그린 구름 위 고원을 천천히 거니는 웹 산책입니다. 점수도 목표도 없습니다. 걷다가, 앉았다가, 쉬어 가면 됩니다.</p>
<a class="go" href="../">그림 속으로</a>
<h2>거닐 곳</h2>
<p>사방이 트인 고원 가장자리 벼랑에 서면 발아래로 운해가 깔리고, 구름 위로 먼 봉우리들이 겹겹이 솟아 있습니다. 바위 언덕에서 떨어지는 폭포, 개울과 나무다리, 징검다리, 연꽃 피는 호수와 나룻배, 대숲과 천년송, 호숫가 초당, 그리고 언덕과 벼랑 끝에 놓인 일곱 채의 정자가 있습니다.</p>
<p>계절마다 풍경이 바뀝니다. 봄에는 진달래와 유채, 벚꽃길이 피고, 여름에는 수국과 메밀꽃, 연꽃과 반딧불이, 가을에는 코스모스와 억새, 단풍이, 겨울에는 눈 덮인 소나무 사이로 붉은 매화가 핍니다. 새벽 안개, 한낮, 노을, 달밤, 비와 눈까지 시간과 날씨도 직접 고를 수 있습니다.</p>
<h2>즐기는 법</h2>
<h3>정자에 앉아 선비놀음</h3>
<p>아무 데서나, 혹은 정자에서 앉으면 시간이 천천히 흐르고, 바라보기·차 한 잔·거문고·시조 한 수·책 읽기·낮잠 가운데 하나를 고를 수 있습니다. '시조 한 수'를 고르면 맹사성, 윤선도, 이황, 황진이 같은 옛사람의 시조가 붓글씨로 한 자씩 써집니다.</p>
<h3>길가의 먹거리</h3>
<p>길가에 계절 먹거리가 놓여 있습니다. 봄에는 찐 감자와 쑥떡, 진달래 화전, 여름에는 찰옥수수와 수박, 가을에는 군밤과 홍시, 겨울에는 군고구마와 곶감을 주워 먹을 수 있습니다.</p>
<h3>함께 거닐기</h3>
<p>같은 고원에 들어온 다른 사람들이 선비의 모습으로 보입니다. 말 대신 읍하기·손 흔들기·고개 숙이기와 정해진 몇 마디("좋은 날이오", "쉬어 가시오")로 인사를 나눕니다. 누군가 정자에 앉으면 처마 밑에 등불이 켜지고 차 끓이는 연기가 피어올라, 멀리서도 그곳에 누가 쉬고 있는지 알 수 있습니다.</p>
<p>벗에게 링크를 보내 두면 언제 들어와도 괜찮습니다. 벗이 고원에 오면 "벗이 고원에 있어요" 알림이 뜨고, 한 번 누르면 벗의 곁으로 갑니다. 링크로 다녀간 벗은 '벗 목록'에 모여 서로의 유형과 궁합, 둘이 만나는 풍경을 볼 수 있습니다. 정자나 초당처럼 이름 있는 곳에 앉았다 일어나면 내 유형의 흔적이 남습니다. 노을 차 한 잔형은 김이 나는 찻잔을, 반딧불 여름밤형은 반딧불 유리병을, 단풍길 산책형은 단풍잎 책갈피를 남기는 식으로 유형마다 다릅니다. 아직 보지 않은 벗의 흔적 위에는 작은 붉은 등불이 떠 있어 멀리서도 찾을 수 있고, 흔적에 정해진 문구로 쪽지를 붙이거나 벗의 흔적에 답례를 남길 수 있습니다. 벗과 한 정자에 앉으면 찻상이 놓이고, 한 사람이 타는 거문고 소리를 곁에서 함께 듣고, 함께 앉은 모습을 그림으로 남길 수 있습니다.</p>
<h2>나의 산수 유형</h2>
<p>여덟 가지 질문에 답하면 열두 가지 유형 가운데 나의 산수 유형과, 그 유형이 좋아하는 계절·시간·장소의 풍경이 나옵니다. 유형마다 차림새도 다릅니다. 결과를 벗에게 보내면 벗도 자기 유형을 알아보고, 둘의 궁합과 '둘이 만나는 풍경'을 본 뒤 그 풍경 속을 함께 거닐 수 있습니다.</p>
<div class="types">${types.map((t, i) => `<div class="t"><img src="../og/t${i}.jpg" alt="${t.name}의 풍경" loading="lazy" width="1200" height="630"><b>${t.name}</b><p>${t.line}</p><p class="mute">${t.scene}</p></div>`).join('')}</div>
<h2>조작</h2>
<p>휴대폰에서는 화면 왼쪽 아래를 끌어 걷고, 나머지 화면을 끌어 둘러봅니다. 컴퓨터에서는 WASD나 방향키로 걷고(Shift로 뛰기), 마우스로 둘러봅니다. E로 앉거나 먹거나 배에 오르고, 앉은 뒤 1~6으로 놀거리를 고릅니다. P를 누르면 지금 풍경을 낙관 찍힌 그림으로 저장합니다.</p>
<p class="mute"><small>와유의 모든 풍경과 소리는 브라우저 안에서 직접 그리고 만들어 냅니다.</small></p>
${CONTACT ? `<p class="mute"><small>문의: <a href="mailto:${CONTACT}">${CONTACT}</a></small></p>\n` : ''}`));
writeFileSync(`${root}privacy/index.html`, shell('와유 개인정보처리방침', '와유(wayuwalk.com)의 개인정보처리방침', `
<h1>개인정보처리방침</h1>
<p class="sub">와유(wayuwalk.com, 이하 '와유')는 이용자의 개인정보를 소중히 여깁니다. 와유는 회원 가입이나 로그인 없이 이용할 수 있으며, 이름·연락처·생년월일 같은 개인정보를 수집하지 않습니다.</p>
<h2>1. 이용자의 기기에만 저장되는 정보</h2>
<p>다음 정보는 다음 방문 때 이어서 즐길 수 있도록 <b>이용자의 브라우저 저장소(localStorage)에만</b> 저장되며, 와유의 서버로 보내지지 않습니다: 마지막으로 있던 위치, 계절·시간·날씨·소리 등의 설정, 나의 산수 유형 결과, 무작위로 정해진 옷 색과 이름(정해진 단어 조합), 벗 초대용 짧은 코드, 직접 적은 '벗에게 불릴 이름'. 브라우저의 사이트 데이터를 지우면 모두 삭제됩니다.</p>
<p>'벗에게 불릴 이름'을 적으면 그 이름은 이용자가 직접 보내는 초대 링크에 담겨 링크를 받은 벗의 화면에만 보이며, 와유의 서버로는 보내지지 않습니다.</p>
<h2>2. 함께 거닐기 이용 시 주고받는 정보</h2>
<p>'함께 거닐기'를 켜 두면, 같은 고원에 있는 다른 이용자에게 보여 주기 위해 다음 정보가 와유의 중계 서버(api.wayuwalk.com, Cloudflare에서 운영)를 거쳐 전달됩니다: 고원 안의 위치와 방향, 앉음·걷기 등의 자세, 고른 인사 몸짓과 정해진 문구의 번호, 옷 색, 이름 단어의 번호, 산수 유형 번호. 자유롭게 입력한 글은 주고받지 않습니다.</p>
<p>벗에게 받은 초대 링크를 열어 두면, 다른 곳을 걷는 동안에도 그 벗의 고원에 지금 누가 있는지(이름 단어의 번호와 유형 번호)를 중계 서버를 통해 전해 듣습니다. 벗이 고원에 오면 알려 드리기 위해서입니다.</p>
<p>중계 서버는 과도한 접속을 막기 위해 접속한 인터넷 주소(IP)를 접속해 있는 동안에만 메모리에서 확인하며, 접속이 끝나면 사라집니다. 서버에 남는 것은 한 가지뿐입니다: 초대 링크로 벗의 고원에 다녀간 사람의 이름 단어 번호·유형 번호·다녀간 시각을 링크를 보낸 벗에게 "다녀간 벗"으로 보여 주기 위해 고원마다 최대 40개까지 보관하며, 45일이 지나면 지워집니다. 또 벗의 고원에서 앉았다 일어나면 남는 '흔적'(이름 단어 번호·유형 번호·장소 번호·하던 일·고른 쪽지 문구의 번호·계절과 시각·답례 대상)을 그 고원의 링크를 가진 벗들에게 보여 주기 위해 고원마다 최대 60개(한 사람당 4개)까지 보관하며, 30일이 지나면 지워집니다. 이 기록에는 이름, 직접 적은 글, IP 주소가 들어가지 않습니다. 설정에서 '홀로 걷기'를 고르면 이 정보를 주고받지 않습니다.</p>
<h2>3. 쿠키와 광고</h2>
<p>와유는 운영 비용을 위해 Google 애드센스 광고를 게재할 수 있습니다. Google을 비롯한 제3자 광고 업체는 쿠키를 사용하여 이용자가 와유나 다른 웹사이트를 방문한 기록을 바탕으로 광고를 게재할 수 있습니다. Google은 광고 쿠키를 사용하여 이용자의 방문 기록에 기반한 맞춤 광고를 게재합니다.</p>
<p>이용자는 <a href="https://adssettings.google.com/" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있으며, <a href="https://www.aboutads.info/" rel="noopener">www.aboutads.info</a>에서 제3자 업체의 맞춤 광고용 쿠키 사용을 거부할 수 있습니다. Google의 데이터 사용 방식은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" rel="noopener">Google 파트너 사이트의 데이터 사용 방식</a>에서 확인할 수 있습니다. 브라우저 설정에서 쿠키 저장을 거부할 수도 있습니다.</p>
<h2>4. 이용하는 외부 서비스</h2>
<p>와유는 다음 외부 서비스를 이용하며, 이 과정에서 이용자의 IP 주소와 브라우저 정보가 해당 서비스에 전달될 수 있습니다: Cloudflare(웹사이트와 중계 서버 운영), Google Fonts(글꼴 제공), Google 애드센스(광고). 각 서비스의 처리 방식은 해당 회사의 개인정보처리방침을 따릅니다.</p>
<p>또한 방문자 수와 같은 전체 통계를 보기 위해 Cloudflare Web Analytics를 사용합니다. 이 통계는 쿠키나 브라우저 저장소를 쓰지 않으며 개별 이용자를 식별하거나 추적하지 않고, 페이지 주소·유입 경로·기기 종류 같은 정보를 모아 익명의 합계로만 보여 줍니다.</p>
<h2>5. 아동의 개인정보</h2>
<p>와유는 아동을 포함한 어떤 이용자의 개인정보도 수집하지 않습니다.</p>
${CONTACT ? `<h2>6. 문의</h2>\n<p>개인정보와 관련한 문의는 <a href="mailto:${CONTACT}">${CONTACT}</a> 으로 보내 주세요.</p>` : ''}
<h2>${CONTACT ? 7 : 6}. 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 알립니다.</p>
<p class="mute">시행일: 2026년 12월 1일</p>
`));
// ads.txt: who may sell ads on this site (needed by AdSense once approved)
const ads = JSON.parse(readFileSync(new URL('../ads.config.json', import.meta.url), 'utf8'));
if (/^ca-pub-\d+$/.test(ads.client || '')) writeFileSync(`${root}ads.txt`, `google.com, ${ads.client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log('wrote about/ and privacy/' + (ads.client ? ' and ads.txt' : ''));
