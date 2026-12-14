#!/usr/bin/env bash
# Decides which products need new screenshots and prints a JSON list for the
# refresh job matrix in .github/workflows/docs-screenshots.yml.
#
# A product needs a refresh when a newer minor version is released than the one
# in screenshots/manifest.yaml. Patch releases do not trigger a refresh.
#   dashboard         latest docs version in branches-config.json (production)
#   developer-portal  latest stable tykio/portal tag on Docker Hub
#   ai-studio         latest stable tykio/tyk-ai-studio-ent tag on Docker Hub
#
# Environment:
#   LATEST_DOCS      latest docs version, for example 5.16 (required)
#   MANUAL=true      take screenshots of COMPONENT even if the version did not change
#   COMPONENT        all (default), dashboard, developer-portal or ai-studio
#   TYK_VERSION, PORTAL_VERSION, AI_STUDIO_VERSION   image tags that override the lookup
set -euo pipefail
cd "$(dirname "$0")/.."

COMPONENT="${COMPONENT:-all}"
MANUAL="${MANUAL:-false}"

manifest_key() { sed -n "s/^$1: *\(v[0-9.]*\).*/\1/p" manifest.yaml; }
minor() { echo "${1#v}" | cut -d. -f1,2; }

# Latest stable tag of an image, optionally limited to one minor version.
latest_tag() {
  local url="https://hub.docker.com/v2/repositories/tykio/$1/tags?page_size=100" pattern='^v[0-9]+\.[0-9]+\.[0-9]+$'
  if [ -n "${2:-}" ]; then
    url="$url&name=v$2."
    pattern="^v${2//./\\.}\\.[0-9]+$"
  fi
  { curl -sf "$url" | jq -r '.results[].name' | grep -E "$pattern" || true; } | sort -V | tail -1
}

wanted() { [ "$COMPONENT" = all ] || [ "$COMPONENT" = "$1" ]; }

# Prints "true" when the product must be refreshed.
due() {
  local current=$1 latest=$2
  if [ "$MANUAL" = true ]; then echo true; return; fi
  [ "$(printf '%s\n%s\n' "$(minor "$current")" "$latest" | sort -V | tail -1)" != "$(minor "$current")" ] && echo true || echo false
}

STACK_DASHBOARD=$(manifest_key version)
items=()

if wanted dashboard; then
  if [ "$(due "$STACK_DASHBOARD" "$LATEST_DOCS")" = true ]; then
    dash="${TYK_VERSION:-$(latest_tag tyk-dashboard "$LATEST_DOCS")}"
    gw=$(latest_tag tyk-gateway-ee "$(minor "$dash")")
    [ -n "$dash" ] && [ -n "$gw" ] || { echo "::error::No Dashboard or Gateway image for $LATEST_DOCS on Docker Hub." >&2; exit 1; }
    items+=("{\"component\":\"dashboard\",\"version\":\"$dash\",\"dashboard\":\"$dash\",\"gateway\":\"$gw\"}")
  fi
  echo "dashboard: manifest $STACK_DASHBOARD, latest docs $LATEST_DOCS" >&2
fi

if wanted developer-portal; then
  current=$(manifest_key portal_version)
  latest="${PORTAL_VERSION:-$(latest_tag portal)}"
  [ -n "$latest" ] || { echo "::error::No tykio/portal tag found on Docker Hub." >&2; exit 1; }
  if [ "$(due "$current" "$(minor "$latest")")" = true ]; then
    # The Portal stack runs the Dashboard version that the Dashboard images use.
    items+=("{\"component\":\"developer-portal\",\"version\":\"$latest\",\"dashboard\":\"$STACK_DASHBOARD\",\"gateway\":\"$STACK_DASHBOARD\"}")
  fi
  echo "developer-portal: manifest $current, latest $latest" >&2
fi

if wanted ai-studio; then
  current=$(manifest_key ai_studio_version)
  latest="${AI_STUDIO_VERSION:-$(latest_tag tyk-ai-studio-ent)}"
  [ -n "$latest" ] || { echo "::error::No tykio/tyk-ai-studio-ent tag found on Docker Hub." >&2; exit 1; }
  if [ "$(due "$current" "$(minor "$latest")")" = true ]; then
    items+=("{\"component\":\"ai-studio\",\"version\":\"$latest\",\"dashboard\":\"\",\"gateway\":\"\"}")
  fi
  echo "ai-studio: manifest $current, latest $latest" >&2
fi

( IFS=,; echo "[${items[*]:-}]" )
