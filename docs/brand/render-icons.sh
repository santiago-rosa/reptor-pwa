#!/bin/zsh
# Regenerates every raster icon from the SVG masters in docs/brand/ (macOS: Chrome + sips).
# usage: docs/brand/render-icons.sh
set -e
cd "$(dirname "$0")/../.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d)
render() { # svg size out
  print "<html><body style='margin:0'><img src='file://$PWD/$1' width=$2 height=$2 style='display:block'></body></html>" > $tmp/p.html
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --screenshot=$3 --window-size=$2,$2 file://$tmp/p.html >/dev/null 2>&1
}
render docs/brand/icon.svg 1024 $tmp/icon.png
render docs/brand/icon-maskable.svg 1024 $tmp/maskable.png
render docs/brand/instagram.svg 1080 docs/brand/instagram-1080.png
sips -z 512 512 $tmp/icon.png --out public/icons/icon-512.png >/dev/null
sips -z 192 192 $tmp/icon.png --out public/icons/icon-192.png >/dev/null
sips -z 512 512 $tmp/maskable.png --out public/icons/icon-maskable-512.png >/dev/null
sips -z 180 180 $tmp/icon.png --out public/icons/apple-touch-icon.png >/dev/null
for s in 16 32 48; do sips -z $s $s $tmp/icon.png --out $tmp/f$s.png >/dev/null; done
python3 - $tmp/f16.png $tmp/f32.png $tmp/f48.png public/favicon.ico <<'PY'
import struct, sys
*pngs, out = sys.argv[1:]
data = [open(p, 'rb').read() for p in pngs]
sizes = [16, 32, 48]
head = struct.pack('<HHH', 0, 1, len(data))
offset = 6 + 16 * len(data)
entries = b''
for s, d in zip(sizes, data):
    entries += struct.pack('<BBBBHHII', s, s, 0, 0, 1, 32, len(d), offset)
    offset += len(d)
open(out, 'wb').write(head + entries + b''.join(data))
PY
rm -rf $tmp
echo "icons rendered"
