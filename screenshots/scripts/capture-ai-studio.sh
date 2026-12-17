#!/usr/bin/env sh
# Takes Tyk AI Studio screenshots inside the Playwright container, so that fonts and
# rendering are identical on every machine and in CI. The container shares the AI Studio
# container's network, so the browser opens localhost:8080 like a user does (AI Studio
# only trusts localhost origins in DEVMODE).
#
#   npm run capture:ai-studio [-- <playwright test arguments>]
set -e
cd "$(dirname "$0")/.."
docker run --rm --ipc=host --platform "${CAPTURE_PLATFORM:-linux/amd64}" \
  --network "container:${CAPTURE_STACK:-tyk-docs-ai-studio}-tyk-ai-studio-1" \
  -e AI_STUDIO_URL=http://localhost:8080 -e AI_STUDIO_VERSION \
  -v "$(cd .. && pwd)":/work -w /work/screenshots \
  mcr.microsoft.com/playwright:v1.55.0-noble \
  npx playwright test -c playwright.ai-studio.config.ts "$@"
