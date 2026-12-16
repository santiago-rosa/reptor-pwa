# Reptor brand mark

**Chosen mark: M1 · Flat R-Jaw** (2026-12-16). The letter R drawn as a gator head: the stem is the back, the bowl is the snout with a slit eye, and the leg is the open lower jaw. One flat green on the app's near-black background.

- Green `#22c55e`, background `#030712` (the dark theme's canvas).
- Use the same mark everywhere: app icon, favicon, Instagram picture.

## Files
| File | Use |
|---|---|
| `reptor-mark.svg` | The R alone on a transparent background (print, web, watermark) |
| `icon.svg` | Master for the app icons (full-bleed square, the OS rounds the corners) |
| `icon-maskable.svg` | Master for the Android maskable icon (the R fits inside the 80% safe circle) |
| `instagram.svg` → `instagram-1080.png` | Instagram profile picture (fits the circle crop) |
| `concepts/` | Every concept that was explored. Open `concepts/index.html` in a browser to compare them |

Shipped files (generated, don't edit by hand): `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `public/favicon.ico`. `public/favicon.svg` is hand-kept (rounded tile).

## Regenerate
After changing a master SVG, run `docs/brand/render-icons.sh` (macOS: Chrome + `sips`).
