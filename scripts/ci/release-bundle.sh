#!/usr/bin/env bash
# Builds a release's SPA bundle(s) once, and unpacks the one an environment gets (spec 011, research R7).
#
#   bash scripts/ci/release-bundle.sh build <vX.Y.Z> <out-dir>   # in the release run, at the tag
#   bash scripts/ci/release-bundle.sh unpack <asset-dir> <test|prod>  # in a deploy job: verified bundle → dist/
#
# build reads .env.cms-test and .env.cms-prod as Vite does (check_settings). Same VITE_API_MODE and VITE_API_BASE_URL
# (the same-origin layout) → one bundle, built with the prod settings (http only), for both environments:
# cl-cms-app-<version>.tar.gz. Different → one bundle per environment, both built now:
# cl-cms-app-<version>-test.tar.gz and -prod.tar.gz. Either way <out-dir> also gets BUNDLES (one line per environment:
# env, file, the settings it was built with; tab-separated) and SHA256SUMS (every bundle and BUNDLES). The tarballs are
# reproducible: sorted names, mtime = the commit's time (SOURCE_DATE_EPOCH overrides), numeric owner 0, gzip -n.
#
# unpack checks SHA256SUMS, takes the file BUNDLES names for the environment, replaces dist/ with it, and says whether
# prod's file is the one test got. deploy.sh then checks the bundle against the environment's committed settings.

set -euo pipefail
cd "$(dirname "$0")/../.."
# shellcheck source=scripts/ci/lib.sh
source scripts/ci/lib.sh

usage='usage: release-bundle.sh build <vX.Y.Z> <out-dir> | unpack <asset-dir> <test|prod>'
[ "$#" -eq 3 ] || die "$usage"
readonly bundle_re='^cl-cms-app-v[0-9]+\.[0-9]+\.[0-9]+(-test|-prod)?\.tar\.gz$'

# The two settings that make a bundle environment-specific, as Vite reads them from the committed file of ENV.
settings_of() {
  local env_name=$1 mode
  mode=$(mode_for "$env_name")
  printf 'VITE_API_MODE=%s\tVITE_API_BASE_URL=%s' \
    "$(vite_setting ".env.$mode" "$mode" VITE_API_MODE)" "$(vite_setting ".env.$mode" "$mode" VITE_API_BASE_URL)"
}

# Builds dist/ for ENV and packs it reproducibly into OUT/FILE.
build_and_pack() {
  local env_name=$1 out=$2 file=$3
  bash scripts/ci/build.sh "$env_name"
  tar --sort=name --mtime="@${SOURCE_DATE_EPOCH}" --owner=0 --group=0 --numeric-owner -C dist -cf - . |
    gzip -n -9 > "$out/$file"
  printf 'Packed %s (%s settings)\n' "$file" "$env_name"
}

case $1 in
  build)
    version=$2
    out=$3
    [[ $version =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "version '$version' is not vX.Y.Z"
    mkdir -p "$out"
    [ -z "$(ls -A "$out")" ] || die "$out is not empty"
    out=$(cd "$out" && pwd)
    SOURCE_DATE_EPOCH=${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct)}
    check_settings test > /dev/null
    check_settings prod > /dev/null
    test_settings=$(settings_of test)
    prod_settings=$(settings_of prod)
    if [ "$test_settings" = "$prod_settings" ]; then
      file="cl-cms-app-${version}.tar.gz"
      echo "test and prod have the same settings ($prod_settings): one bundle for both"
      build_and_pack prod "$out" "$file"
      printf 'test\t%s\t%s\nprod\t%s\t%s\n' "$file" "$prod_settings" "$file" "$prod_settings" > "$out/BUNDLES"
    else
      echo "test ($test_settings) and prod ($prod_settings) differ: one bundle each, both built now"
      build_and_pack test "$out" "cl-cms-app-${version}-test.tar.gz"
      build_and_pack prod "$out" "cl-cms-app-${version}-prod.tar.gz"
      printf 'test\t%s\t%s\nprod\t%s\t%s\n' "cl-cms-app-${version}-test.tar.gz" "$test_settings" \
        "cl-cms-app-${version}-prod.tar.gz" "$prod_settings" > "$out/BUNDLES"
    fi
    # Always the text form "<hash>  <file>" (Git Bash's sha256sum writes "<hash> *<file>").
    (cd "$out" && sha256sum -- *.tar.gz BUNDLES | sed -E 's/^([0-9a-f]{64}) [ *]/\1  /' > SHA256SUMS)
    cat "$out/SHA256SUMS"
    ;;
  unpack)
    assets=$2
    env_name=$3
    case $env_name in test | prod) ;; *) die "$usage" ;; esac
    for name in BUNDLES SHA256SUMS; do [ -f "$assets/$name" ] || die "$assets/$name not found: download the release assets first"; done
    grep -qE '^[0-9a-f]{64}  BUNDLES$' "$assets/SHA256SUMS" || die "$assets/SHA256SUMS does not cover BUNDLES"
    file=$(awk -F '\t' -v env="$env_name" '$1 == env { print $2 }' "$assets/BUNDLES")
    [[ $file =~ $bundle_re ]] || die "BUNDLES names no valid bundle for $env_name (got '$file')"
    grep -qE "^[0-9a-f]{64}  ${file//./\\.}\$" "$assets/SHA256SUMS" || die "$assets/SHA256SUMS does not cover $file"
    (cd "$assets" && sha256sum --check --strict --quiet SHA256SUMS) ||
      die "a release asset does not match SHA256SUMS: refusing to deploy"
    test_file=$(awk -F '\t' '$1 == "test" { print $2 }' "$assets/BUNDLES")
    rm -rf dist
    mkdir dist
    tar -xzf "$assets/$file" -C dist
    printf 'Unpacked %s for %s (sha256 %s)\n' "$file" "$env_name" "$(awk -v f="$file" '$2 == f { print $1 }' "$assets/SHA256SUMS")"
    if [ "$env_name" = 'prod' ]; then
      if [ "$file" = "$test_file" ]; then
        echo 'This is the same file test deployed and smoke-tested.'
      else
        echo "NOTE: prod's bundle is not the one test ran ($test_file): the two environments' settings differ (decision D2)."
      fi
    fi
    ;;
  *) die "$usage" ;;
esac
