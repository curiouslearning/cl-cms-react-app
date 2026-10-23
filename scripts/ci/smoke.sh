#!/usr/bin/env bash
# Checks the live site after a deploy (spec 006 US2/US4, research R6).
#
#   bash scripts/ci/smoke.sh       # uses dist/index.html from the build just deployed
#
# Tries APP_URL first. If it can't be reached or doesn't answer 200 (custom domain not connected yet), falls back to
# https://$FIREBASE_SITE.web.app (SMOKE_FALLBACK_URL overrides it, for local runs). A site that answers but serves
# another release fails. The deploy jobs run in a serial group per site (research R8), so no other pipeline deploy can
# replace the release in between: a different release means this one didn't take effect, or someone deployed outside
# the pipeline. It is retried only briefly, for CDN propagation (SMOKE_ATTEMPTS=3, SMOKE_DELAY_SECONDS=10).
#
# Passes when: / answers 200 with no-cache and nosniff and references the entry script just built; that script answers
# 200 as JavaScript, cached for at most MAX_ASSET_AGE seconds and not `immutable`; a deep link (/languages) answers 200
# with the same index.html; a missing file under /assets/ answers 404 (never index.html), cached for at most
# MAX_ASSET_AGE seconds. Research R5: a long lifetime on /assets/ could pin a 404 in browsers past a rollback.
# When firebase.json rewrites /api/** to Cloud Run (spec 011 FR-009; cl-cms-app T020/T021), also: /api/me answers 200
# JSON from the API (never index.html), and /api/previews/x/ gets the API's own answer, not a redirect to the path
# without the slash (trailingSlash: false must not apply to the rewrite) and not index.html. /health is not rewritten:
# the API's pipeline checks it on the Cloud Run URL.

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

entry=$(entry_chunk dist)
attempts=${SMOKE_ATTEMPTS:-3}
delay=${SMOKE_DELAY_SECONDS:-10}

