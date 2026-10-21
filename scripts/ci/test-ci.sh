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

# hosting-release.sh (spec 011, research R8) against stub gcloud and curl. The stub curl keeps the live version in
# $STUB_STATE, answers GET .../channels/live with it and makes a POST .../releases?versionName=X live; it logs its
# arguments, so the test can check that the token never appears on a command line.
stubs="$tmp/stub-bin"
mkdir -p "$stubs"
cat > "$stubs/gcloud" <<'STUB'
#!/usr/bin/env bash
[ "$*" = 'auth print-access-token' ] && [ -z "${STUB_NO_TOKEN:-}" ] && { echo 'fake-access-token'; exit 0; }
exit 1
STUB
cat > "$stubs/curl" <<'STUB'
#!/usr/bin/env bash
out='' url='' post=no
printf '%s\n' "$*" >> "$STUB_LOG"
while [ "$#" -gt 0 ]; do
  case $1 in
    -o) out=$2; shift ;;
    -X) [ "$2" = POST ] && post=yes; shift ;;
    -H | --data | --max-time) shift ;;
    http*) url=$1 ;;
  esac
  shift
done
if [ "$post" = yes ]; then
  [ -z "${STUB_POST_FAIL:-}" ] || exit 22
  printf '%s' "${url#*versionName=}" > "$STUB_STATE"
  printf '{}' > "$out"
  exit 0
fi
live=$(cat "$STUB_STATE")
if [ -n "$live" ]; then printf '{"release":{"version":{"name":"%s"}}}' "$live" > "$out"; else printf '{}' > "$out"; fi
STUB
chmod +x "$stubs/gcloud" "$stubs/curl"

# hosting_case NAME VERB LIVE PREVIOUS DEPLOYED EXPECT(pass|fail) MESSAGE EXPECT_LIVE [EXTRA_ENV]
# PREVIOUS/DEPLOYED: a version, '' (recorded empty) or '-' (no file).
hosting_case() {
  local name=$1 verb=$2 live=$3 previous=$4 deployed=$5 outcome=$6 message=$7 expect_live=$8 extra=${9:-} dir output status=0 problems=''
  cases=$((cases + 1))
  dir="$tmp/hosting-$cases"
  mkdir -p "$dir/ws"
  printf '%s' "$live" > "$dir/state"
  : > "$dir/log"
  if [ "$previous" != '-' ]; then printf '%s\n' "$previous" > "$dir/ws/previous-version"; fi
  if [ "$deployed" != '-' ]; then printf '%s\n' "$deployed" > "$dir/ws/deployed-version"; fi
  output=$(env ${extra:+"$extra"} PATH="$stubs:$PATH" STUB_STATE="$dir/state" STUB_LOG="$dir/log" FIREBASE_SITE=demo \
    bash scripts/ci/hosting-release.sh "$verb" "$dir/ws" 2>&1) || status=$?
  if [ "$outcome" = 'pass' ] && [ "$status" -ne 0 ]; then problems+=" failed ($status): $output;"; fi
  if [ "$outcome" = 'fail' ] && [ "$status" -eq 0 ]; then problems+=" passed: $output;"; fi
  if [ -n "$message" ] && [[ "$output" != *"$message"* ]]; then problems+=" output lacks '$message': $output;"; fi
  if [ "$(cat "$dir/state")" != "$expect_live" ]; then problems+=" live is '$(cat "$dir/state")', expected '$expect_live';"; fi
  if grep -q 'fake-access-token' "$dir/log"; then problems+=' token on a curl command line;'; fi
  case $verb in
    before) [ "$outcome" = fail ] || [ "$(cat "$dir/ws/previous-version")" = "$live" ] || problems+=' previous-version not recorded;' ;;
    after) [ "$outcome" = fail ] || [ "$(cat "$dir/ws/deployed-version")" = "$live" ] || problems+=' deployed-version not recorded;' ;;
  esac
  if [ -z "$problems" ]; then pass "$name"; else fail "$name:$problems"; fi
}
v1=sites/demo/versions/v1
v2=sites/demo/versions/v2
v3=sites/demo/versions/v3
hosting_case 'hosting: before records the live version' before "$v1" - - pass "Live on demo (before): $v1" "$v1"
hosting_case 'hosting: before on a never-released site' before '' - - pass 'nothing yet' ''
hosting_case 'hosting: after records the deployed version' after "$v2" "$v1" - pass "$v2" "$v2"
hosting_case 'hosting: rollback restores the previous version' rollback "$v2" "$v1" "$v2" pass "serves $v1 again" "$v1"
hosting_case 'hosting: rollback without an after record' rollback "$v2" "$v1" - pass "serves $v1 again" "$v1"
hosting_case 'hosting: rollback leaves another deploy alone' rollback "$v3" "$v1" "$v2" fail 'another deploy is live' "$v3"
hosting_case 'hosting: rollback when the deploy never went live' rollback "$v1" "$v1" - pass 'nothing to roll back' "$v1"
hosting_case 'hosting: rollback with no earlier release' rollback "$v2" '' "$v2" fail 'no live release before this deploy' "$v2"
hosting_case 'hosting: rollback without a before record' rollback "$v2" - "$v2" fail 'previous-version not found' "$v2"
hosting_case 'hosting: rollback refused by the API' rollback "$v2" "$v1" "$v2" fail 'refused to release' "$v2" STUB_POST_FAIL=1
hosting_case 'hosting: a foreign version name is refused' rollback "$v2" 'sites/other/versions/x' "$v2" fail 'unexpected previous version' "$v2"
hosting_case 'hosting: no access token' before "$v1" - - fail 'could not get an access token' "$v1" STUB_NO_TOKEN=1

