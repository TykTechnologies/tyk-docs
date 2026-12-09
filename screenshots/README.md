# Docs screenshots

Playwright scripts that take the product screenshots in `img/` from a running Tyk stack. When the product UI changes, run the scripts again. Only the images that changed are updated.

It covers three products. Each product has its own stack, scripts, and version in `manifest.yaml`:

| Product | Stack | Scripts | Commands | Manifest version |
|---|---|---|---|---|
| Tyk Dashboard | `stack/docker-compose.yml` | `specs/dashboard/` | `npm run capture`, `compare`, `refresh` | `version` |
| Tyk Developer Portal | `stack/docker-compose.portal.yml` | `specs/portal/` | `npm run capture:portal`, `compare:portal`, `refresh:portal` | `portal_version` |
| Tyk AI Studio (Enterprise) | `stack/docker-compose.ai-studio.yml` | `specs/ai-studio/` | `npm run capture:ai-studio`, `compare:ai-studio`, `refresh:ai-studio` | `ai_studio_version` |

## How it works

1. `stack/docker-compose.yml` starts Dashboard, Gateway, Redis, and Postgres from released images.
2. `lib/seed.ts` creates an organisation and sample users through the Dashboard Admin API.
3. `specs/**/*.shot.ts` open the Dashboard, go to each screen, and take one screenshot for each image. The scripts write to `.out/`.
4. `scripts/compare.mjs` compares `.out/` with `img/`. With `--write`, it copies the images that changed into `img/` and sets `version` in `manifest.yaml`.
5. `.github/workflows/docs-screenshots.yml` runs every day. `scripts/detect-refresh.sh` finds each product that has a newer minor release than its version in `manifest.yaml`. For the Dashboard, the release is the latest docs version in `branches-config.json` on the `production` branch. For the Developer Portal and AI Studio, it is the latest stable `tykio/portal` and `tykio/tyk-ai-studio-ent` image on Docker Hub. For each product found, the workflow starts the latest patch release, runs these steps, and opens one PR for that product (branch `chore/refresh-docs-screenshots-<product>`). Patch releases do not start a refresh. To take screenshots by hand, start the workflow from the **Actions** tab and select a product.

The captures are deterministic: two runs on the same version give the same pixels. So any difference that `compare.mjs` reports is a real UI change.

To keep the captures deterministic, the scripts:

- Run the browser in the `mcr.microsoft.com/playwright` container (`npm run capture`), on every machine and in CI. Fonts render differently on macOS, Windows, and other Linux versions, so a capture from your own browser does not match.
- Use a fixed viewport (1440x900), locale, time zone, and colour scheme.
- Turn off animations and the text cursor, and remove focus from fields.
- Hide the version label next to the logo. The manifest records the version.
- Replace IDs that change on every new stack (user ID, organisation ID) with fixed values.
- Show only the seeded `@example.com` users, sorted by email.
- Do not save data that changes the next run. For example, the "Save" screenshot does not click Save.

## Run it locally

You need Docker and a Dashboard licence.

```bash
cd screenshots
npm ci

DASH_LICENSE=<licence> TYK_DASHBOARD_VERSION=v5.16.0 TYK_GATEWAY_VERSION=v5.16.0 docker compose -f stack/docker-compose.yml up -d
# Wait until http://localhost:3100/hello returns {"status": "ok"}

npm run capture                        # take screenshots into .out/
npm run compare                        # report what changed
TYK_PRODUCT_VERSION=v5.16.0 npm run compare -- --write   # update img/ and manifest.yaml
npm run check-manifest

docker compose -f stack/docker-compose.yml down -v
```

`npm run capture` needs Docker. The first run downloads the Playwright image. On an Apple silicon Mac, the image runs under emulation, so it is slower. To debug a script in a visible browser, run `npm run capture:host -- --headed`. Do not commit images from `capture:host`.

