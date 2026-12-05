#!/bin/sh
# Post-deploy smoke check: the deployed app's JavaScript must contain a real Supabase URL and no
# placeholder. Catches the 2026-12-05 incident (env values baked in as "[SENSITIVE]" -> black screen).
#   usage: sh scripts/smoke-check-deploy.sh https://reptor-pwa.vercel.app
set -eu
BASE="${1:?usage: smoke-check-deploy.sh <url>}"
BASE="${BASE%/}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fail() { echo "::error::Smoke check failed for $BASE: $1" >&2; exit 1; }

# Retry briefly: the alias can take a few seconds to point at the new deployment
for attempt in 1 2 3 4 5; do
  if curl -fsS "$BASE/" -o "$TMP/index.html"; then break; fi
  [ "$attempt" = 5 ] && fail "index.html could not be fetched"
  sleep 5
done

JS="$(grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' "$TMP/index.html" | head -1 || true)"
[ -n "$JS" ] || fail "no main bundle referenced in index.html"
curl -fsS "$BASE$JS" -o "$TMP/main.js" || fail "main bundle $JS could not be fetched"

if grep -q '\[SENSITIVE\]' "$TMP/main.js"; then fail "the bundle contains the [SENSITIVE] placeholder (env vars were not available at build time)"; fi
grep -qE 'https://[a-z0-9]+\.supabase\.co' "$TMP/main.js" || fail "no https://<project>.supabase.co URL found in the bundle"

echo "Smoke check passed: $BASE$JS has a Supabase URL and no placeholders"
