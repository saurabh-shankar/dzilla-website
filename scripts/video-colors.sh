#!/usr/bin/env bash
# Regenerate src/content/video-colors.json: the average colour of each video's
# poster, shown as the box background before the poster/video arrives.
# Run after adding or replacing a video (needs ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
out=src/content/video-colors.json
{
  echo "{"
  first=1
  for p in public/videos/posters/*.jpg; do
    name=$(basename "$p" .jpg)
    hex=$(ffmpeg -v error -i "$p" -vf "scale=1:1:flags=area,format=rgb24" -f rawvideo - | od -An -tx1 | tr -d ' \n')
    [ $first -eq 1 ] || echo ","
    printf '  "%s": "#%s"' "$name" "$hex"
    first=0
  done
  echo
  echo "}"
} > "$out"
echo "wrote $out ($(grep -c '#' "$out") colours)"
