#!/usr/bin/env bash
# Regenerate src/content/video-manifest.json. For every video:
#   v      short content hash of the MP4      -> cache-busting ?v= in its URL
#   pv     short content hash of the poster   -> cache-busting ?v= in its URL
#   color  average colour of the poster       -> box background before it loads
# Run after adding or replacing any video or poster (needs ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
out=src/content/video-manifest.json
hash() { [ -f "$1" ] && sha1sum "$1" | cut -c1-8 || echo ""; }
{
  echo "{"
  first=1
  for f in public/videos/*.mp4; do
    name=$(basename "$f" .mp4)
    poster="public/videos/posters/$name.jpg"
    color=""
    if [ -f "$poster" ]; then
      color="#$(ffmpeg -v error -i "$poster" -vf "scale=1:1:flags=area,format=rgb24" -f rawvideo - | od -An -tx1 | tr -d ' \n')"
    fi
    [ $first -eq 1 ] || echo ","
    printf '  "%s": { "v": "%s", "pv": "%s", "color": "%s" }' "$name" "$(hash "$f")" "$(hash "$poster")" "$color"
    first=0
  done
  echo
  echo "}"
} > "$out"
echo "wrote $out ($(grep -c '"v"' "$out") videos)"
