#!/bin/sh
# Build a local review video. Nothing is uploaded or published.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
WORK=${INK_VIDEO_WORKDIR:-"$ROOT/build"}
OUTPUT=${1:-"$WORK/inkcommons-plugin-preview.mp4"}
TEXT=${INK_VIDEO_TEXT:-InkCommons}
PYTHON=${PYTHON:-python3}
mkdir -p "$WORK/frames" "$(dirname -- "$OUTPUT")"
"$PYTHON" "$ROOT/make_intro.py" --text "$TEXT" --backend "${INK_CURSIVE_BACKEND:-python}" --output "$WORK/frames"
"$PYTHON" "$ROOT/make_cards.py" "$WORK"
ffmpeg -y -v error -filter_complex_threads 1 \
  -framerate 25 -i "$WORK/frames/%04d.png" \
  -i "$ROOT/assets/led-indicator.mp4" \
  -loop 1 -framerate 25 -t 6.34 -i "$WORK/replay-bg.png" \
  -ignore_loop 1 -i "$ROOT/assets/pressure-replay.gif" \
  -loop 1 -framerate 25 -t 6 -i "$WORK/hosts.png" \
  -loop 1 -framerate 25 -t 6 -i "$WORK/industrial.png" \
  -loop 1 -framerate 25 -t 4 -i "$WORK/outro.png" \
  -filter_complex '[0:v]format=yuv420p,fade=t=in:st=0:d=0.25,fade=t=out:st=5.6:d=0.4,setsar=1,setpts=PTS-STARTPTS[v0];[1:v]scale=1152:720,pad=1280:720:64:0:color=0x101a20,fps=25,format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=29.44:d=0.4,setsar=1,setpts=PTS-STARTPTS[v1];[2:v]format=rgba[bg];[3:v]fps=25,scale=960:432,format=rgba[ink];[bg][ink]overlay=160:200:shortest=1,format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=5.94:d=0.4,setsar=1,setpts=PTS-STARTPTS[v2];[4:v]format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=5.6:d=0.4,setsar=1,setpts=PTS-STARTPTS[v3];[5:v]format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=5.6:d=0.4,setsar=1,setpts=PTS-STARTPTS[v4];[6:v]format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=3.5:d=0.5,setsar=1,setpts=PTS-STARTPTS[v5];[v0][v1][v2][v3][v4][v5]concat=n=6:v=1:a=0[out]' \
  -map '[out]' -an -c:v libx264 -threads 1 -preset ultrafast -crf 22 -movflags +faststart "$OUTPUT"
printf 'Wrote %s\n' "$OUTPUT"
