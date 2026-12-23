enc(){ ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -framerate 24 -i - -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset medium -crf 15 -threads 1 -colorspace bt709 -color_trc bt709 -color_primaries bt709 $1; }
(./croco 1920 1080 0 236 | enc p0.mp4) & ./croco 1920 1080 236 480 | enc p1.mp4; wait
printf "file 'p0.mp4'\nfile 'p1.mp4'\n" > liste.txt
ffmpeg -y -loglevel error -f concat -i liste.txt -i son.wav -c:v copy -c:a aac -b:a 256k -movflags +faststart -t 20 crocodile.mp4; date +%s > .fin
