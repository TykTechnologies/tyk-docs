#!/usr/bin/env sh
# Takes Tyk Enterprise Developer Portal screenshots inside the Playwright
# container, so that fonts and rendering are identical on every machine and in CI.
#
#   npm run capture:portal [-- <playwright test arguments>]
set -e
cd "$(dirname "$0")/.."
docker run --rm --ipc=host --platform "${CAPTURE_PLATFORM:-linux/amd64}" \
  --network "container:${CAPTURE_STACK:-tyk-docs-portal}-portal-1" \
  -e TYK_PORTAL_URL=http://localhost:3001 \
  -e TYK_DASHBOARD_URL=http://dashboard:3000 \
  -e TYK_DASHBOARD_ADMIN_SECRET -e TYK_ORG_ID -e TYK_PORTAL_VERSION \
  -v "$(cd .. && pwd)":/work -w /work/screenshots \
  mcr.microsoft.com/playwright:v1.55.0-noble \
  npx playwright test -c playwright.portal.config.ts "$@"
