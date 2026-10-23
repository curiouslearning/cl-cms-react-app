#!/usr/bin/env bash
# Self-tests for the CI scripts' settings reader and prod guard (spec 006, T008; research R2), and the VM test path's
# scripts against fakes (specs/014-env-pipeline). Run by `ci-scripts`:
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

# The committed files themselves.
expect_check 'committed .env.cms-test' test "$(cat .env.cms-test)" pass
expect_check 'committed .env.cms-prod' prod "$(cat .env.cms-prod)" pass

# The VM test path (specs/014-env-pipeline): publish-image.sh and request-test-deploy.sh against a fake gcloud and
# docker that log their arguments. No registry, GitHub or Google account is touched.
fakes="$tmp/fakebin"
mkdir -p "$fakes"
# shellcheck disable=SC2016 # the fakes expand their own variables
printf '%s\n' '#!/usr/bin/env bash' 'echo "gcloud $*" >> "$FAKE_LOG"' 'case "$*" in' \
  '  "auth print-access-token") echo token ;;' \
  '  *describe*)' \
  '    if [ -n "${FAKE_LOOKUP_ERROR:-}" ]; then echo "ERROR: PERMISSION_DENIED" >&2; exit 1; fi' \
  '    if [ -n "${FAKE_PUBLISHED:-}" ] || [ -f "$FAKE_LOG.pushed" ]; then echo "${FAKE_DIGEST:-}"; exit 0; fi' \
  '    echo "ERROR: NOT_FOUND: image not found" >&2; exit 1 ;;' \
  'esac' > "$fakes/gcloud"
# shellcheck disable=SC2016
printf '%s\n' '#!/usr/bin/env bash' 'echo "docker $*" >> "$FAKE_LOG"' '[ "$1" = login ] && cat > /dev/null' \
  '[ "$1" = push ] && touch "$FAKE_LOG.pushed"' 'exit 0' > "$fakes/docker"
chmod +x "$fakes/gcloud" "$fakes/docker"
digest_a="sha256:$(printf 'a%.0s' {1..64})"
commit="$(printf '1%.0s' {1..40})"

# expect_script NAME STATUS MESSAGE SCRIPT [ARGS...]: runs scripts/ci/SCRIPT with the fakes first on PATH; it exits
# STATUS (0 or non-zero) and prints MESSAGE. Variables set on the calling line are exported to the script.
expect_script() {
  local name=$1 want=$2 message=$3 script=$4 output status=0
  shift 4
  cases=$((cases + 1))
  output=$(PATH="$fakes:$PATH" FAKE_LOG="$tmp/fake.log" bash "scripts/ci/$script" "$@" < /dev/null 2>&1) || status=$?
  if { [ "$want" = 0 ] && [ "$status" -eq 0 ]; } || { [ "$want" != 0 ] && [ "$status" -ne 0 ]; }; then
    if [[ "$output" == *"$message"* ]]; then pass "$name"; return; fi
  fi
  fail "$name: expected status $want with '$message', got $status: $output"
}
fresh_fakes() { rm -f "$tmp/fake.log" "$tmp/fake.log.pushed" && : > "$tmp/fake.log"; }

fresh_fakes
AR_REPO=reg.example/p/cl-cms GITHUB_SHA=$commit FAKE_DIGEST=$digest_a \
  expect_script 'publish-image: builds and pushes web:<sha>, records it by digest' 0 "Published reg.example/p/cl-cms/web@$digest_a" \
  publish-image.sh "$tmp/ws"
cases=$((cases + 1))
if [ "$(cat "$tmp/ws/image-ref")" = "reg.example/p/cl-cms/web@$digest_a" ] &&
  grep -q -- '--build-arg BUILD_MODE=cms-test' "$tmp/fake.log" &&
  grep -q "docker push reg.example/p/cl-cms/web:$commit" "$tmp/fake.log"; then
  pass 'publish-image: builds in cms-test mode, pushes the commit tag, writes image-ref'
else
  fail "publish-image: image-ref or calls: $(cat "$tmp/ws/image-ref" 2> /dev/null) / $(cat "$tmp/fake.log")"
fi
fresh_fakes
AR_REPO=reg.example/p/cl-cms GITHUB_SHA=$commit FAKE_DIGEST=$digest_a FAKE_PUBLISHED=1 \
  expect_script 'publish-image: a re-run reuses the published digest' 0 'nothing is rebuilt' publish-image.sh "$tmp/ws"
cases=$((cases + 1))
if grep -q 'docker build' "$tmp/fake.log"; then fail 'publish-image: a re-run built again'; else pass 'publish-image: a re-run builds nothing'; fi
fresh_fakes
AR_REPO=reg.example/p/cl-cms GITHUB_SHA=$commit FAKE_LOOKUP_ERROR=1 \
  expect_script 'publish-image: a lookup error other than not found stops it' 1 'could not look up' publish-image.sh "$tmp/ws"
fresh_fakes
AR_REPO=reg.example/p/cl-cms GITHUB_SHA=$commit FAKE_DIGEST=oops \
  expect_script 'publish-image: refuses a digest it cannot read' 1 'could not read the digest' publish-image.sh "$tmp/ws"
GITHUB_SHA=$commit expect_script 'publish-image: needs AR_REPO' 1 'AR_REPO' publish-image.sh "$tmp/ws"

expect_script 'request-test-deploy: needs INFRA_REPO and its token' 1 'INFRA_REPO INFRA_REPO_TOKEN' \
  request-test-deploy.sh "$tmp/ws"
INFRA_REPO='not a repo' INFRA_REPO_TOKEN=x GITHUB_SHA=$commit \
  expect_script 'request-test-deploy: INFRA_REPO is owner/name' 1 'must be owner/name' request-test-deploy.sh "$tmp/ws"
INFRA_REPO=org/repo INFRA_REPO_TOKEN=x GITHUB_SHA=$commit \
  expect_script 'request-test-deploy: needs publish-image first' 1 'publish-image must run first' \
  request-test-deploy.sh "$tmp/none"

printf '%s cases, %s failed\n' "$cases" "$failures"
[ "$failures" -eq 0 ]
