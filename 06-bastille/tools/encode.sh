#!/bin/sh
# sh tools/encode.sh <framesDir> <out.mp4> [png|jpg]
ffmpeg -v error -stats -y -framerate 24 -i "$1/%04d.${3:-png}" -i sound/mix.wav -t 30 -c:v libx264 -preset medium -crf 17 -maxrate 40M -bufsize 60M -pix_fmt yuv420p \
 -vf "scale=out_color_matrix=bt709:out_range=tv" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -movflags +faststart "$2"
