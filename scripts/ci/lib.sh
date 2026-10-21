# shellcheck shell=bash
# Shared helpers for scripts/ci/*.sh (spec 006). Source it from the repo root; don't run it.
# Never add `set -x` here or in a script that sources this file: deploy.sh handles an OIDC token.

set -euo pipefail

# The one place the deploy tool's version is pinned (research R3). Run as `npx --yes firebase-tools@<version>`.
# shellcheck disable=SC2034 # used by the scripts that source this file (deploy.sh)
readonly FIREBASE_TOOLS_VERSION='15.32.1'

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

# Fails, naming every variable in the list that is unset or empty.
require_vars() {
  local name missing=()
  for name in "$@"; do
    if [ -z "${!name:-}" ]; then missing+=("$name"); fi
  done
  if [ "${#missing[@]}" -gt 0 ]; then die "missing required environment variable(s): ${missing[*]}"; fi
}

# development → cms-development, test → cms-test, prod → cms-prod: the Vite mode, whose committed settings are in
# .env.<mode>.
mode_for() {
  case "${1:-}" in
    development) echo 'cms-development' ;;
    test) echo 'cms-test' ;;
    prod) echo 'cms-prod' ;;
    *) die "unknown environment '${1:-}' (expected development, test or prod)" ;;
  esac
}

# True when the dotenv FILE assigns KEY on a line Vite reads (KEY=…, KEY = …, export KEY=…, KEY: …), whatever the value,
# empty included. Commented-out lines don't count (spec 011, runbook F5: an empty VITE_API_BASE_URL means same origin).
setting_assigned() {
  local file=$1 key=$2
  grep -qE "^[[:space:]]*(export[[:space:]]+)?${key}[[:space:]]*[=:]" "$file"
}

