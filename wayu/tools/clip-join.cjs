// Joins the shots filmed by clip.cjs with the words and sound of clip-extras.cjs into one 1080x1920 film, as clip-plan.cjs says.
//   node wayu/tools/clip-join.cjs <clip> <framesdir> <out.mp4>
const { execFileSync } = require('child_process'), { CLIPS, FADE: F, length } = require('./clip-plan.cjs');
const [,, clip, dir, out] = process.argv, C = CLIPS[clip], FADE = C.fade || F, T = length(clip), END = T - (C.end || 3.3), n = C.cuts.length, args = [], f = [];
// colours are lifted a little in RGB (the eq filter would turn the paper green)
const g = C.night ? .82 : .9, k = .15, L = [.2126, .7152, .0722], lift = ['r', 'g', 'b'].map(c => `${c}='255*pow(val/255,${g})'`.replace(',', '\\,')).join(':');
const mix = ['r', 'g', 'b'].flatMap((a, i) => ['r', 'g', 'b'].map((b, j) => `${a}${b}=${((i === j ? 1 + k : 0) - k * L[j]).toFixed(4)}`)).join(':');
let last = 's0', at = 0;
C.cuts.forEach(([shot, secs], i) => {
  args.push('-framerate', '30', '-t', String(secs), '-i', `${dir}/${clip}-${shot}-%04d.jpg`);
  f.push(`[${i}:v]format=gbrp,lutrgb=${lift},colorchannelmixer=${mix},scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,settb=1/30,setpts=N[s${i}]`);
  if (i) { f.push(`[${last}][s${i}]xfade=transition=fade:duration=${FADE}:offset=${at - FADE}[x${i}]`); last = `x${i}`; at -= FADE; } at += secs;
});
const over = [...C.words.map((w, i) => ({ file: `word-${i}`, a: w.at, b: w.to })), { file: 'end', a: END, b: T }];
over.forEach((w, i) => {
  args.push('-loop', '1', '-framerate', '30', '-t', String(T), '-i', `${dir}/${clip}-${w.file}.png`);
  const fades = [w.a > 0 ? `fade=t=in:st=${w.a}:d=${FADE}:alpha=1` : '', w.b < T ? `fade=t=out:st=${w.b - FADE}:d=${FADE}:alpha=1` : ''].filter(Boolean);   // the first words are there from the first frame
  f.push(`[${n + i}:v]${['format=rgba', ...fades].join(',')}[w${i}]`, `[${last}][w${i}]overlay=enable='between(t,${w.a},${w.b})'[o${i}]`); last = `o${i}`;
});
args.push('-i', `${dir}/${clip}.wav`);
f.push(`[${last}]format=yuv420p[v]`, `[${n + over.length}:a]atrim=0:${T},loudnorm=I=-17:TP=-1.5:LRA=11,aresample=48000,afade=t=in:st=${C.still || 0}:d=${C.still ? 1.6 : .4},afade=t=out:st=${T - 1.4}:d=1.4[a]`);
execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-filter_complex', f.join(';'), '-map', '[v]', '-map', '[a]', '-t', String(T), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-profile:v', 'high',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(clip, T, 's');