# release-bundle.sh (spec 011, research R7) in a scratch copy of the repository: under node_modules/.cache so Vite
# (read by vite_setting) still resolves, with a stub npm whose "build" writes a bundle baking the mode file's settings.
mkdir -p node_modules/.cache
bundle_root=$(mktemp -d "$PWD/node_modules/.cache/ci-test-bundle.XXXXXX")
# shellcheck disable=SC2064 # expand now: both directories are known
trap "rm -rf '$tmp' '$bundle_root'" EXIT
mkdir -p "$bundle_root/scripts" "$bundle_root/bin"
cp -R scripts/ci "$bundle_root/scripts/ci"
cat > "$bundle_root/bin/npm" <<'STUB'
#!/usr/bin/env bash
# npm run build -- --mode <mode>: a fake dist/ whose entry chunk bakes the settings file's two values (no expansion).
mode=${!#}
value() { grep -E "^$1=" ".env.$mode" | tail -n 1 | cut -d= -f2-; }
printf 'build %s\n' "$mode" >> "$NPM_LOG"
rm -rf dist && mkdir -p dist/assets
printf '<script type="module" crossorigin src="/assets/index-%s.js"></script>\n' "$mode" > dist/index.html
printf 'const e={VITE_API_MODE:"%s",VITE_API_BASE_URL:"%s"};\n' "$(value VITE_API_MODE)" "$(value VITE_API_BASE_URL)" > "dist/assets/index-$mode.js"
STUB
chmod +x "$bundle_root/bin/npm"

# bundle_build NAME TEST_SETTINGS PROD_SETTINGS EXPECTED_FILES EXPECTED_BUILDS: build into a fresh out dir.
bundle_build() {
  local name=$1 test_settings=$2 prod_settings=$3 files=$4 builds=$5 out output status=0 problems=''
  cases=$((cases + 1))
  out="$bundle_root/out-$cases"
  printf '%s\n' "$test_settings" > "$bundle_root/.env.cms-test"
  printf '%s\n' "$prod_settings" > "$bundle_root/.env.cms-prod"
  : > "$bundle_root/npm.log"
  output=$( cd "$bundle_root" && PATH="$bundle_root/bin:$PATH" NPM_LOG="$bundle_root/npm.log" SOURCE_DATE_EPOCH=1700000000 \
    bash scripts/ci/release-bundle.sh build v1.2.3 "$out" 2>&1) || status=$?
  [ "$status" -eq 0 ] || problems+=" failed ($status): $output;"
  [ "$(cd "$out" 2> /dev/null && printf '%s ' ./*.tar.gz)" = "$files" ] || problems+=" files: $(cd "$out" 2> /dev/null && printf '%s ' ./*);"
  [ "$(tr '\n' ' ' < "$bundle_root/npm.log")" = "$builds" ] || problems+=" builds: $(tr '\n' ' ' < "$bundle_root/npm.log");"
  (cd "$out" && sha256sum --check --strict --quiet SHA256SUMS) || problems+=' SHA256SUMS does not verify;'
  if [ -z "$problems" ]; then pass "$name"; else fail "$name:$problems"; fi
}
same=$'VITE_API_MODE=http\nVITE_API_BASE_URL='
bundle_build 'bundle: same settings build one bundle once' "$same" "$same" './cl-cms-app-v1.2.3.tar.gz ' 'build cms-prod '
bundle_build 'bundle: different settings build one each' "$same" $'VITE_API_MODE=http\nVITE_API_BASE_URL=https://api.example.org' \
  './cl-cms-app-v1.2.3-prod.tar.gz ./cl-cms-app-v1.2.3-test.tar.gz ' 'build cms-test build cms-prod '

# bundle_unpack NAME OUT_DIR ENV pass|fail MESSAGE
bundle_unpack() {
  local name=$1 out=$2 env_name=$3 outcome=$4 message=$5 output status=0
  cases=$((cases + 1))
  rm -rf "$bundle_root/dist"
  output=$( cd "$bundle_root" && bash scripts/ci/release-bundle.sh unpack "$out" "$env_name" 2>&1) || status=$?
  if [ "$outcome" = pass ] && [ "$status" -eq 0 ] && [[ "$output" == *"$message"* ]] && [ -f "$bundle_root/dist/index.html" ]; then
    pass "$name"
  elif [ "$outcome" = fail ] && [ "$status" -ne 0 ] && [[ "$output" == *"$message"* ]] && [ ! -e "$bundle_root/dist" ]; then
    pass "$name"
  else
    fail "$name: expected $outcome ($message), got status $status: $output"
  fi
}
one="$bundle_root/out-$((cases - 1))"
two="$bundle_root/out-$cases"
bundle_unpack 'bundle: prod gets the file test ran' "$one" prod pass 'same file test deployed'
bundle_unpack 'bundle: test unpacks its bundle' "$two" test pass 'cl-cms-app-v1.2.3-test.tar.gz for test'
bundle_unpack 'bundle: prod says its bundle differs' "$two" prod pass "prod's bundle is not the one test ran"
cp -R "$two" "$bundle_root/tampered"
printf 'x' >> "$bundle_root/tampered/cl-cms-app-v1.2.3-prod.tar.gz"
bundle_unpack 'bundle: a changed asset is refused' "$bundle_root/tampered" prod fail 'does not match SHA256SUMS'
cp -R "$two" "$bundle_root/edited"
sed -i 's/-prod\.tar\.gz/-test.tar.gz/' "$bundle_root/edited/BUNDLES"
bundle_unpack 'bundle: an edited BUNDLES is refused' "$bundle_root/edited" prod fail 'does not match SHA256SUMS'
bundle_unpack 'bundle: development is not a release environment' "$two" development fail 'usage'

# Reproducible: the same inputs give the same bytes.
cases=$((cases + 1))
again="$bundle_root/again"
printf '%s\n' "$same" > "$bundle_root/.env.cms-test"
printf '%s\n' "$same" > "$bundle_root/.env.cms-prod"
if (cd "$bundle_root" && PATH="$bundle_root/bin:$PATH" NPM_LOG=/dev/null SOURCE_DATE_EPOCH=1700000000 \
  bash scripts/ci/release-bundle.sh build v1.2.3 "$again" > /dev/null 2>&1) &&
  [ "$(cut -d' ' -f1 < "$again/SHA256SUMS")" = "$(cut -d' ' -f1 < "$one/SHA256SUMS")" ]; then
  pass 'bundle: rebuilding gives the same bytes'
else
  fail 'bundle: rebuilding gave different bytes'
fi
expect_bundle_refusal() {
  local name=$1 version=$2 message=$3 output status=0
  cases=$((cases + 1))
  output=$( cd "$bundle_root" && bash scripts/ci/release-bundle.sh build "$version" "$bundle_root/refused-$cases" 2>&1) || status=$?
  if [ "$status" -ne 0 ] && [[ "$output" == *"$message"* ]]; then pass "$name"; else fail "$name: got status $status: $output"; fi
}
expect_bundle_refusal 'bundle: a version that is not vX.Y.Z' 1.2.3 'is not vX.Y.Z'
expect_bundle_refusal 'bundle: a prerelease version' v1.2.3-rc.1 'is not vX.Y.Z'

# check-release.sh (spec 011, research R9) in a throwaway clone: v1.0.0 on main, v1.1.0 on a side branch; a stub gh
# answers the deployments API from STUB_DEPLOYMENT and STUB_DEPLOY_STATE.
release_dir="$tmp/release"
mkdir -p "$release_dir"
(
  cd "$release_dir"
  git init --quiet --initial-branch=main origin
  cd origin
  git -c user.name=ci -c user.email=ci@example.org commit --quiet --allow-empty -m one
  git tag v1.0.0
  git checkout --quiet -b side
  git -c user.name=ci -c user.email=ci@example.org commit --quiet --allow-empty -m two
  git tag v1.1.0
  git checkout --quiet main
  cd ..
  git clone --quiet origin clone
) > /dev/null 2>&1
cat > "$stubs/gh" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$STUB_LOG"
case $2 in
  *'/statuses?'*) printf '%s\n' "${STUB_DEPLOY_STATE:-}" ;;
  *'deployments?environment=test&sha='*) printf '%s\n' "${STUB_DEPLOYMENT:-}" ;;
  *) exit 1 ;;
