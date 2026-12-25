cd "$(dirname "$0")"; mkdir -p seg; gcc -O3 -march=native -ffast-math -shared -fPIC -o rast.so rast.c; export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
( for a in 0 288 576; do python3 film2.py X $a $((a+288)) seg/$a.mp4; done ) &
( for a in 864 1152; do python3 film2.py X $a $((a+288)) seg/$a.mp4; done; python3 film2.py X 1440 1727 seg/1440.mp4 ) & 
wait
for l in "et:LÕPP" "en:THE END" "ru:КОНЕЦ" "uk:КІНЕЦЬ"; do n=${l%%:*}; python3 film2.py "${l#*:}" 1727 1967 seg/l-$n-a.mp4 & python3 film2.py "${l#*:}" 1967 2207 seg/l-$n-b.mp4; wait; done; touch seg/valmis
# kokku ja mängu failideks
O=../../film; ls -1 seg | grep -E '^[0-9]+\.mp4$' | sort -n | sed "s|.*|file 'seg/&'|" > main.txt; X="-pix_fmt yuv420p -movflags +faststart -an"
ffmpeg -y -loglevel error -f concat -i main.txt -c:v libx264 -preset slow -crf 26.5 -profile:v high -g 90 $X $O/finaal.mp4
ffmpeg -y -loglevel error -f concat -i main.txt -vf scale=960:540:flags=lanczos,fps=30 -c:v libvpx-vp9 -crf 36 -b:v 0 -g 60 -cpu-used 4 -row-mt 1 -an $O/finaal.webm
for n in et en ru uk; do printf "file 'seg/l-$n-a.mp4'\nfile 'seg/l-$n-b.mp4'\n" > l.txt
  ffmpeg -y -loglevel error -f concat -i l.txt -c:v libx264 -preset slow -crf 25 -profile:v high -g 60 $X $O/lopp-$n.mp4
  ffmpeg -y -loglevel error -f concat -i l.txt -vf scale=960:540:flags=lanczos,fps=30 -c:v libvpx-vp9 -crf 37 -b:v 0 -g 60 -cpu-used 4 -row-mt 1 -an $O/lopp-$n.webm; done
