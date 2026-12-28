#!/usr/bin/env sh
# Takes the screenshots inside the Playwright container, so that fonts and
# rendering are the same on every machine and in CI. Keep the image tag the
# same as the @playwright/test version in package.json. The container shares
# the Dashboard container's network, so the browser opens localhost like a
# user does (the Dashboard rejects other host names with a CSRF error).
#
#   npm run capture [-- <playwright test arguments>]
set -e
cd "$(dirname "$0")/.."
docker run --rm --ipc=host --platform "${CAPTURE_PLATFORM:-linux/amd64}" \
  --network "container:${CAPTURE_STACK:-tyk-docs-screenshots}-dashboard-1" \
  -e TYK_DASHBOARD_URL=http://localhost:3000 \
  -e TYK_DASHBOARD_ADMIN_SECRET -e TYK_ORG_ID -e TYK_PRODUCT_VERSION \
  -v "$(cd .. && pwd)":/work -w /work/screenshots \
  mcr.microsoft.com/playwright:v1.55.0-noble \
  npx playwright test "$@"