To use a kyt environment instead, set `TYK_DASHBOARD_URL=https://localhost:3000`, `TYK_DASHBOARD_ADMIN_SECRET=12345`, and `TYK_ORG_ID` to your kyt organisation ID. A kyt build from source can show features that are not released yet. Use a released stack for the images that you commit.

## Add screenshots for a page

1. Decide which images the page needs. If the text explains a step clearly without an image, remove the image from the page. Keep images for screens that are hard to find or hard to describe.
2. Create `specs/<component>/<page-name>.shot.ts`. Use `specs/dashboard/dashboard-users.shot.ts` as a model.
3. For each image, call `shot(page, '<folder>/<image-name>', { highlight })`. The name is the path under `img/` without `.png`.
4. Add seed data to `lib/seed.ts` if the screen needs it. The seed must be safe to run again.
5. Add an entry for each image to `manifest.yaml`.
6. Add the image folder to `COVERED` in `scripts/check-manifest.mjs`.
7. Run the scripts two times. The second `npm run compare` must report 0 changes. If it does not, find the value that changes between runs and make it fixed.
8. Update the page to use the new images. Do not delete the old images from `img/`. Older docs versions still link to them.

## Tyk Cloud

The Tyk Cloud images (`img/tyk-cloud/`) come from the live console at `dashboard.cloud.tyk.io`. CI has no Tyk Cloud credentials, so refresh these images by hand.

- The specs never change anything. A route aborts every POST, PUT, PATCH and DELETE request, except the login request, and logs each one.
- The console UI is live, but every GET to the console API gets a response from `fixtures/tyk-cloud.json`. The fixtures hold only placeholder data ("Acme Org", "Priya Shah", `example.com` hosts, fixed IDs and dates). So the images show no real account data, and two runs give the same pixels.
- Playwright traces, videos and failure screenshots are off, because they could record the password.

```bash
TYK_CLOUD_EMAIL=<email> TYK_CLOUD_PASSWORD=<password> npm run capture:cloud
npm run compare:cloud
npm run compare:cloud -- --write   # sets cloud_captured in manifest.yaml to today
```

If a screen needs data that the fixtures do not have, run the capture with `TYK_CLOUD_RECORD=1`. Then the specs read the live API, `lib/cloud-sanitize.ts` replaces the real values, and the result goes into the fixtures. The run fails if a real value is left. Check the new fixtures and images before you commit them.

## Manifest

`manifest.yaml` has one version for each product: `version` (Dashboard), `portal_version`, and `ai_studio_version`. Each is the image tag that the product's `auto` images were captured from. It also records each image:

| Field | Meaning |
|---|---|
| `image` | Path of the image in the repository |
| `component` | Product that the image shows |
| `source` | `auto` (made by a script), `manual` (third-party UI, captured by hand), or `diagram` |
| `script` | The script that makes the image (`auto` only) |
| `pages` | Pages that use the image |
| `replaces` | Older image that the page used before (kept in `img/`) |

The workflow takes only `auto` images. List `manual` and `diagram` images too, so that the manifest shows every image in a covered folder.

The `check-manifest` job fails a PR that adds an image without a manifest entry, in any folder under `img/`. It also fails when an image in a covered folder has no entry. Images that were in `img/` before this check are not checked, unless their folder is covered.

## Secrets for CI

| Secret | Use |
|---|---|
| `DOCS_SCREENSHOTS_DASH_LICENSE` | Dashboard licence for the Dashboard and Developer Portal stacks |
| `DOCS_SCREENSHOTS_PORTAL_LICENSE` | Developer Portal licence for the Developer Portal stack |
| `DOCS_SCREENSHOTS_AI_STUDIO_LICENSE` | AI Studio Enterprise licence for the AI Studio stack |
| `PROBE_APP_ID`, `PROBE_APP_PRIVATE_KEY` | GitHub App that opens the PR. Other tyk-docs workflows use the same app. |
