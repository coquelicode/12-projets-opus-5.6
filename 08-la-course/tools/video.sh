#!/bin/bash
# capture (3 parties en parallèle), son, montage : bash tools/video.sh
set -e; C="0-6.6,8.7-11.1,18.6-21.0,22.4-30.4,38.3-41.1,45.2-48.4,64.4-74.4"
rm -rf tmp/video; for i in 0 1 2; do node tools/capture.mjs --src index.html --out tmp/video --cuts "$C" --part $i/3 --ss 1.5 --q 95 & done; wait
node tools/son_video.mjs --src index.html --out tmp/video.wav --cuts "$C" >/dev/null
I=$(ffmpeg -hide_banner -f f32le -ar 48000 -ac 2 -i tmp/video.f32 -af "afade=t=out:st=35.0:d=0.4,ebur128=framelog=quiet" -f null - 2>&1 | grep "I:" | awk '{print $2}')
G=$(awk "BEGIN{print -14-($I)}")
ffmpeg -v error -y -framerate 60 -i tmp/video/%05d.jpg -f f32le -ar 48000 -ac 2 -i tmp/video.f32 -af "volume=${G}dB,afade=t=out:st=35.0:d=0.4,alimiter=limit=0.84:level=false" -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset medium -crf 16 -maxrate 40M -bufsize 60M -profile:v high -g 30 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -c:a aac -b:a 320k -movflags +faststart -shortest course.mp4
ls -la course.mp4