esac
STUB
chmod +x "$stubs/gh"
script_dir=$PWD/scripts/ci

# release_case NAME ENV VERSION CHECKOUT_REF GITHUB_REF pass|fail MESSAGE [EXTRA_ENV...]
release_case() {
  local name=$1 environment=$2 version=$3 checkout=$4 ref=$5 outcome=$6 message=$7 output status=0
  shift 7
  cases=$((cases + 1))
  : > "$tmp/gh.log"
  output=$( cd "$release_dir/clone" && git checkout --quiet "$checkout" &&
    env "$@" PATH="$stubs:$PATH" STUB_LOG="$tmp/gh.log" GITHUB_REF="$ref" GITHUB_REPOSITORY=org/repo GH_TOKEN=t \
      GITHUB_OUTPUT="$tmp/gh-output" bash "$script_dir/check-release.sh" "$environment" "$version" 2>&1) || status=$?
  if { [ "$outcome" = pass ] && [ "$status" -eq 0 ]; } || { [ "$outcome" = fail ] && [ "$status" -ne 0 ]; }; then
    if [[ "$output" == *"$message"* ]]; then pass "$name"; return; fi
  fi
  fail "$name: expected $outcome ($message), got status $status: $output"
}
release_case 'release: test deploys a tag on main' test v1.0.0 v1.0.0 refs/tags/v1.0.0 pass 'on main'
release_case 'release: a run started on a branch is refused' test v1.0.0 v1.0.0 refs/heads/main fail 'start'
release_case 'release: the version must be the tag of the run' test v1.0.0 v1.0.0 refs/tags/v1.1.0 fail 'from the tag v1.0.0'
release_case 'release: a tag off main is refused' test v1.1.0 v1.1.0 refs/tags/v1.1.0 fail 'is not on main'
release_case 'release: a non-SemVer version is refused' test 1.0.0 v1.0.0 refs/tags/1.0.0 fail 'is not vX.Y.Z'
release_case 'release: an unknown tag is refused' test v9.9.9 v1.0.0 refs/tags/v9.9.9 fail 'tag v9.9.9 not found'
release_case 'release: the checkout must be the tag' test v1.0.0 side refs/tags/v1.0.0 fail 'not at tag v1.0.0'
release_case 'release: production after a successful test deploy' production v1.0.0 v1.0.0 refs/tags/v1.0.0 pass \
  'Test deployment 42 of v1.0.0: success' STUB_DEPLOYMENT=42 STUB_DEPLOY_STATE=success
