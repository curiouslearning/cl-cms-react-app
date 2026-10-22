#!/usr/bin/env bash
# Builds the web image (spec 012's Dockerfile) once, on main, pushes $AR_REPO/web:$GITHUB_SHA and writes the pushed
# image's reference by digest ($AR_REPO/web@sha256:...) to <workspace-dir>/image-ref for request-test-deploy.sh
# (specs/014-env-pipeline). Modelled on cl-cms-express-api scripts/ci/publish-image.sh:13-40. Log in first
# (google-github-actions/auth + setup-gcloud). When the commit's image is already in the registry (a re-run), it is
# reused, not rebuilt, as cl-cms-express-api scripts/ci/publish-image-once.sh does: one digest per commit.
#
#   bash scripts/ci/publish-image.sh <workspace-dir>
#
# The bundle is built in the cms-test mode (.env.cms-test: http, same origin), which the VM stack serves behind its
# own Caddy. One image for every environment needs prod to be same-origin too (cl-cms-infra-tofu docs/ENV-PIPELINE.md,
# open decision 6).

set -euo pipefail
if [ $# -ne 1 ]; then
  echo 'usage: publish-image.sh <workspace-dir>' >&2
  exit 1
fi
# Absolute, before the cd below: the workspace is named relative to where the job runs.
workspace=$(mkdir -p "$1" && cd "$1" && pwd)
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

require_vars AR_REPO GITHUB_SHA
registry=${AR_REPO%%/*}
image="$AR_REPO/web:$GITHUB_SHA"

# Already published for this commit (an earlier attempt pushed it): reuse that digest. Only "not found" means build.
if existing=$(gcloud artifacts docker images describe "$image" --format='value(image_summary.digest)' 2> "$workspace/.lookup-error"); then
  rm -f "$workspace/.lookup-error"
  [[ $existing =~ ^sha256:[0-9a-f]{64}$ ]] || die "could not read the digest of $image (got '$existing')"
  printf '%s\n' "$AR_REPO/web@$existing" > "$workspace/image-ref"
  echo "Reusing $AR_REPO/web@$existing: $image is already published, so nothing is rebuilt"
  exit 0
fi
grep -qiE 'not[ _]?found' "$workspace/.lookup-error" || die "could not look up $image: $(head -c 500 "$workspace/.lookup-error")"
rm -f "$workspace/.lookup-error"

# Registry login with a short-lived access token, in a private Docker config for this script only, removed on exit.
umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
DOCKER_CONFIG="$tmp/docker"
export DOCKER_CONFIG
mkdir -p "$DOCKER_CONFIG"
gcloud auth print-access-token | docker login --username oauth2accesstoken --password-stdin "https://$registry"

# linux/amd64 is what the VM runs. Without provenance attestations the push is a single image manifest, so the digest
# recorded below is the image itself.
docker build --platform linux/amd64 --provenance=false --build-arg BUILD_MODE=cms-test \
  --label "org.opencontainers.image.revision=$GITHUB_SHA" \
  --label "org.opencontainers.image.source=${GITHUB_SERVER_URL:-}/${GITHUB_REPOSITORY:-}" \
  --tag "$image" .
docker push "$image"

# The registry, not the local daemon, is the source of truth for the digest.
digest=$(gcloud artifacts docker images describe "$image" --format='value(image_summary.digest)')
case "$digest" in
  sha256:*) ;;
  *) die "could not read the digest of $image (got '$digest')" ;;
esac
[ "${#digest}" -eq 71 ] || die "unexpected digest for $image: $digest"

printf '%s\n' "$AR_REPO/web@$digest" > "$workspace/image-ref"
echo "Published $AR_REPO/web@$digest"
