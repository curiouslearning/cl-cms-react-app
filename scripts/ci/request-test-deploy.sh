#!/usr/bin/env bash
# After publish-image on main: asks cl-cms-infra-tofu to deploy this image to test (specs/014-env-pipeline). Clones
# that repository's main and runs ITS scripts/ci/propose-pin.sh, which opens (or updates) the pull request
# "chore(stack): pin web <sha> for test"; it auto-merges once the infra checks pass, and that merge is what deploys test
# (cl-cms-infra-tofu docs/ENV-PIPELINE.md). The twin of cl-cms-express-api scripts/ci/request-test-deploy.sh.
#
#   bash scripts/ci/request-test-deploy.sh <workspace-dir>
#
# Repository variable INFRA_REPO (owner/name) and Environment secret INFRA_REPO_TOKEN of `test` (git reads it through an askpass
# helper: never on a command line, never printed); GITHUB_SHA from GitHub Actions. Never add `set -x` to this script.

set -euo pipefail
if [ $# -ne 1 ]; then
  echo 'usage: request-test-deploy.sh <workspace-dir>' >&2
  exit 1
fi
image_ref_file="$1/image-ref"
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

require_vars INFRA_REPO INFRA_REPO_TOKEN GITHUB_SHA
[[ $INFRA_REPO =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || die "INFRA_REPO must be owner/name (got '$INFRA_REPO')"
[ -f "$image_ref_file" ] || die "$image_ref_file not found: publish-image must run first"
image_ref=$(< "$image_ref_file")

umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# shellcheck disable=SC2016 # expanded by the helper, from its environment, not here
printf '#!/bin/sh\nprintf "%%s" "$INFRA_REPO_TOKEN"\n' > "$tmp/askpass"
chmod 700 "$tmp/askpass"
GIT_ASKPASS="$tmp/askpass" GIT_TERMINAL_PROMPT=0 git clone -q --depth 1 --branch "${INFRA_BASE:-main}" \
  "https://x-access-token@github.com/$INFRA_REPO.git" "$tmp/infra"
cd "$tmp/infra"
SOURCE_REPO=${GITHUB_REPOSITORY:-cl-cms-react-app} bash scripts/ci/propose-pin.sh web "$image_ref" "$GITHUB_SHA"
