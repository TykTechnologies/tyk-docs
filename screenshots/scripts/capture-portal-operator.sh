#!/usr/bin/env sh
# Takes the Developer Portal screenshots for portal/operator/quickstart.mdx inside the Playwright
# container. The Portal must hold the resources that the quickstart creates.
#
#   npm run capture:portal-operator [-- <playwright test arguments>]
#
# The container joins the network of the container CAPTURE_PORTAL_FWD (default portal-fwd), which
# forwards port 3001 to the Portal, so that the Portal is at http://localhost:3001 as in capture-portal.sh.
# See "Tyk Operator quickstart screenshots" in README.md.
set -e
cd "$(dirname "$0")/.."
docker run --rm --ipc=host --platform "${CAPTURE_PLATFORM:-linux/amd64}" \
  --network "container:${CAPTURE_PORTAL_FWD:-portal-fwd}" \
  -e TYK_PORTAL_URL=http://localhost:3001 \
  -v "$(cd .. && pwd)":/work -w /work/screenshots \
  mcr.microsoft.com/playwright:v1.55.0-noble \
  npx playwright test -c playwright.portal-operator.config.ts "$@"
