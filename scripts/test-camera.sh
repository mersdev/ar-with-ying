#!/bin/sh
# Input fixture for the emulator's videofile camera. The virtual scene crops the right side.
set -eu
mkdir -p .tools
ffmpeg -loglevel error -y -loop 1 -framerate 24 -i examples/card.png \
  -vf "scale=152:84,pad=300:300:74:108:color=0x303436,rotate='0.2*sin(t*1.5)':fillcolor=0x303436,pad=640:480:0:90:color=0x303436,drawbox=color=black:t=fill:enable='between(mod(t,12),5,8)'" \
  -t 72 -c:v libx264 -preset ultrafast -pix_fmt yuv420p .tools/occlusion.mp4
