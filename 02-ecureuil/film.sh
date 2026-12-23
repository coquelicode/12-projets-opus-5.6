# clang++ -std=c++20 -O3 ecureuil.cpp -o ecureuil && python3 son.py && bash film.sh
./ecureuil 1920 1080 0 360 | ffmpeg -y -f rawvideo -pix_fmt rgb24 -s 1920x1080 -framerate 24 -i - -i son.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -crf 15 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a aac -b:a 256k -movflags +faststart -t 15 ecureuil.mp4
