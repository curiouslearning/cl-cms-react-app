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

# Expansions are refused in the two keys (QA round 2, N4): the settings must be literal.
expect_check 'expansion with braces in the mode' prod $'VITE_API_MODE=${CMS_MODE}\n'"$url" fail "must be literal"
expect_check 'bare expansion in the URL' test $'VITE_API_MODE=mock\nVITE_API_BASE_URL=https://$API_HOST' fail "must be literal"
expect_check 'expansion with export and spaces' prod $'export VITE_API_MODE = ${MODE:-http}\n'"$url" fail "must be literal"
expect_check 'expansion in a later override' prod $'VITE_API_MODE=http\n'"$url"$'\nVITE_API_MODE=$X' fail "must be literal"
expect_check 'a dollar sign in another key is fine' test $'VITE_API_MODE=mock\nVITE_API_BASE_URL=https://cms-api-test.curiouslearning.net\nVITE_OTHER=${X}' pass

# Same origin (spec 011, runbook F5): VITE_API_BASE_URL may be present and empty, never missing.
expect_check 'test same origin (empty URL)' test $'VITE_API_MODE=http\nVITE_API_BASE_URL=' pass
expect_check 'prod same origin (empty URL)' prod $'VITE_API_MODE=http\nVITE_API_BASE_URL=' pass
expect_check 'empty URL with export and spaces' prod $'VITE_API_MODE=http\nexport VITE_API_BASE_URL = ' pass
expect_check 'empty URL in quotes' test $'VITE_API_MODE=http\nVITE_API_BASE_URL=""' pass
expect_check 'URL only in a comment' test $'VITE_API_MODE=http\n# VITE_API_BASE_URL=' fail "must set VITE_API_BASE_URL"
expect_check 'URL key with a longer name only' test $'VITE_API_MODE=http\nVITE_API_BASE_URL_OLD=' fail "must set VITE_API_BASE_URL"
expect_check 'empty mode' test $'VITE_API_MODE=\nVITE_API_BASE_URL=' fail "must set VITE_API_MODE"
expect_check 'development same origin' development $'VITE_API_MODE=http\nVITE_API_BASE_URL=' pass

# The environments mode_for knows.
expect_mode() {
  local env_name=$1 expected=$2 got status=0
  cases=$((cases + 1))
  got=$( (mode_for "$env_name") 2>&1) || status=$?
  if [ "$expected" = 'fail' ]; then
    if [ "$status" -ne 0 ] && [[ "$got" == *'expected development, test or prod'* ]]; then pass "mode_for $env_name refused"
    else fail "mode_for $env_name: expected a refusal, got status $status: $got"; fi
  elif [ "$status" -eq 0 ] && [ "$got" = "$expected" ]; then pass "mode_for $env_name"
  else fail "mode_for $env_name: expected $expected, got status $status: $got"; fi
}
expect_mode development cms-development
expect_mode test cms-test
expect_mode prod cms-prod
expect_mode staging fail
expect_mode production fail

# credentials_source (spec 011, research R5): CircleCI token first, else a readable credentials file, else a refusal.
expect_credentials() {
  local name=$1 expected=$2 token=$3 file=$4 got status=0
  cases=$((cases + 1))
  got=$( (CIRCLE_OIDC_TOKEN="$token" GOOGLE_APPLICATION_CREDENTIALS="$file" credentials_source) 2>&1) || status=$?
  case $expected in
    circleci | file)
      if [ "$status" -eq 0 ] && [ "$got" = "$expected" ]; then pass "$name"; else fail "$name: got status $status: $got"; fi ;;
    *)
      if [ "$status" -ne 0 ] && [[ "$got" == *"$expected"* ]]; then pass "$name"; else fail "$name: expected '$expected', got status $status: $got"; fi ;;
  esac
}
printf '{}' > "$tmp/gha-creds.json"
expect_credentials 'credentials: CircleCI token wins' circleci 'eyJ.token.sig' "$tmp/gha-creds.json"
expect_credentials 'credentials: GitHub Actions file' file '' "$tmp/gha-creds.json"
expect_credentials 'credentials: unreadable file' "which can't be read" '' "$tmp/missing.json"
expect_credentials 'credentials: none' 'run google-github-actions/auth first' '' ''

# The committed files themselves.
expect_check 'committed .env.cms-test' test "$(cat .env.cms-test)" pass
expect_check 'committed .env.cms-prod' prod "$(cat .env.cms-prod)" pass

