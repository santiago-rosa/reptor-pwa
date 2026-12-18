#!/bin/sh
# Post-deploy smoke check: the deployed app's JavaScript must contain a real Supabase URL and no
# placeholder, and a deep link (/join/<code>) must serve the app. Catches the 2026-12-05 incident
# (env values baked in as "[SENSITIVE]" -> black screen) and the 2026-12-07 one (deep links 404).
#   usage: sh scripts/smoke-check-deploy.sh <https://host> [timeout_seconds]   (any host: Vercel, Cloudflare)
#
# Right after a deploy, the domain can briefly serve a stale index.html that points at the previous
# bundle (which then 404s or is the old build). So the whole check (fresh index.html -> its bundle)
# is retried until it passes or the timeout runs out. A truly broken deploy keeps failing.
set -u
BASE="${1:?usage: smoke-check-deploy.sh <url> [timeout_seconds]}"
BASE="${BASE%/}"
TIMEOUT="${2:-90}"
INTERVAL=5
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# One attempt. Prints the reason and returns 1 on failure.
check_once() {
  curl -fsS -H 'Cache-Control: no-cache' "$BASE/?smoke=$(date +%s)" -o "$TMP/index.html" 2>/dev/null \
    || { echo "index.html could not be fetched"; return 1; }
  JS="$(grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' "$TMP/index.html" | head -1)"
  [ -n "$JS" ] || { echo "no main bundle referenced in index.html"; return 1; }
  curl -fsS "$BASE$JS" -o "$TMP/main.js" 2>/dev/null || { echo "main bundle $JS could not be fetched"; return 1; }
  if grep -q '\[SENSITIVE\]' "$TMP/main.js"; then
    echo "$JS contains the [SENSITIVE] placeholder (env vars were not available at build time)"; return 1
  fi
  grep -qE 'https://[a-z0-9]+\.supabase\.co' "$TMP/main.js" || { echo "no https://<project>.supabase.co URL in $JS"; return 1; }
  # Deep links must load the app, not the host's 404: a phone without the service worker yet asks the
  # server for /join/<code> directly (invite links failed this way until 2026-12-07).
  curl -fsS -H 'Cache-Control: no-cache' "$BASE/join/smokecheck" -o "$TMP/deep.html" 2>/dev/null \
    || { echo "deep link /join/smokecheck did not return the app (no SPA rewrite?)"; return 1; }
  grep -q '/assets/index-' "$TMP/deep.html" || { echo "deep link /join/smokecheck is not index.html"; return 1; }
  echo "$JS has a Supabase URL and no placeholders; deep links serve the app"
}

elapsed=0
while :; do
  if result="$(check_once)"; then
    echo "Smoke check passed: $BASE $result"
    exit 0
  fi
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    echo "::error::Smoke check failed for $BASE after ${TIMEOUT}s: $result" >&2
    exit 1
  fi
  echo "Not ready yet (${elapsed}s): $result; retrying in ${INTERVAL}s"
  sleep "$INTERVAL"
  elapsed=$((elapsed + INTERVAL))
done
