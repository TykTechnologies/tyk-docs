#!/usr/bin/env sh
# Takes Tyk Cloud screenshots inside the Playwright container, so that fonts and rendering
# are the same on every machine. The console is on the internet, so the container uses the
# default Docker network. CI has no Tyk Cloud credentials: run this by hand.
#
#   TYK_CLOUD_EMAIL=... TYK_CLOUD_PASSWORD=... npm run capture:cloud [-- <playwright test arguments>]
set -e
cd "$(dirname "$0")/.."
docker run --rm --ipc=host --platform "${CAPTURE_PLATFORM:-linux/amd64}" \
  -e TYK_CLOUD_EMAIL -e TYK_CLOUD_PASSWORD -e TYK_CLOUD_URL -e TYK_CLOUD_RECORD \
  -v "$(cd .. && pwd)":/work -w /work/screenshots \
  mcr.microsoft.com/playwright:v1.55.0-noble \
  npx playwright test -c playwright.cloud.config.ts "$@"