# scrub_debug_log field names (research R12): every value marked LEAKED must go; the plain line must stay.
scrub_case() {
  local name=$1 line=$2 out
  cases=$((cases + 1))
  printf '%s\n' "$line" 'plain line: deploying to site demo-cms' > "$tmp/scrub-in"
  if ! scrub_debug_log "$tmp/scrub-in" "$tmp/scrub-out"; then fail "$name: scrub failed"; return; fi
  out=$(cat "$tmp/scrub-out")
  if [[ "$out" == *LEAKED* ]]; then fail "$name: left $(grep LEAKED "$tmp/scrub-out")"
  elif [[ "$out" != *'plain line: deploying to site demo-cms'* ]]; then fail "$name: changed an ordinary line"
  else pass "$name"; fi
}
scrub_case 'scrub: accessToken' '{"accessToken":"LEAKED1-abc"}'
scrub_case 'scrub: idToken' '{"idToken": "LEAKED2-abc"}'
scrub_case 'scrub: refreshToken' '{"refreshToken" : "LEAKED3-abc"}'
scrub_case 'scrub: token' '{"token":"LEAKED4-abc","other":1}'
scrub_case 'scrub: subjectToken (form)' 'subjectToken=LEAKED5-abc&grant_type=x'
scrub_case 'scrub: subject_token (form)' 'grant_type=x&subject_token=LEAKED6-abc'
scrub_case 'scrub: client_secret' '{"client_secret":"LEAKED7-abc"}'
scrub_case 'scrub: CLIENT_SECRET upper case' 'CLIENT_SECRET=LEAKED8-abc'
scrub_case 'scrub: AccessToken mixed case' '{"AccessToken":"LEAKED9-abc"}'
scrub_case 'scrub: header-style name' 'x-goog-iam-authorization-token: LEAKED10-abc'
scrub_case 'scrub: password' '{"password":"LEAKED11-abc"}'
scrub_case 'scrub: access_token' '{"access_token":"LEAKED12-abc","expires_in":3599}'
scrub_case 'scrub: Bearer value' 'authorization: Bearer LEAKED13-abc'
scrub_case 'scrub: ya29 token in text' 'got ya29.LEAKED14-abc from sts'

# deploy_cleanup (research R12): after it, no token, no credentials and no unscrubbed log may remain, even when the
# scrub fails. Each case runs in its own directory and subshell (deploy_cleanup switches errexit off).
oidc='eyJhbGciOiJub25lIn0.eyJzdWIiOiJjaXJjbGUifQ.cleanup-test-sig'
secret_lines() {
  printf '%s\n' "subject token: $oidc" 'Authorization: Bearer ya29.a0-cleanup-secret' \
    '{"access_token":"ya29.cleanup-other","id_token":"eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln"}'
}
leaks() {
  grep -rlE "cleanup-test-sig|cleanup-secret|cleanup-other|c2ln" "$@" 2> /dev/null || true
}
# cleanup_case NAME STATUS SETUP EXPECT_ARTIFACT(yes|no)
cleanup_case() {
  local name=$1 status=$2 setup=$3 expect_artifact=$4 dir problems=''
  cases=$((cases + 1))
  dir="$tmp/cleanup-$cases"
  mkdir -p "$dir/work"
  secret_lines > "$dir/firebase-debug.log"
  printf '%s' "$oidc" > "$dir/work/oidc-token"
  ( cd "$dir" && eval "$setup" && CIRCLE_OIDC_TOKEN="$oidc" deploy_cleanup "$status" "$dir/work" ) > /dev/null 2>&1
  [ ! -e "$dir/work" ] || problems+=' credentials left;'
  [ ! -e "$dir/firebase-debug.log" ] || problems+=' original log left;'
  [ -z "$(leaks "$dir")" ] || problems+=" token left in: $(leaks "$dir");"
  if [ "$expect_artifact" = 'yes' ]; then
    [ -f "$dir/ci-artifacts/firebase-debug.log" ] || problems+=' no scrubbed artifact;'
    grep -q 'REDACTED' "$dir/ci-artifacts/firebase-debug.log" 2> /dev/null || problems+=' artifact not redacted;'
  else
    [ ! -e "$dir/ci-artifacts/firebase-debug.log" ] || problems+=' unexpected artifact;'
  fi
  if [ -z "$problems" ]; then pass "$name"; else fail "$name:$problems"; fi
}
cleanup_case 'cleanup: failed deploy keeps a scrubbed log' 1 ':' yes
cleanup_case 'cleanup: successful deploy keeps nothing' 0 ':' no
cleanup_case 'cleanup: failing scrub (artifact path is a directory)' 1 'mkdir -p ci-artifacts/firebase-debug.log' no
cleanup_case 'cleanup: failing scrub (node fails)' 1 'node() { return 127; }' no

printf '%s cases, %s failed\n' "$cases" "$failures"
[ "$failures" -eq 0 ]
