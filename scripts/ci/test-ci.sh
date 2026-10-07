#!/usr/bin/env bash
# Self-tests for the CI scripts' settings reader and prod guard (spec 006, T008; research R2). Run by `gates`:
#
#   bash scripts/ci/test-ci.sh
#
# Each case writes a settings file in a temporary directory and checks what scripts/ci/lib.sh reads from it, which
# must be what Vite's loadEnv reads (the build uses the same parser). Needs `npm ci` (it imports vite).

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
failures=0
cases=0

pass() { printf 'ok   %s\n' "$1"; }
fail() {
  printf 'FAIL %s\n' "$1"
  failures=$((failures + 1))
}

# expect_value NAME CONTENT KEY EXPECTED: vite_setting reads EXPECTED for KEY from a file holding CONTENT.
expect_value() {
  local name=$1 content=$2 key=$3 expected=$4 got
  cases=$((cases + 1))
  printf '%s\n' "$content" > "$tmp/settings"
  got=$(vite_setting "$tmp/settings" cms-prod "$key")
  if [ "$got" = "$expected" ]; then pass "$name"; else fail "$name: expected '$expected', got '$got'"; fi
}

# expect_check NAME ENV CONTENT pass|fail [MESSAGE]: check_settings passes, or fails with MESSAGE in its error.
expect_check() {
  local name=$1 env_name=$2 content=$3 outcome=$4 message=${5:-} output status
  cases=$((cases + 1))
  printf '%s\n' "$content" > "$tmp/settings"
  status=0
  output=$( (check_settings "$env_name" "$tmp/settings") 2>&1) || status=$?
  if [ "$outcome" = 'pass' ] && [ "$status" -eq 0 ]; then pass "$name"; return; fi
  if [ "$outcome" = 'fail' ] && [ "$status" -ne 0 ] && [[ "$output" == *"$message"* ]]; then pass "$name"; return; fi
  fail "$name: expected $outcome${message:+ ($message)}, got status $status: $output"
}

url='VITE_API_BASE_URL=https://cms-api-next.curiouslearning.net'

# The spellings Vite accepts (QA round 1, D3); a grep-based reader misread each of them.
expect_value 'plain' 'VITE_API_MODE=http' VITE_API_MODE 'http'
expect_value 'spaces around =' 'VITE_API_MODE = mock' VITE_API_MODE 'mock'
expect_value 'export prefix' 'export VITE_API_MODE=mock' VITE_API_MODE 'mock'
expect_value 'leading spaces' '  VITE_API_MODE=mock' VITE_API_MODE 'mock'
expect_value 'trailing comment' 'VITE_API_MODE=http # mock' VITE_API_MODE 'http'
expect_value 'double quotes and comment' 'VITE_API_MODE="mock" # http' VITE_API_MODE 'mock'
expect_value 'single quotes' "VITE_API_MODE='http'" VITE_API_MODE 'http'
expect_value 'last assignment wins' $'VITE_API_MODE=http\nVITE_API_MODE=mock' VITE_API_MODE 'mock'
expect_value 'commented-out line' $'# VITE_API_MODE=mock\nVITE_API_MODE=http' VITE_API_MODE 'http'
expect_value 'CRLF line endings' $'VITE_API_MODE=http\r' VITE_API_MODE 'http'
expect_value 'unset key' 'VITE_API_MODE=http' VITE_API_BASE_URL ''

# A shell variable must not leak into the reading (loadEnv would prefer it).
cases=$((cases + 1))
printf 'VITE_API_MODE=http\n' > "$tmp/settings"
if [ "$(VITE_API_MODE=mock vite_setting "$tmp/settings" cms-prod VITE_API_MODE)" = 'http' ]; then
  pass 'shell VITE_API_MODE ignored'
else
  fail 'shell VITE_API_MODE leaked into the reading'
fi

# The prod guard and the required keys.
expect_check 'prod http' prod $'VITE_API_MODE=http\n'"$url" pass
expect_check 'prod mock' prod $'VITE_API_MODE=mock\n'"$url" fail "prod only takes http builds"
expect_check 'prod mock with spaces' prod $'VITE_API_MODE = mock\n'"$url" fail "prod only takes http builds"
expect_check 'prod mock with export' prod $'export VITE_API_MODE=mock\n'"$url" fail "prod only takes http builds"
expect_check 'prod http overridden later' prod $'VITE_API_MODE=http\n'"$url"$'\nVITE_API_MODE=mock' fail "prod only takes http builds"
expect_check 'prod mode only in a comment' prod $'VITE_API_MODE=mock # http\n'"$url" fail "prod only takes http builds"
expect_check 'mode missing' test "$url" fail "must set VITE_API_MODE"
expect_check 'URL missing' test 'VITE_API_MODE=mock' fail "must set VITE_API_BASE_URL"
expect_check 'test mock' test $'VITE_API_MODE=mock\nVITE_API_BASE_URL=https://cms-api-test.curiouslearning.net' pass

# The committed files themselves.
expect_check 'committed .env.cms-test' test "$(cat .env.cms-test)" pass
expect_check 'committed .env.cms-prod' prod "$(cat .env.cms-prod)" pass

printf '%s cases, %s failed\n' "$cases" "$failures"
[ "$failures" -eq 0 ]
