#!/usr/bin/env bash
# Records the live Firebase Hosting release around a deploy, and restores the previous one after a failed smoke test
# (spec 011, research R8).
#
#   bash scripts/ci/hosting-release.sh before <workspace>    # before deploy.sh: live version → <workspace>/previous-version
#   bash scripts/ci/hosting-release.sh after <workspace>     # after deploy.sh: live version → <workspace>/deployed-version
#   bash scripts/ci/hosting-release.sh rollback <workspace>  # after a failure: make previous-version live again
#
# rollback restores previous-version only while the live version is still the one `after` recorded (or, if `after` never
# ran, anything but previous-version: deploys are serialized per environment), then checks it is live. It exits 0 when
# previous-version is live at the end, non-zero when it could not get there (no earlier release, another deploy is
# live, or the API refused). The job stays failed either way: rollback only runs because something failed.
#
# Needs FIREBASE_SITE and gcloud logged in as the deployer (google-github-actions/auth + setup-gcloud); the deployer
# needs roles/firebasehosting.admin. The access token goes into a header file in a private temporary directory, never
# on a command line or in the log. HOSTING_API overrides the API base (tests). Never add `set -x`.

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

usage='usage: hosting-release.sh <before|after|rollback> <workspace>'
[ "$#" -eq 2 ] || die "$usage"
verb=$1
workspace=$2
case $verb in before | after | rollback) ;; *) die "$usage" ;; esac
require_vars FIREBASE_SITE
api=${HOSTING_API:-https://firebasehosting.googleapis.com/v1beta1}
site_api="$api/sites/$FIREBASE_SITE/channels/live"

umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

access_token=$(gcloud auth print-access-token) || die 'could not get an access token (did google-github-actions/auth run?)'
printf 'Authorization: Bearer %s\n' "$access_token" > "$tmp/auth-header"
unset access_token

# The version the live channel serves (sites/<site>/versions/<id>), or nothing when the site has never been released.
live_version() {
  curl -fsS --max-time 30 -H "@$tmp/auth-header" -o "$tmp/live.json" "$site_api" ||
    die "could not read the live release of site $FIREBASE_SITE"
  # shellcheck disable=SC2016 # JavaScript, not shell
  LIVE_JSON=$(node_path "$tmp/live.json") node -e '
    const channel = JSON.parse(require("fs").readFileSync(process.env.LIVE_JSON, "utf8"))
    process.stdout.write(channel?.release?.version?.name ?? "")
  ' || die "could not parse the live release of site $FIREBASE_SITE"
}

# Fails unless VERSION is empty or a version name of this site.
check_name() {
  local value=$1 what=$2
  [ -z "$value" ] || [[ $value =~ ^sites/${FIREBASE_SITE}/versions/[A-Za-z0-9_-]+$ ]] ||
    die "unexpected $what for site $FIREBASE_SITE: '$value'"
}

case $verb in
  before | after)
    mkdir -p "$workspace"
    version=$(live_version)
    check_name "$version" 'live version'
    file='previous-version'
    if [ "$verb" = 'after' ]; then file='deployed-version'; fi
    printf '%s\n' "$version" > "$workspace/$file"
    printf 'Live on %s (%s): %s\n' "$FIREBASE_SITE" "$verb" "${version:-nothing yet}"
    ;;
  rollback)
    [ -f "$workspace/previous-version" ] || die "$workspace/previous-version not found: run 'hosting-release.sh before' before deploying"
    previous=$(< "$workspace/previous-version")
    check_name "$previous" 'previous version'
    [ -n "$previous" ] || die "nothing to roll back to: site $FIREBASE_SITE had no live release before this deploy"
    deployed=''
    if [ -f "$workspace/deployed-version" ]; then deployed=$(< "$workspace/deployed-version"); fi
    live=$(live_version)
    if [ "$live" = "$previous" ]; then
      printf 'Site %s already serves the previous release %s; nothing to roll back.\n' "$FIREBASE_SITE" "$previous"
      exit 0
    fi
    if [ -n "$deployed" ] && [ "$live" != "$deployed" ]; then
      die "site $FIREBASE_SITE serves $live, which is neither this deploy ($deployed) nor the previous release ($previous): another deploy is live, so it is left alone"
    fi
    printf 'Rolling back site %s from %s to %s\n' "$FIREBASE_SITE" "${live:-nothing}" "$previous"
    curl -fsS --max-time 60 -X POST -H "@$tmp/auth-header" -H 'Content-Type: application/json' \
      --data "{\"message\":\"Rollback after a failed smoke test (${CIRCLE_SHA1:-unknown commit})\"}" \
      -o "$tmp/release.json" "$site_api/releases?versionName=$previous" ||
      die "the Hosting API refused to release $previous on site $FIREBASE_SITE"
    restored=$(live_version)
    [ "$restored" = "$previous" ] || die "after the rollback site $FIREBASE_SITE serves '${restored}', not $previous"
    printf 'Rolled back: site %s serves %s again\n' "$FIREBASE_SITE" "$previous"
    ;;
esac