candidates=()
if [ -n "${APP_URL:-}" ]; then candidates+=("${APP_URL%/}"); fi
fallback=${SMOKE_FALLBACK_URL:-${FIREBASE_SITE:+https://${FIREBASE_SITE}.web.app}}
if [ -n "$fallback" ]; then candidates+=("${fallback%/}"); fi
[ "${#candidates[@]}" -gt 0 ] || die 'set APP_URL or FIREBASE_SITE'

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# The longest browser cache allowed under /assets/ (firebase.json: public, max-age=600).
readonly MAX_ASSET_AGE=600
missing_asset="/assets/__smoke-missing-${CIRCLE_SHA1:-local}.js"
# shellcheck disable=SC2016 # JavaScript, not shell
api_rewrite=$(node -e '
  const rewrites = require("./firebase.json").hosting?.rewrites ?? []
  process.stdout.write(rewrites.some((r) => r.source === "/api/**" && r.run) ? "yes" : "no")
') || die 'could not read firebase.json'

status=''
problems=()

# GET URL into $tmp/body and $tmp/headers; sets $status (000 when there was no answer).
fetch() {
  status=$(curl -sS --max-time 20 -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' "$1" 2> "$tmp/error" || true)
  if [ -z "$status" ] || [ "$status" = '000' ]; then
    status='000'
    : > "$tmp/headers"
    : > "$tmp/body"
  fi
}

# The last value of a response header, lower-cased name, without CR.
header() {
  grep -i "^$1:" "$tmp/headers" | tail -n 1 | cut -d: -f2- | tr -d '\r' | sed 's/^ *//' || true
}

# Fails (adds a problem) unless the last answer's Cache-Control is short-lived enough for /assets/ (research R5).
check_asset_cache() {
  local what=$1 cache age
  cache=$(header cache-control)
  if [[ "$cache" == *immutable* ]]; then problems+=("${what} Cache-Control '${cache}' must not be immutable"); fi
  if [[ "$cache" =~ max-age=([0-9]+) ]]; then
    age=${BASH_REMATCH[1]}
    if [ "$age" -gt "$MAX_ASSET_AGE" ]; then
      problems+=("${what} Cache-Control '${cache}' exceeds max-age=${MAX_ASSET_AGE}")
    fi
  fi
}

# Runs every check against BASE; collects failures in $problems. Returns 2 when / doesn't answer 200.
check_site() {
  local base=$1
  problems=()

  fetch "$base/"
  if [ "$status" != '200' ]; then
    problems+=("GET / answered ${status} $(head -c 200 "$tmp/error" 2> /dev/null || true)")
    return 2
  fi
  grep -qF "/assets/${entry}" "$tmp/body" || problems+=("GET / does not reference /assets/${entry}: another release is live (deploys are serialized, so this one did not take effect or someone deployed outside the pipeline)")
  [[ "$(header cache-control)" == *no-cache* ]] || problems+=("GET / Cache-Control is '$(header cache-control)', expected no-cache")
  [ "$(header x-content-type-options)" = 'nosniff' ] || problems+=('GET / lacks X-Content-Type-Options: nosniff')

  fetch "$base/assets/${entry}"
  [ "$status" = '200' ] || problems+=("GET /assets/${entry} answered ${status}")
  [[ "$(header content-type)" == *javascript* ]] || problems+=("GET /assets/${entry} Content-Type is '$(header content-type)'")
  [[ "$(header cache-control)" == *max-age=* ]] || problems+=("GET /assets/${entry} Cache-Control is '$(header cache-control)', expected a max-age")
  check_asset_cache "GET /assets/${entry}"

  fetch "$base${missing_asset}"
  [ "$status" = '404' ] || problems+=("GET ${missing_asset} answered ${status}, expected 404 (a missing asset must never get index.html)")
  check_asset_cache "GET ${missing_asset}"

  fetch "$base/languages"
  [ "$status" = '200' ] || problems+=("GET /languages (SPA fallback) answered ${status}")
  grep -qF "/assets/${entry}" "$tmp/body" || problems+=('GET /languages does not serve the new index.html')

  if [ "$api_rewrite" = 'yes' ]; then
    fetch "$base/api/me"
    [ "$status" = '200' ] || problems+=("GET /api/me (Hosting → Cloud Run) answered ${status}")
    [[ "$(header content-type)" == *json* ]] || problems+=("GET /api/me Content-Type is '$(header content-type)', expected JSON from the API")
    if grep -qF "/assets/${entry}" "$tmp/body"; then problems+=('GET /api/me served index.html: the /api/** rewrite is not in effect'); fi

    fetch "$base/api/previews/x/"
    case $status in
      000) problems+=('GET /api/previews/x/ got no answer') ;;
      3??) problems+=("GET /api/previews/x/ answered ${status} to '$(header location)': a trailing slash must reach the API, not redirect") ;;
    esac
    if grep -qF "/assets/${entry}" "$tmp/body"; then problems+=('GET /api/previews/x/ served index.html instead of the API'); fi
  fi

  [ "${#problems[@]}" -eq 0 ]
}

for index in "${!candidates[@]}"; do
  base=${candidates[$index]}
  is_last=$([ "$index" -eq $((${#candidates[@]} - 1)) ] && echo yes || echo no)
  for attempt in $(seq 1 "$attempts"); do
    printf 'Smoke test %s (attempt %s/%s), expecting entry %s\n' "$base" "$attempt" "$attempts" "$entry"
    result=0
    check_site "$base" || result=$?
    if [ "$result" -eq 0 ]; then
      printf 'Smoke test passed: %s\n' "$base"
      exit 0
    fi
    printf '  %s\n' "${problems[@]}"
    if [ "$result" -eq 2 ] && [ "$is_last" = 'no' ]; then
      printf 'WARNING: %s is not answering 200 (custom domain not connected yet?); checking the next address instead.\n' "$base"
      continue 2
    fi
    if [ "$attempt" -lt "$attempts" ]; then sleep "$delay"; fi
  done
  die "smoke test failed for $base"
done
