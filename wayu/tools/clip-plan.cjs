// The short upright clips: what is filmed, in what order it is cut, and the words over it (times in seconds of the film).
// Words set a mood or quote a sijo; they do not explain the site. The film ends on the name and the address, nothing else.
// each shot: secs, where the walker is and what they do, and the camera (from -> to, offsets in metres from the walker)
// walk: [pavilion | 'hut', metres short of it, facing] and walks on; sit: [pavilion | 'hut', act, facing, metres forward of its middle, metres to the right]
// look: their clothes; end: how long the name and address stay (3.3 s); fade: between cuts and of the words (.5 s)
// stand: [x, z, facing away from the camera], runs off at `go` seconds while the camera stays; boat: [x, z, heading] (row: under way); friend: someone beside them
// away: standing with their back to the camera; turns: [[second, turned by from there]]; stroll: off at a walk; emotes: [[second, 'wave' | 'bow']]
// still: for so many seconds it is a painting on a wall, which then wakes and is entered (clip-scroll.py); silent until it wakes
// hours: [[seconds, hour], ...] when the day goes by within the shot
// clear: no pale ground behind the name (something there is meant to be seen)
// season, weather, as (clothes) on a shot: for that shot alone; crowd: the others standing round them (see clip.cjs)
// cuts: [shot, seconds used], joined with half-second fades; words: light = pale letters for a night sky, top = pixels from the top; night: the film ends in the dark
const FADE = .5, PI = Math.PI, CLIPS = {
  rain: { season: 'summer', weather: 'rain', shots: [
    { secs: 4.5, hour: 15, walk: ['호숫가 정자', 25, .75], cam: [[-1, 3.2, -7.5], [-.6, 2.6, -6]], look: [-1, 1.8, 6] },
    { secs: 4.5, hour: 15.2, sit: ['호숫가 정자', 'tea', 1.03, 1.1], cam: [[.9, 1.9, -3.4], [.4, 1.7, -3]], look: [-.2, 1.1, 8] },
    { secs: 3.5, hour: 15.2, sit: ['호숫가 정자', 'tea', 1.03, .8], cam: [[1.1, 1.0, 1.75], [.7, .95, 1.8]], look: [0, .72, 0] },
    { secs: 7.5, hour: 15.4, sit: ['호숫가 정자', 'tea', 1.03, .6], cam: [[5, 3.4, 11], [8, 5.4, 18]], look: [0, 1.8, 0] } ],
    cuts: [[0, 4.5], [1, 4.5], [2, 3.5], [3, 7.5]], words: [{ at: 0, to: 3.9, lines: ['비 온다'] }, { at: 11.6, to: 14.9, lines: ['약속 안 잡길 잘했다'] }] },
  snow: { season: 'winter', weather: 'snow', shots: [
    { secs: 4.5, hour: 10, walk: ['hut', 25, .5 + PI], cam: [[.8, 3.2, -7.5], [.5, 2.6, -6]], look: [0, 1.6, 6] },
    { secs: 4, hour: 10, sit: ['hut', 'tea', .5, 2.3], cam: [[.5, .9, 3.4], [.2, .85, 2.9]], look: [0, .6, 0] },
    { secs: 4, hour: 10, sit: ['hut', 'tea', .5, 2.3], cam: [[2.4, 1.0, 1.2], [2.0, .95, 1.5]], look: [-1, .7, .2] },
    { secs: 4.5, hour: 10, sit: ['hut', 'tea', .5, 2.3], cam: [[1, 2.4, 9], [1.5, 4.4, 16]], look: [0, 1.2, 0] },
    { secs: 8, hour: 19.9, clear: true, sit: ['hut', 'look', 1.16, 10], cam: [[.6, 1.9, -6.2], [.4, 1.7, -5]], look: [0, 3.6, 9] } ],
    // 신흠's sijo; its last line is about the moon, so the last shot is a clear night
    cuts: [[0, 4.5], [1, 3], [3, 4.5], [4, 8]], words: [{ at: 0, to: 3.9, lines: ['산촌에 눈이 오니', '돌길이 묻혔어라'] }, { at: 6.7, to: 10.2, lines: ['시비를 열지 마라', '날 찾을 이 뉘 있으리'] }, { at: 11, to: 14.9, lines: ['밤중만 일편명월이', '긔 벗인가 하노라'], by: '신흠', top: 480, light: true }], night: true },
  sun: { season: 'winter', weather: 'clear', look: { robe: 0, sash: 0, ty: 4 }, end: 2.8, clear: true, shots: [
    { secs: 4.6, hour: 6.8, to: 7.24, sit: ['동쪽 벼랑 정자', 'look', 1.15, 2, -6.5], cam: [[.5, 2.5, -7], [.45, 2.35, -6.4]], look: [0, 3.0, 14] },
    { secs: 4.8, hour: 9, weather: 'snow', stand: [30, 15, PI], go: 99, emotes: [[.6, 'wave']], cam: [[0, 1.0, -2.3], [0, 4.2, -10.8]], look: [0, 1.25, 0], stills: [0, .35, .5, .7, 1],
      crowd: [[-1.9, -0.3, 0.1, 11, 'wave', 1.5], [1.8, 0.3, -0.09, 7, 'wave', 1.7], [-3.1, -0.9, 0.16, 3, 'wave', 2.2], [3.0, -1.2, -0.15, 8, 'wave', 1.9], [-1.35, 2.3, 0.07, 2, 'wave', 2.0], [1.45, 2.0, -0.07, 10, 'wave', 2.3], [-2.8, 2.5, 0.14, 5, 'wave', 2.1], [2.9, 2.4, -0.14, 9, 'wave', 2.6], [-1.2, 4.4, 0.06, 6, 'wave', 2.5], [1.3, 4.7, -0.07, 1, 'wave', 2.8], [2.8, 4.5, -0.14, 0, 'wave', 2.7]] },
    { secs: 5, hour: 7.2, to: 7.28, sit: [[135.8, 71.2], 'look', 1.15], cam: [[.3, 2.5, -7.6], [.3, 2.9, -9.2]], look: [0, 3.0, 14],
      crowd: [[-1.5, 0.1, 0.08, 2, 'sit'], [1.4, -0.3, -0.08, 6, 'sit'], [-2.7, -0.5, 0.08, 0, 'sit'], [2.6, 0.2, -0.08, 10, 'sit'], [-0.95, -1.7, 0.08, 8, 'sit'], [1.0, -1.9, -0.08, 3, 'sit'], [-2.3, -2.1, 0.08, 1, 'sit'], [2.4, -2.0, -0.08, 11, 'sit'], [-1.35, -3.6, 0.08, 5, 'sit'], [1.5, -3.8, -0.08, 9, 'sit'], [3.3, -3.4, -0.08, 7, 'sit']] } ],
    cuts: [[0, 4.6], [1, 4.8], [2, 5]], words: [{ at: 0, to: 4, top: 200, lines: ['새해 해돋이', '못 본 사람?'] }, { at: 4.7, to: 8.4, lines: ['저요'] }] },
  moon: { season: 'summer', weather: 'clear', shots: [
    { secs: 4.5, hour: 20.3, sit: ['호숫가 정자', 'zither', 1.03, .6], cam: [[4, 2.6, 8.5], [6, 4, 13]], look: [0, 1.8, 0] },
    { secs: 8, hour: 20.1, sit: ['호숫가 정자', 'look', 1.1, 1.5, -6.5], cam: [[.6, 1.9, -6.2], [.4, 1.7, -5]], look: [0, 3.6, 9] } ],
    cuts: [[0, 4.5], [1, 8]], words: [{ at: 0, to: 3.8, top: 145, lines: ['자니?'], light: true }, { at: 4.8, to: 8, top: 480, lines: ['오늘 달 좋다'], light: true }], night: true },
  // short ones that speak first: one line, one turn
  nap: { season: 'summer', weather: 'clear', look: { robe: 1, sash: 0, ty: 2 }, end: 2.8, shots: [
    { secs: 10.5, hour: 15, hours: [[0, 15], [1.6, 15], [6.4, 20]], sit: [[-8.7, 53.9], 'nap', 1.1 + PI / 2], cam: [[-4.4, 1.5, -.2], [-5, 1.5, -.2]], look: [9, 2.1, -.2], stills: [0, .35, .5, .7, 1] } ],
    cuts: [[0, 10.5]], words: [{ at: 0, to: 2.6, lines: ['딱 5분만', '누울게'] }, { at: 5.9, to: 7.9, top: 420, lines: ['밤이네'], light: true }], night: true },
  monday: { season: 'autumn', weather: 'mist', look: { robe: 0, sash: 1, ty: 8 }, end: 2.6, shots: [
    { secs: 9, hour: 9, stand: [40, 22, 1.57], go: 1.9, cam: [[.5, 1.3, -4.2], [.5, 1.5, -4.4]], look: [0, 1.5, 6], stills: [0, .25, .4, .6, 1] } ],
    cuts: [[0, 9]], words: [{ at: 0, to: 1.9, lines: ['내일', '월요일이래'] }, { at: 3.2, to: 6, lines: ['못 들은 걸로'] }] },
  boat: { season: 'summer', weather: 'mist', look: { robe: 0, sash: 2, ty: 9 }, end: 2.6, shots: [
    { secs: 8.5, hour: 7.6, boat: [14, 76, 2.2], cam: [[4.2, 1.9, 5.6], [6, 2.7, 8.5]], look: [0, 1.5, 0] } ],
    cuts: [[0, 8.5]], words: [{ at: 0, to: 2.2, lines: ['왜 답장 안 해?'] }, { at: 2.9, to: 5.6, lines: ['배 위라서'] }] },
  two: { season: 'spring', weather: 'clear', look: { robe: 1, sash: 0 }, end: 2.6, shots: [
    { secs: 9, hour: 16.5, sit: ['호숫가 정자', 'look', 1.1, 1.5, -7.6], friend: [1.25, .12, { robe: 4, sash: 1, ty: 5 }, 'look'], cam: [[.6, 1.5, -3.6], [.6, 1.6, -4.4]], look: [.6, 2, 9] } ],
    cuts: [[0, 9]], words: [{ at: 0, to: 3, lines: ['아무 말 안 해도', '편한 사람'] }, { at: 3.9, to: 6.2, lines: ['너'] }] },
  today: { season: 'spring', weather: 'clear', look: { robe: 0, sash: 3 }, end: 2.6, fade: .25, shots: [
    { secs: 2.4, hour: 9, sit: ['hut', 'look', .5, 2.3], cam: [[1.2, 1.4, 5.4], [1, 1.35, 4.9]], look: [0, 1.2, 0] },
    { secs: 2, hour: 10.5, sit: ['hut', 'tea', .5, 2.3], cam: [[1, .95, 2.4], [.8, .9, 2.2]], look: [0, .9, 0] },
    { secs: 2, hour: 13, sit: ['동쪽 벼랑 정자', 'look', 1.15, 2, -6.5], cam: [[.9, 1.2, -5], [.9, 1.25, -5.4]], look: [1.05, 2, 9] },
    { secs: 2, hour: 15, sit: ['hut', 'nap', .5 + PI / 2, 0, 2.3], cam: [[3.4, 1.3, -.5], [3.1, 1.25, -.4]], look: [0, .75, -.35] },
    { secs: 5.5, hour: 17.9, sit: ['호숫가 정자', 'look', 1.03, .6], cam: [[5, 3.1, 11], [6.4, 4, 15]], look: [0, 1.9, 0] } ],
    cuts: [[0, 2.1], [1, 1.8], [2, 1.8], [3, 1.8], [4, 5.5]], words: [{ at: 0, to: 1.9, lines: ['오늘 한 일'] }, { at: 1.95, to: 3.5, lines: ['차 마심'] }, { at: 3.5, to: 5.05, lines: ['구름 봄'] }, { at: 5.05, to: 6.6, top: 560, lines: ['낮잠'] }, { at: 7, to: 9.2, lines: ['바빴다'] }] },
  // one thing happens in each of these, quietly
  wait: { season: 'spring', weather: 'clear', look: { robe: 1, sash: 0 }, end: 2.5, fade: .7, clear: true, shots: [
    { secs: 2.9, season: 'spring', weather: 'clear', hour: 14, sit: ['호숫가 정자', 'look', 1.03, .6], cam: [[3.0, 2.3, 8.8], [3.0, 2.3, 8.8]], look: [0, 2.7, 0], stills: [1] },
    { secs: 2.2, season: 'summer', weather: 'rain', hour: 15, sit: ['호숫가 정자', 'look', 1.03, .6], cam: [[3.0, 2.3, 8.8], [3.0, 2.3, 8.8]], look: [0, 2.7, 0], stills: [1] },
    { secs: 2.2, season: 'autumn', weather: 'clear', hour: 16.5, sit: ['호숫가 정자', 'look', 1.03, .6], cam: [[3.0, 2.3, 8.8], [3.0, 2.3, 8.8]], look: [0, 2.7, 0], stills: [1] },
    { secs: 5, season: 'winter', weather: 'snow', hour: 11, sit: ['호숫가 정자', 'look', 1.03, .6], cam: [[3.0, 2.3, 8.8], [3.0, 2.3, 8.8]], look: [0, 2.7, 0], stills: [1] } ],
    cuts: [[0, 2.9], [1, 2.2], [2, 2.2], [3, 5]], words: [{ at: 0, to: 2.4, top: 190, lines: ['거의 다 왔어'] }, { at: 5.6, to: 7.7, top: 190, lines: ['진짜 다 왔어'] }] },
  alone: { season: 'spring', weather: 'clear', look: { robe: 0, sash: 0, ty: 4 }, end: 2.6, shots: [
    { secs: 9.5, hour: 16, sit: [[30, 15], 'look', PI], cam: [[0, 1.0, -2.6], [0, 4.4, -11.5]], look: [0, 1.5, 6], stills: [0, .35, .5, .7, 1],
      crowd: [[-1.9, -0.3, -0.15, 11, 'sit'], [1.8, 0.3, -0.03, 7, 'sit'], [-3.1, 0.9, 0.09, 3, 'sit'], [3.0, 1.2, -0.12, 8, 'sit'], [-1.3, -2.3, 0.0, 2, 'sit'], [1.4, -2.0, 0.12, 10, 'sit'], [-2.8, -2.5, -0.09, 5, 'sit'], [2.9, -2.4, 0.03, 9, 'sit'], [-1.1, -4.6, 0.15, 6, 'sit'], [1.3, -4.9, -0.06, 1, 'sit'], [2.9, -4.5, 0.06, 0, 'sit']] } ],
    cuts: [[0, 9.5]], words: [{ at: 0, to: 2.6, lines: ['혼자 있고', '싶어서 왔는데'] }, { at: 4.9, to: 7.2, lines: ['다들', '그랬구나'] }] },
  scroll: { season: 'spring', weather: 'clear', look: { robe: 1, sash: 0 }, end: 2.6, still: 1.8, shots: [
    { secs: 9.6, hour: 10, stand: [13.5, 37, PI], away: true, turns: [[.5, PI]], emotes: [[1.1, 'wave']], go: 4.2, stroll: true, cam: [[.7, 2.1, -6.8], [.35, 1.6, -4.6]], look: [0, 2.3, 6], stills: [0, .2, .4, .6, .8] } ],
    cuts: [[0, 9.6]], words: [] },
  // the twelve types: what each of them would say, then all of them
  twelve: { season: 'spring', weather: 'clear', end: 2.6, fade: .2, shots: [
    { secs: 2.8, season: 'winter', weather: 'snow', hour: 10, as: { robe: 0, sash: 0, ty: 6 }, sit: ['hut', 'tea', .5, 2.3], cam: [[1.1, 1.5, 8.2], [.7, 1.3, 6.2]], look: [0, 1.75, 0], stills: [0, 1] },
    { secs: 2.3, hour: 13, as: { robe: 0, sash: 0, ty: 2 }, sit: [[-8.7, 53.9], 'nap', 1.1 + PI / 2], cam: [[-3.6, 1.35, -.2], [-3.2, 1.25, -.2]], look: [4, 1.5, -.2], stills: [0, 1] },
    { secs: 2.3, season: 'summer', hour: 14, as: { robe: 0, sash: 0, ty: 4 }, sit: ['꽃동산 정자', 'look', 1.9, 19, 2], cam: [[1.0, 1.15, 3.6], [.7, 1.1, 3.1]], look: [-.2, 1.45, 0], stills: [0, 1] },
    { secs: 2.3, season: 'summer', weather: 'mist', hour: 7.6, as: { robe: 0, sash: 0, ty: 9 }, boat: [14, 76, 2.2], cam: [[2.7, 1.7, 4.6], [3.0, 1.8, 5.0]], look: [0, 1.25, 0], stills: [0, 1] },
    { secs: 2.3, season: 'autumn', hour: 11, as: { robe: 0, sash: 0, ty: 8 }, walk: [[36, 24], 6, PI / 2, PI / 2], cam: [[.9, 1.2, 3.5], [.7, 1.15, 3.1]], look: [0, 1.0, 0], stills: [0, 1] },
    { secs: 2.3, season: 'summer', weather: 'rain', hour: 15, as: { robe: 0, sash: 0, ty: 7 }, walk: [[34, 24], 6, PI / 2, PI / 2], cam: [[-1.0, 1.2, 3.6], [-.8, 1.15, 3.2]], look: [0, 1.15, 0], stills: [0, 1] },
    { secs: 2.5, season: 'summer', hour: 21.4, as: { robe: 0, sash: 0, ty: 10 }, sit: ['호숫가 정자', 'look', 1.1, 1.5, -6.5], cam: [[.9, 1.2, 3.2], [.7, 1.1, 2.8]], look: [0, 1.0, 0], stills: [0, 1] },
    { secs: 6.2, hour: 10, as: { robe: 0, sash: 0, ty: 4 }, stand: [30, 15, PI], go: 99, cam: [[0, 1.15, -3.0], [0, 2.7, -7.0]], look: [0, 1.4, 0], stills: [0, .5, 1],
      crowd: [[-1.05, -.1, .12, 2, 'wave', 2.6], [1.05, -.1, -.12, 6, 'wave', 2.2], [-.55, -1.1, .05, 0], [.5, -1.1, 0, 10, 'wave', 3], [-1.6, -1.15, .1, 8, 'wave', 1.9], [1.6, -1.15, -.1, 3], [0, -2.1, 0, 1, 'bow', 2.4], [-1.1, -2.1, .05, 11], [1.1, -2.1, -.05, 5, 'wave', 2.8], [-2.15, -2.2, .1, 9], [2.2, -2.2, -.1, 7]] } ],
    cuts: [[0, 2.8], [1, 2.3], [2, 2.3], [3, 2.3], [4, 2.3], [5, 2.3], [6, 2.5], [7, 6.2]], words: [
      { at: 0, to: 2.6, lines: ['집에 있어도', '집에 가고 싶다'], by: '자가 주인장' }, { at: 2.7, to: 4.7, lines: ['앉으면 눕고', '누우면 잔다'], by: '대자 한량' }, { at: 4.8, to: 6.8, lines: ['지금 1시 58분', '두 시부터 쉴래'], by: '정각 선비' },
      { at: 6.9, to: 8.9, lines: ['안 읽은 메시지', '37개'], by: '잠잠 어부' }, { at: 9, to: 11, lines: ['쉬러 왔는데', '왜 다리가 아프지'], by: '만보 유람객' }, { at: 11.1, to: 13.1, lines: ['약속 취소됐어?', '아… 너무 아쉽다'], by: '우천 서생' },
      { at: 13.2, to: 15.4, lines: ['이것만 보고', '진짜 잘게'], by: '일편 몽상가', light: true }, { at: 16.3, to: 18.9, top: 330, lines: ['너는?'] }] },
};
const AIR = { rain: { wind: .6, river: .3, fall: 0, rain: 1, night: 0, birds: 0, insects: 0 }, snow: { wind: .55, river: 0, fall: 0, rain: 0, night: 0, birds: .12, insects: 0 }, sun: { wind: .5, river: 0, fall: 0, rain: 0, night: 0, birds: .9, insects: 0 }, moon: { wind: .4, river: .3, fall: 0, rain: 0, night: 1, birds: 0, insects: 1 },
  nap: { wind: .4, river: .25, fall: 0, rain: 0, night: .3, birds: .25, insects: .6 }, monday: { wind: .6, river: 0, fall: 0, rain: 0, night: 0, birds: .7, insects: 0 }, boat: { wind: .4, river: .5, fall: 0, rain: 0, night: 0, birds: .5, insects: 0 },
  two: { wind: .5, river: .3, fall: 0, rain: 0, night: 0, birds: .8, insects: 0 }, today: { wind: .4, river: .1, fall: 0, rain: 0, night: 0, birds: .9, insects: 0 }, twelve: { wind: .4, river: .15, fall: 0, rain: 0, night: 0, birds: .6, insects: 0 }, wait: { wind: .5, river: .2, fall: 0, rain: .25, night: 0, birds: .5, insects: 0 }, alone: { wind: .5, river: .1, fall: 0, rain: 0, night: 0, birds: .9, insects: 0 }, scroll: { wind: .45, river: .5, fall: .15, rain: 0, night: 0, birds: .9, insects: 0 } };
const length = c => CLIPS[c].cuts.reduce((a, [, s]) => a + s, 0) - (CLIPS[c].fade || FADE) * (CLIPS[c].cuts.length - 1);
module.exports = { CLIPS, AIR, FADE, length };
