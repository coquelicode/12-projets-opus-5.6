#!/bin/bash
# Films altitude.mp4: the eight moments and the end screen, three browsers at a time, then one file with the sound of the first film.
# tools/film.sh <work folder> <output.mp4> <film to take the sound from>
S=$1; mkdir -p $S; [ -n "$JOIN" ] || for g in "0 2 1" "3 4 8" "5 6 7"; do for m in $g; do node tools/film.mjs $S $m & done; wait; done
for m in 0 1 2 3 4 5 6 7 8; do echo "file '$S/$m.mkv'"; done > $S/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $S/list.txt -i "$3" -map 0:v -map 1:a -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709" -r 60 \
 -c:v libx264 -preset slow -crf 15 -maxrate 60M -bufsize 90M -bf 3 -g 120 -keyint_min 12 -profile:v high -c:a copy -movflags +faststart "$2"