release_case 'release: production never deployed to test' production v1.0.0 v1.0.0 refs/tags/v1.0.0 fail \
  'never deployed to test' STUB_DEPLOYMENT=
release_case 'release: production after a failed test deploy' production v1.0.0 v1.0.0 refs/tags/v1.0.0 fail \
  "is 'failure', not success" STUB_DEPLOYMENT=42 STUB_DEPLOY_STATE=failure
release_case 'release: production while test waits for approval' production v1.0.0 v1.0.0 refs/tags/v1.0.0 fail \
  "is 'waiting', not success" STUB_DEPLOYMENT=42 STUB_DEPLOY_STATE=waiting
release_case 'release: an unknown environment' staging v1.0.0 v1.0.0 refs/tags/v1.0.0 fail 'usage'
cases=$((cases + 1))
if grep -q "sha=$(git -C "$release_dir/clone" rev-parse v1.0.0)" "$tmp/gh-output" 2> /dev/null; then
  pass 'release: the commit goes to GITHUB_OUTPUT'
else
  fail 'release: no sha in GITHUB_OUTPUT'
fi

# changelog.sh (spec 011, research R2) on throwaway files.
cl="$tmp/CHANGELOG.md"
pkg="$tmp/package.json"
changelog_case() {
  local name=$1 outcome=$2 message=$3 output status=0
  shift 3
  cases=$((cases + 1))
  output=$(CHANGELOG="$cl" PACKAGE_JSON="$pkg" bash scripts/ci/changelog.sh "$@" 2>&1) || status=$?
  if { [ "$outcome" = pass ] && [ "$status" -eq 0 ]; } || { [ "$outcome" = fail ] && [ "$status" -ne 0 ]; }; then
    if [[ "$output" == *"$message"* ]]; then pass "$name"; return; fi
  fi
  fail "$name: expected $outcome ($message), got status $status: $output"
}
printf '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A thing.\n' > "$cl"
printf '{"version":"0.1.0"}\n' > "$pkg"
changelog_case 'changelog: check refuses a version without a section' fail "has no '## [0.1.0] - YYYY-MM-DD' section" check
changelog_case 'changelog: release moves Unreleased under the version' pass 'is now ## [0.1.0] - 2026-10-21' release v0.1.0 2026-10-21
cases=$((cases + 1))
if [ "$(cat "$cl")" = "$(printf '# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-10-21\n\n### Added\n\n- A thing.')" ]; then
  pass 'changelog: the entries now sit under the version'
