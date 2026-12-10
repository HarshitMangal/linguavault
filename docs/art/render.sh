#!/usr/bin/env bash
# Renders the README artwork in docs/ with headless Chrome. Run from docs/art.
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
BASE="file:///$(cygpath -m "$PWD")"
OUT="$(cygpath -m "$PWD/..")"
shot() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
  --window-size="$2" --virtual-time-budget=6000 --screenshot="$OUT/$1" "$3" 2>/dev/null | tail -1; }
section() { shot "section-$1.png" 1280,200 "$BASE/section.html?hi=$2&en=$3"; }

shot banner.png 1280,560 "$BASE/banner.html"
shot architecture.png 1280,470 "$BASE/architecture.html"
section built   "%E0%A4%AC%E0%A4%A8%E0%A4%BE%E0%A4%B5%E0%A4%9F" "How%20it%20is%20built"
section look    "%E0%A4%9D%E0%A4%B2%E0%A4%95" "A%20look%20around"
section crawler "%E0%A4%96%E0%A5%8B%E0%A4%9C%E0%A5%80" "How%20the%20crawler%20works"
section start   "%E0%A4%B6%E0%A5%81%E0%A4%B0%E0%A5%81%E0%A4%86%E0%A4%A4" "Run%20it%20on%20your%20laptop"
section online  "%E0%A4%A4%E0%A5%88%E0%A4%A8%E0%A4%BE%E0%A4%A4%E0%A5%80" "Where%20it%20lives%20online"

# The grain texture makes PNGs heavy, so the README uses high quality JPGs.
cd "$OUT" && python -c "
from PIL import Image; import glob, os
for f in glob.glob('banner.png') + glob.glob('architecture.png') + glob.glob('section-*.png'):
    Image.open(f).convert('RGB').save(f[:-4] + '.jpg', quality=90, optimize=True, progressive=True); os.remove(f)
"