# The value of KEY in the dotenv FILE, parsed as Vite parses it for MODE (its loadEnv: `KEY = value`, `export`,
# quotes, trailing comments, the last assignment wins; research R2). It reads that file alone: it is copied into an
# empty directory, and VITE_* shell variables (which loadEnv would prefer) are dropped. So a `${OTHER}` expansion
# that points at another env file or the shell would not resolve here as it does in the build; check_settings
# therefore refuses expansions in the VITE_API_* keys (research R12), and the post-build bundle check compares what
# was really baked in. Prints nothing when KEY is unset.
vite_setting() {
  local file=$1 mode=$2 key=$3 dir dir_for_node value
  [ -f "$file" ] || die "$file not found"
  dir=$(mktemp -d)
  cp "$file" "$dir/.env.$mode"
  dir_for_node=$dir
  # Git Bash on Windows (local runs) hands Node a Windows path; on CircleCI this is a no-op.
  if command -v cygpath > /dev/null 2>&1; then dir_for_node=$(cygpath -m "$dir"); fi
  # shellcheck disable=SC2016 # JavaScript, not shell
  if ! value=$(SETTINGS_DIR="$dir_for_node" SETTINGS_MODE="$mode" SETTINGS_KEY="$key" node --input-type=module -e '
      for (const name of Object.keys(process.env)) if (name.startsWith("VITE_")) delete process.env[name]
      const { loadEnv } = await import("vite")
      const env = loadEnv(process.env.SETTINGS_MODE, process.env.SETTINGS_DIR, "VITE_")
      process.stdout.write(env[process.env.SETTINGS_KEY] ?? "")
    '); then
    rm -rf "$dir"
    die "could not read $key from $file with Vite's loadEnv (run npm ci first)"
  fi
  rm -rf "$dir"
  printf '%s' "$value"
}

# Fails unless the settings FILE for ENV sets VITE_API_MODE (non-empty) and assigns VITE_API_BASE_URL (so no other .env
# file can supply them) and, for prod, VITE_API_MODE is http. An empty VITE_API_BASE_URL is allowed: the app then calls
# /api on its own origin, which Firebase Hosting rewrites to Cloud Run (spec 011 research R7). FILE defaults to the
# committed .env.cms-<env>.
check_settings() {
  local env_name=$1 mode file api_mode api_url
  mode=$(mode_for "$env_name")
  file=${2:-.env.$mode}
  [ -f "$file" ] || die "$file not found"
  # The two keys must be literal: no Vite/dotenv expansion ($VAR, ${VAR}), which could resolve from other env files or
  # the shell (research R12). Fails closed: any `$` on a line that sets either key, comments included.
  if grep -E '^[[:space:]]*(export[[:space:]]+)?VITE_API_(MODE|BASE_URL)[[:space:]]*[=:]' "$file" | grep -q '[$]'; then
    die "$file uses \$ (a variable expansion) in VITE_API_MODE or VITE_API_BASE_URL; these settings must be literal"
  fi
  api_mode=$(vite_setting "$file" "$mode" VITE_API_MODE)
  api_url=$(vite_setting "$file" "$mode" VITE_API_BASE_URL)
  [ -n "$api_mode" ] || die "$file must set VITE_API_MODE"
  setting_assigned "$file" VITE_API_BASE_URL ||
    die "$file must set VITE_API_BASE_URL (an empty value means the same origin)"
  if [ "$env_name" = 'prod' ] && [ "$api_mode" != 'http' ]; then
    die "$file sets VITE_API_MODE='${api_mode}'; prod only takes http builds"
  fi
  printf 'Settings (%s, %s): VITE_API_MODE=%s VITE_API_BASE_URL=%s\n' "$env_name" "$file" "$api_mode" \
    "${api_url:-(empty: same origin)}"
}

# The entry script's file name under dist/assets, read from dist/index.html.
entry_chunk() {
  local dist=${1:-dist} entry
  [ -f "$dist/index.html" ] || die "$dist/index.html not found: build first"
  entry=$(grep -oE 'src="/assets/[^"]+\.js"' "$dist/index.html" | head -n 1 || true)
  entry=${entry#src=\"/assets/}
  entry=${entry%\"}
  [ -n "$entry" ] || die "no entry script found in $dist/index.html"
  printf '%s' "$entry"
}

# The value Vite baked in for KEY. main.tsx passes import.meta.env whole, so the entry chunk holds an object literal
# like VITE_API_MODE:`http` (research R2). Fails when the value is missing or appears with different values.
baked_setting() {
  local dist=$1 key=$2 entry values count
  entry=$(entry_chunk "$dist")
  values=$(grep -oE "${key}:[\"'\`][^\"'\`]*[\"'\`]" "$dist/assets/$entry" | sort -u || true)
  count=$(printf '%s' "$values" | grep -c . || true)
  if [ "$count" -ne 1 ]; then
    die "could not read one ${key} value from $dist/assets/$entry (found ${count}); if the bundle's shape changed, update baked_setting in scripts/ci/lib.sh"
  fi
  values=${values#"${key}:"}
  printf '%s' "${values:1:${#values}-2}"
}

# Fails unless dist/ was built with the committed settings of ENV (and, for prod, in http mode).
check_bundle() {
  local env_name=$1 dist=${2:-dist} mode settings want_mode want_url got_mode got_url
  mode=$(mode_for "$env_name")
  settings=".env.$mode"
  want_mode=$(vite_setting "$settings" "$mode" VITE_API_MODE)
  want_url=$(vite_setting "$settings" "$mode" VITE_API_BASE_URL)
  got_mode=$(baked_setting "$dist" VITE_API_MODE)
  got_url=$(baked_setting "$dist" VITE_API_BASE_URL)
  if [ "$env_name" = 'prod' ] && [ "$got_mode" != 'http' ]; then
    die "the bundle in $dist is in '${got_mode}' mode; prod only takes http builds"
  fi
  if [ "$got_mode" != "$want_mode" ] || [ "$got_url" != "$want_url" ]; then
    die "the bundle in $dist has VITE_API_MODE='${got_mode}' VITE_API_BASE_URL='${got_url}', but $settings says '${want_mode}' and '${want_url}'"
  fi
  printf 'Bundle check (%s): VITE_API_MODE=%s VITE_API_BASE_URL=%s, entry %s\n' \
    "$env_name" "$got_mode" "$got_url" "$(entry_chunk "$dist")"
}

# Fails unless the checked-out commit is on main: an ancestor of (or equal to) origin/main, fetched fresh (research R9).
# prod only deploys commits that went through main (and so through deploy-test). Unshallows a shallow checkout first.
require_on_main() {
  local head
  head=$(git rev-parse HEAD)
  if [ "$(git rev-parse --is-shallow-repository)" = 'true' ]; then
    git fetch --quiet --unshallow origin || die 'could not unshallow the checkout'
  fi
  git fetch --quiet --no-tags origin '+refs/heads/main:refs/remotes/origin/main' || die 'could not fetch main from origin'
  if ! git merge-base --is-ancestor "$head" refs/remotes/origin/main; then
    die "commit ${head}${CIRCLE_TAG:+ (tag ${CIRCLE_TAG})} is not on main; prod only deploys commits on main: merge first, then tag a commit on main"
  fi
  printf 'Commit %s is on origin/main\n' "$head"
}

# Where deploy.sh's Google credentials come from (spec 011, research R5). Prints "circleci" when CIRCLE_OIDC_TOKEN is
# set (deploy.sh writes the external-account file itself), else "file" when GOOGLE_APPLICATION_CREDENTIALS names a
# readable file (GitHub Actions: google-github-actions/auth wrote it). Fails otherwise. Never prints a credential.
credentials_source() {
  if [ -n "${CIRCLE_OIDC_TOKEN:-}" ]; then
    echo 'circleci'
  elif [ -n "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]; then
    [ -r "$GOOGLE_APPLICATION_CREDENTIALS" ] ||
      die "GOOGLE_APPLICATION_CREDENTIALS names $GOOGLE_APPLICATION_CREDENTIALS, which can't be read"
    echo 'file'
  else
    die 'no Google credentials: on CircleCI the job must use a context (CIRCLE_OIDC_TOKEN); on GitHub Actions run google-github-actions/auth first (GOOGLE_APPLICATION_CREDENTIALS)'
  fi
}

# A path Node can open: Git Bash on Windows (local runs) needs a Windows path; on CircleCI this is a no-op.
node_path() {
  if command -v cygpath > /dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi
}

# Writes SOURCE to DEST with every token removed (research R10, R12): the literal $CIRCLE_OIDC_TOKEN, Bearer values,
# the value of any JSON or form field whose name contains token, secret or password (case-insensitive), anything shaped
# like a JWT and Google access tokens. Fails (non-zero) if it can't.
scrub_debug_log() {
  # shellcheck disable=SC2016 # JavaScript, not shell
  SCRUB_SOURCE=$(node_path "$1") SCRUB_DEST=$(node_path "$2") OIDC_TOKEN="${CIRCLE_OIDC_TOKEN:-}" node -e '
    const fs = require("fs")
    let log = fs.readFileSync(process.env.SCRUB_SOURCE, "utf8")
    const token = process.env.OIDC_TOKEN
    if (token) log = log.split(token).join("[REDACTED-OIDC-TOKEN]")
    log = log
      .replace(/(Bearer\s+)[^\s"'"'"',}\]]+/gi, "$1[REDACTED]")
      // Any field whose name contains token, secret or password, any case: accessToken, id_token, token, client_secret…
      .replace(/("?[A-Za-z0-9_.-]*(?:token|secret|password)[A-Za-z0-9_.-]*"?\s*[:=]\s*"?)[^"&\s,}]+/gi, "$1[REDACTED]")
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[REDACTED-JWT]")
      .replace(/ya29\.[A-Za-z0-9._-]+/g, "[REDACTED-ACCESS-TOKEN]")
    fs.writeFileSync(process.env.SCRUB_DEST, log)
  '
}

# deploy.sh's exit cleanup, in the current directory (research R12). Never depends on errexit. First, unconditionally:
# remove WORKDIR (the token and credential files) and take firebase-debug.log out of the working directory (into a
# private temporary file when STATUS is a failure, else deleted). Then, on failure only, try to keep a scrubbed copy in
# ci-artifacts/; if that fails, keep nothing. The private copy is always deleted.
deploy_cleanup() {
  set +e
  local status=$1 workdir=${2:-} raw=''
  if [ -n "$workdir" ]; then rm -rf "$workdir"; fi
  if [ -e firebase-debug.log ]; then
    if [ "$status" -ne 0 ]; then
      raw=$(umask 077 && mktemp) && mv -f firebase-debug.log "$raw"
    fi
    rm -rf firebase-debug.log
  fi
  if [ -n "$raw" ] && [ -f "$raw" ]; then
    if mkdir -p ci-artifacts && scrub_debug_log "$raw" ci-artifacts/firebase-debug.log; then
      echo 'Kept a token-scrubbed copy of firebase-debug.log as a job artifact (ci-artifacts/).'
    else
      rm -rf ci-artifacts/firebase-debug.log
      echo 'Could not scrub firebase-debug.log; not keeping it.' >&2
    fi
  fi
  if [ -n "$raw" ]; then rm -f "$raw"; fi
  return 0
}