else
  fail "changelog: unexpected result: $(cat "$cl")"
fi
changelog_case 'changelog: release again changes nothing' pass 'nothing to do' release 0.1.0 2026-10-22
changelog_case 'changelog: check passes with the section' pass 'has the section for 0.1.0' check
printf '{"version":"0.0.0"}\n' > "$pkg"
changelog_case 'changelog: 0.0.0 needs no section' pass 'nothing released yet' check
printf '{"version":"0.2.0"}\n' > "$pkg"
printf '# Changelog\n\n## [0.2.0] - 2026-10-21\n\n## [Unreleased]\n' > "$cl"
changelog_case 'changelog: Unreleased must come first' fail 'must come before' check
printf '# Changelog\n\n## [0.2.0] - 2026-10-21\n' > "$cl"
changelog_case 'changelog: Unreleased is required' fail "exactly one '## [Unreleased]'" check
printf '# Changelog\n\n## [Unreleased]\n' > "$cl"
changelog_case 'changelog: a bad version is refused' fail 'is not X.Y.Z' release 1.2 2026-10-21
changelog_case 'changelog: a bad date is refused' fail 'is not YYYY-MM-DD' release 1.2.0 21/10/2026
cases=$((cases + 1))
if output=$(bash scripts/ci/changelog.sh check 2>&1); then pass 'changelog: the committed CHANGELOG.md passes'; else fail "changelog: committed: $output"; fi

# smoke.sh's /api checks (spec 011 FR-009) in a scratch copy, with a stub curl serving the routes in $SMOKE_ROUTES:
# "<path> <status> <content-type> <cache-control, _ for spaces> <body: index | text> [location]".
smoke_root="$tmp/smoke"
mkdir -p "$smoke_root/scripts" "$smoke_root/dist/assets" "$smoke_root/bin"
cp -R scripts/ci "$smoke_root/scripts/ci"
printf '<script type="module" crossorigin src="/assets/index-smoke.js"></script>\n' > "$smoke_root/dist/index.html"
cat > "$smoke_root/bin/curl" <<'STUB'
#!/usr/bin/env bash
out='' headers='' url=''
while [ "$#" -gt 0 ]; do
  case $1 in
    -o) out=$2; shift ;;
    -D) headers=$2; shift ;;
    -w | --max-time) shift ;;
    http*) url=$1 ;;
  esac
  shift
