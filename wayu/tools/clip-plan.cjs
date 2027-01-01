// The short upright clips: what is filmed, in what order it is cut, and the words over it (times in seconds of the film).
// Words set a mood or quote a sijo; they do not explain the site. The film ends on the name and the address, nothing else.
// each shot: secs, where the walker is and what they do, and the camera (from -> to, offsets in metres from the walker)
// walk: [pavilion | 'hut', metres short of it, facing] and walks on; sit: [pavilion | 'hut', act, facing, metres forward of its middle, metres to the right]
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
  sun: { season: 'winter', weather: 'clear', shots: [
    { secs: 7, hour: 6.65, to: 7.5, sit: ['동쪽 벼랑 정자', 'look', 1.15, 2, -6.5], cam: [[.5, 2.4, -6.5], [.3, 2.0, -5]], look: [0, 3.0, 14] },
    { secs: 4, hour: 7.5, to: 7.6, sit: ['동쪽 벼랑 정자', 'look', 1.15, 2, -6.5], cam: [[1.2, .95, 2.8], [.6, .9, 2.6]], look: [0, .75, 0] },
    { secs: 6, hour: 7.65, to: 7.95, sit: ['동쪽 벼랑 정자', 'look', 1.15, 1.2], cam: [[1, 3, -11], [2, 5, -17]], look: [0, 2.8, 6] } ],
    cuts: [[0, 7], [1, 4], [2, 6]], words: [{ at: 0, to: 4.3, lines: ['새해 해돋이', '못 본 사람?'] }, { at: 7.2, to: 10, lines: ['저요'] }] },
  moon: { season: 'summer', weather: 'clear', shots: [
    { secs: 4.5, hour: 20.3, sit: ['호숫가 정자', 'zither', 1.03, .6], cam: [[4, 2.6, 8.5], [6, 4, 13]], look: [0, 1.8, 0] },
    { secs: 8, hour: 20.1, sit: ['호숫가 정자', 'look', 1.1, 1.5, -6.5], cam: [[.6, 1.9, -6.2], [.4, 1.7, -5]], look: [0, 3.6, 9] } ],
    cuts: [[0, 4.5], [1, 8]], words: [{ at: 0, to: 3.8, top: 145, lines: ['자니?'], light: true }, { at: 4.8, to: 8, top: 480, lines: ['오늘 달 좋다'], light: true }], night: true },
};
const AIR = { rain: { wind: .6, river: .3, fall: 0, rain: 1, night: 0, birds: 0, insects: 0 }, snow: { wind: .55, river: 0, fall: 0, rain: 0, night: 0, birds: .12, insects: 0 }, sun: { wind: .5, river: 0, fall: 0, rain: 0, night: 0, birds: .9, insects: 0 }, moon: { wind: .4, river: .3, fall: 0, rain: 0, night: 1, birds: 0, insects: 1 } };
const length = c => CLIPS[c].cuts.reduce((a, [, s]) => a + s, 0) - FADE * (CLIPS[c].cuts.length - 1);
module.exports = { CLIPS, AIR, FADE, length };
