#!/usr/bin/env bash
# Deploys dist/ to Firebase Hosting with keyless Google Cloud auth (spec 006, research R3/R4).
#
#   bash scripts/ci/deploy.sh test|prod      # after: bash scripts/ci/build.sh test|prod
#
# CircleCI context variables: GOOGLE_PROJECT_ID, GOOGLE_PROJECT_NUMBER, OIDC_WIP_ID, OIDC_WIP_PROVIDER_ID,
# OIDC_SERVICE_ACCOUNT_EMAIL, FIREBASE_SITE. From CircleCI itself: CIRCLE_OIDC_TOKEN (present in jobs that use a
# context), CIRCLE_SHA1, and CIRCLE_TAG / CIRCLE_BUILD_NUM when set.
#
# Auth: the job's OIDC token goes into a temporary file; an external-account credential file (what
# `gcloud iam workload-identity-pools create-cred-config --credential-source-file` writes) points Google's auth library
# at it, so firebase-tools exchanges it through Workload Identity Federation and impersonates the deployer service
# account. No key, no Firebase token. Both files live in a private temporary directory removed on exit.
# Never add `set -x` to this script: it would print the token.

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

env_name=${1:-}
mode_for "$env_name" >/dev/null

require_vars GOOGLE_PROJECT_ID GOOGLE_PROJECT_NUMBER OIDC_WIP_ID OIDC_WIP_PROVIDER_ID OIDC_SERVICE_ACCOUNT_EMAIL \
  FIREBASE_SITE CIRCLE_SHA1
[ -n "${CIRCLE_OIDC_TOKEN:-}" ] || die 'CIRCLE_OIDC_TOKEN is not set: the job must use a context (cl-cms-test or cl-cms-prod)'

# prod: only a commit that is on main (research R9).
if [ "$env_name" = 'prod' ]; then require_on_main; fi

# What is about to go live must be the build for this environment (for prod: never a mock build).
check_bundle "$env_name" dist

firebase() {
  npx --yes "firebase-tools@${FIREBASE_TOOLS_VERSION}" "$@"
}

# On exit: remove the temporary credentials and firebase-tools' debug log, and on failure keep a token-scrubbed copy
# of that log as a job artifact (lib.sh deploy_cleanup; research R10, R12). Never depends on errexit.
workdir=''
on_exit() {
  local status=$?
  set +e
  deploy_cleanup "$status" "$workdir"
  exit "$status"
}
trap on_exit EXIT

# Map hosting target "app" (firebase.json) to this environment's site. Writes .firebaserc only; needs no credentials.
firebase target:apply hosting app "$FIREBASE_SITE" --project "$GOOGLE_PROJECT_ID" --non-interactive

workdir=$(mktemp -d)
chmod 700 "$workdir"
umask 077

token_file="$workdir/oidc-token"
credentials_file="$workdir/credentials.json"
printf '%s' "$CIRCLE_OIDC_TOKEN" > "$token_file"
# Git Bash on Windows (a local dry run) hands Node a Windows path; on CircleCI this is a no-op.
if command -v cygpath > /dev/null 2>&1; then token_file=$(cygpath -m "$token_file"); fi

# shellcheck disable=SC2016 # the ${…} below are JavaScript template literals, not shell expansions
TOKEN_FILE="$token_file" node -e '
  const e = process.env
  const provider = `projects/${e.GOOGLE_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${e.OIDC_WIP_ID}/providers/${e.OIDC_WIP_PROVIDER_ID}`
  process.stdout.write(JSON.stringify({
    type: "external_account",
    audience: `//iam.googleapis.com/${provider}`,
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url:
      `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${e.OIDC_SERVICE_ACCOUNT_EMAIL}:generateAccessToken`,
    credential_source: { file: e.TOKEN_FILE },
  }, null, 2))
' > "$credentials_file"
export GOOGLE_APPLICATION_CREDENTIALS="$credentials_file"

message="cl-cms-app ${CIRCLE_SHA1}"
if [ -n "${CIRCLE_TAG:-}" ]; then message+=" (${CIRCLE_TAG})"; fi
message+=", ${env_name} settings, CircleCI build ${CIRCLE_BUILD_NUM:-local}"

printf 'Deploying %s to site %s in project %s: %s\n' "$(entry_chunk dist)" "$FIREBASE_SITE" "$GOOGLE_PROJECT_ID" "$message"
firebase deploy --only hosting:app --project "$GOOGLE_PROJECT_ID" --non-interactive --message "$message"