done
path=/${url#*://*/}
line=$(awk -v p="$path" '$1 == p' "$SMOKE_ROUTES")
[ -n "$line" ] || line='* 404 text/plain no-cache text'
read -r _ status type cache body location <<< "$line"
{
  printf 'HTTP/2 %s\r\ncontent-type: %s\r\ncache-control: %s\r\nx-content-type-options: nosniff\r\n' "$status" "$type" "${cache//_/ }"
  if [ -n "$location" ]; then printf 'location: %s\r\n' "$location"; fi
} > "$headers"
if [ "$body" = index ]; then cat "$SMOKE_INDEX" > "$out"; else printf '%s' "$body" > "$out"; fi
printf '%s' "$status"
STUB
chmod +x "$smoke_root/bin/curl"
site_routes='/ 200 text/html no-cache index
/assets/index-smoke.js 200 text/javascript public,_max-age=600 text
/assets/__smoke-missing-local.js 404 text/html no-cache text
/languages 200 text/html no-cache index'
api_ok='/api/me 200 application/json private,_no-store {"authenticated":false}
/api/previews/x/ 404 application/json no-store {"error":{"code":"not_found"}}'

# smoke_case NAME FIREBASE_JSON ROUTES pass|fail MESSAGE
smoke_case() {
  local name=$1 firebase=$2 routes=$3 outcome=$4 message=$5 output status=0
  cases=$((cases + 1))
  printf '%s\n' "$firebase" > "$smoke_root/firebase.json"
  printf '%s\n' "$routes" > "$smoke_root/routes"
  output=$(env -u APP_URL -u CIRCLE_SHA1 PATH="$smoke_root/bin:$PATH" SMOKE_ROUTES="$smoke_root/routes" \
    SMOKE_INDEX="$smoke_root/dist/index.html" SMOKE_FALLBACK_URL=https://site.test SMOKE_ATTEMPTS=1 SMOKE_DELAY_SECONDS=0 \
    bash "$smoke_root/scripts/ci/smoke.sh" 2>&1) || status=$?
  if { [ "$outcome" = pass ] && [ "$status" -eq 0 ]; } || { [ "$outcome" = fail ] && [ "$status" -ne 0 ]; }; then
    if [[ "$output" == *"$message"* ]]; then pass "$name"; return; fi
  fi
  fail "$name: expected $outcome ($message), got status $status: $output"
}
with_rewrite='{"hosting":{"rewrites":[{"source":"/api/**","run":{"serviceId":"cl-cms-api","region":"us-central1"}},{"source":"!/assets/**","destination":"/index.html"}]}}'
without_rewrite='{"hosting":{"rewrites":[{"source":"!/assets/**","destination":"/index.html"}]}}'
smoke_case 'smoke: the site and the API through the rewrite' "$with_rewrite" "$site_routes"$'\n'"$api_ok" pass 'Smoke test passed'
smoke_case 'smoke: no rewrite, no /api checks' "$without_rewrite" "$site_routes" pass 'Smoke test passed'
smoke_case 'smoke: /api/me served by the SPA fallback' "$with_rewrite" "$site_routes"$'\n/api/me 200 text/html no-cache index\n/api/previews/x/ 404 application/json no-store {}' \
  fail 'expected JSON from the API'
smoke_case 'smoke: /api/me unreachable' "$with_rewrite" "$site_routes"$'\n/api/me 502 text/html no-cache text\n/api/previews/x/ 404 application/json no-store {}' \
  fail 'GET /api/me (Hosting → Cloud Run) answered 502'
smoke_case 'smoke: a trailing slash redirected away from the API' "$with_rewrite" "$site_routes"$'\n/api/me 200 application/json no-store {}\n/api/previews/x/ 301 text/html no-cache text /api/previews/x' \
  fail "answered 301 to '/api/previews/x'"
smoke_case 'smoke: a trailing slash served index.html' "$with_rewrite" "$site_routes"$'\n/api/me 200 application/json no-store {}\n/api/previews/x/ 200 text/html no-cache index' \
  fail 'served index.html instead of the API'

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
