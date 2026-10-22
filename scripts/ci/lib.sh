# shellcheck shell=bash
# Shared helpers for scripts/ci/*.sh (spec 006). Source it from the repo root; don't run it.
# Never add `set -x` here or in a script that sources this file: CI scripts handle tokens.

set -euo pipefail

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
  # Git Bash on Windows (local runs) hands Node a Windows path; on Linux (CI) this is a no-op.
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
# /api on its own origin, which the edge proxy sends to the API (spec 011 research R7; spec 012). FILE defaults to the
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

