#!/bin/bash
# Joins the shots filmed by clip.cjs with the words and sound of clip-extras.cjs into one 1080x1920 film.
#   bash wayu/tools/clip-join.sh <clip> <framesdir> <out.mp4>
set -e; clip=$1; d=$2; out=$3; X=0.5; n=$(ls "$d/$clip"-?.json | wc -l); in=(); f=""; at=0
for ((i = 0; i < n; i++)); do
  in+=(-framerate 30 -i "$d/$clip-$i-%04d.jpg"); s=$(node -p "JSON.parse(require('fs').readFileSync('$d/$clip-$i.json')).secs")
  f+="[$i:v]format=gbrp,lutrgb=r='255*pow(val/255\,0.9)':g='255*pow(val/255\,0.9)':b='255*pow(val/255\,0.9)',colorchannelmixer=rr=1.1181:rg=-0.1073:rb=-0.0108:gr=-0.0319:gg=1.0427:gb=-0.0108:br=-0.0319:bg=-0.1073:bb=1.1392,scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,settb=1/30,setpts=N[s$i];"
  if ((i == 0)); then last=s0; at=$s; else off=$(node -p "$at-$X"); f+="[$last][s$i]xfade=transition=fade:duration=$X:offset=$off[x$i];"; last=x$i; at=$(node -p "$at+$s-$X"); fi
done
e=$(node -p "$at-3.4"); a=$((n + 2))
f+="[$n:v]format=rgba,fade=t=out:st=3.6:d=0.6:alpha=1[line];[$((n + 1)):v]format=rgba,fade=t=in:st=$e:d=0.7:alpha=1[end];"
f+="[$last][line]overlay=enable='lt(t,4.3)'[v1];[v1][end]overlay=enable='gte(t,$e)',format=yuv420p[v];"
f+="[$a:a]atrim=0:$at,loudnorm=I=-17:TP=-1.5:LRA=11,aresample=48000,afade=t=in:d=0.4,afade=t=out:st=$(node -p "$at-1.4"):d=1.4[a]"
ffmpeg -v error -y "${in[@]}" -loop 1 -framerate 30 -t "$at" -i "$d/$clip-line.png" -loop 1 -framerate 30 -t "$at" -i "$d/$clip-end.png" -i "$d/$clip.wav" \
  -filter_complex "$f" -map '[v]' -map '[a]' -t "$at" -c:v libx264 -preset medium -crf 18 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 192k -movflags +faststart "$out"
echo "$clip $at s"
