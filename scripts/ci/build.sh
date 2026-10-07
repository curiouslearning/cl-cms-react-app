#!/usr/bin/env bash
# Builds dist/ for one environment from its committed settings, and checks what was baked in (spec 006, research R1/R2).
#
#   bash scripts/ci/build.sh test    # .env.cms-test → vite build --mode cms-test
#   bash scripts/ci/build.sh prod    # .env.cms-prod → vite build --mode cms-prod (http mode only)
#
# The committed .env.cms-<env> file is the only source of VITE_* values: shell variables are cleared first, and a
# .env.cms-<env>.local override stops the build. A prod build whose settings or bundle say anything but http fails.

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

env_name=${1:-}
mode=$(mode_for "$env_name")
settings=".env.$mode"

[ -f "$settings" ] || die "$settings not found"
[ ! -e "$settings.local" ] || die "$settings.local would override the committed settings; remove it to build for $env_name"
# Read as Vite reads it; fails on a missing key or, for prod, a mode other than http.
check_settings "$env_name" "$settings"

# Shell variables beat every .env file in Vite; drop them so the committed file decides.
while IFS= read -r name; do
  unset "$name"
done < <(compgen -e | grep '^VITE_' || true)

npm run build -- --mode "$mode"
check_bundle "$env_name" dist
