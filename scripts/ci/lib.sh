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

# test → cms-test, prod → cms-prod: the Vite mode, whose committed settings are in .env.<mode>.
mode_for() {
  case "${1:-}" in
    test) echo 'cms-test' ;;
    prod) echo 'cms-prod' ;;
    *) die "unknown environment '${1:-}' (expected test or prod)" ;;
  esac
}

# The value of KEY in a dotenv file (last assignment wins, as in Vite), without surrounding quotes or a CR.
setting_from_file() {
  local file=$1 key=$2 line value
  line=$(grep -E "^${key}=" "$file" | tail -n 1 || true)
  value=${line#*=}
  value=${value%$'\r'}
  value=${value#[\"\']}
  value=${value%[\"\']}
  printf '%s' "$value"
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
  want_mode=$(setting_from_file "$settings" VITE_API_MODE)
  want_url=$(setting_from_file "$settings" VITE_API_BASE_URL)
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
