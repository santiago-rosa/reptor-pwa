#!/bin/sh
# The old address must send every path to the same path on the new one (Epic 37, rule 3), so invite
# links and gym QR codes already handed out keep working. Retries while a fresh deploy goes live.
#   usage: sh scripts/check-redirect.sh <old https://host> <new https://host> [timeout_seconds]
set -u
OLD="${1:?usage: check-redirect.sh <old> <new> [timeout_seconds]}"; OLD="${OLD%/}"
NEW="${2:?usage: check-redirect.sh <old> <new> [timeout_seconds]}"; NEW="${NEW%/}"
TIMEOUT="${3:-90}"
INTERVAL=5

check_once() {
  for path in / /join/smokecheck /gym/join/smokecheck; do
    got="$(curl -s -o /dev/null -H 'Cache-Control: no-cache' -w '%{http_code} %{redirect_url}' "$OLD$path")"
    case "$got" in
      "301 $NEW$path"|"308 $NEW$path") ;;
      *) echo "$OLD$path answered \"$got\", expected a permanent redirect to $NEW$path"; return 1 ;;
    esac
  done
  echo "every path redirects to $NEW"
}

elapsed=0
while :; do
  if result="$(check_once)"; then echo "Redirect check passed: $OLD $result"; exit 0; fi
  if [ "$elapsed" -ge "$TIMEOUT" ]; then echo "::error::Redirect check failed after ${TIMEOUT}s: $result" >&2; exit 1; fi
  echo "Not ready yet (${elapsed}s): $result; retrying in ${INTERVAL}s"
  sleep "$INTERVAL"; elapsed=$((elapsed + INTERVAL))
done
