#!/usr/bin/env bash
# Keeps the curated CHANGELOG.md (Keep a Changelog; constitution, Delivery Artifacts) in step with release-please's
# version bump (spec 011, research R2, decision D1).
#
#   bash scripts/ci/changelog.sh release <X.Y.Z|vX.Y.Z> [YYYY-MM-DD]   # on the release PR's branch
#   bash scripts/ci/changelog.sh check                                 # every PR (ci-scripts)
#
# release: what is under `## [Unreleased]` becomes `## [X.Y.Z] - <date>` (default: today, UTC), and an empty
# `## [Unreleased]` stays above it. Idempotent: when the version already has a section, nothing changes, so it can run
# each time release-please regenerates its branch.
# check: package.json's version has a `## [X.Y.Z] - YYYY-MM-DD` section below `## [Unreleased]` (0.0.0, before the
# first release, needs none). A release PR whose CHANGELOG wasn't updated therefore can't pass.
# CHANGELOG and PACKAGE_JSON override the files (tests).

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

usage='usage: changelog.sh release <X.Y.Z> [YYYY-MM-DD] | check'
changelog=${CHANGELOG:-CHANGELOG.md}
[ -f "$changelog" ] || die "$changelog not found"
readonly unreleased_re='^## \[Unreleased\][[:space:]]*$'

unreleased_count=$(grep -cE "$unreleased_re" "$changelog" || true)
[ "$unreleased_count" -eq 1 ] || die "$changelog must have exactly one '## [Unreleased]' heading (found $unreleased_count)"

case ${1:-} in
  release)
    [ "$#" -ge 2 ] && [ "$#" -le 3 ] || die "$usage"
    version=${2#v}
    day=${3:-$(date -u +%F)}
    [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "version '$2' is not X.Y.Z"
    [[ $day =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || die "date '$day' is not YYYY-MM-DD"
    if grep -qE "^## \[${version//./\\.}\]" "$changelog"; then
      printf '%s already has a section for %s; nothing to do\n' "$changelog" "$version"
      exit 0
    fi
    tmp=$(mktemp)
    trap 'rm -f "$tmp"' EXIT
    # The pattern is written into the awk program: `awk -v` would turn its \[ into [ (a bracket expression).
    awk -v heading="## [${version}] - ${day}" '
      /^## \[Unreleased\][[:space:]]*$/ && !done { print; print ""; print heading; done = 1; next }
      { print }
    ' "$changelog" > "$tmp"
    cat "$tmp" > "$changelog"
    printf '%s: [Unreleased] is now ## [%s] - %s\n' "$changelog" "$version" "$day"
    ;;
  check)
    [ "$#" -eq 1 ] || die "$usage"
    package_json=${PACKAGE_JSON:-package.json}
    # shellcheck disable=SC2016 # JavaScript, not shell
    version=$(PACKAGE_JSON_PATH=$(node_path "$package_json") node -e '
      process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.env.PACKAGE_JSON_PATH, "utf8")).version ?? ""))
    ') || die "could not read the version from $package_json"
    [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "$package_json version '$version' is not X.Y.Z"
    if [ "$version" = '0.0.0' ]; then
      echo "$package_json is 0.0.0 (nothing released yet): $changelog needs no version section"
      exit 0
    fi
    section=$(grep -nE "^## \[${version//./\\.}\] - [0-9]{4}-[0-9]{2}-[0-9]{2}[[:space:]]*$" "$changelog" | head -n 1 | cut -d: -f1 || true)
    [ -n "$section" ] ||
      die "$changelog has no '## [$version] - YYYY-MM-DD' section for package.json's version $version (run: bash scripts/ci/changelog.sh release $version)"
    unreleased=$(grep -nE "$unreleased_re" "$changelog" | cut -d: -f1)
    [ "$unreleased" -lt "$section" ] || die "$changelog: '## [Unreleased]' must come before '## [$version]'"
    printf '%s has the section for %s\n' "$changelog" "$version"
    ;;
  *) die "$usage" ;;
esac
