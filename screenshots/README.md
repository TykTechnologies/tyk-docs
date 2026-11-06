# Docs screenshots

Playwright scripts that take the product screenshots in `img/` from a running Tyk stack. When the product UI changes, run the scripts again. Only the images that changed are updated.

This folder is a prototype. It covers one page: [Manage Tyk Dashboard Users](../platform-management/dashboard-users.mdx).

## How it works

1. `stack/docker-compose.yml` starts Dashboard, Gateway, Redis, and Postgres from released images.
2. `lib/seed.ts` creates an organisation and sample users through the Dashboard Admin API.
3. `specs/**/*.shot.ts` open the Dashboard, go to each screen, and take one screenshot for each image. The scripts write to `.out/`.
4. `scripts/compare.mjs` compares `.out/` with `img/`. With `--write`, it copies the images that changed into `img/` and records the product version in `manifest.yaml`.
5. `.github/workflows/docs-screenshots.yml` runs these steps on each Tyk release, every Monday, or on demand, and opens one PR with the changed images.

The captures are deterministic: two runs on the same version give the same pixels. So any difference that `compare.mjs` reports is a real UI change.

To keep the captures deterministic, the scripts:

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
npx playwright install chromium

DASH_LICENSE=<licence> docker compose -f stack/docker-compose.yml up -d
# Wait until http://localhost:3100/hello returns {"status": "ok"}

npx playwright test                    # take screenshots into .out/
npm run compare                        # report what changed
TYK_PRODUCT_VERSION="Dashboard v5.16.0" npm run compare -- --write   # update img/ and manifest.yaml
npm run check-manifest

docker compose -f stack/docker-compose.yml down -v
```

To use a kyt environment instead, set `TYK_DASHBOARD_URL=https://localhost:3000`, `TYK_DASHBOARD_ADMIN_SECRET=12345`, and `TYK_ORG_ID` to your kyt organisation ID. A kyt build from source can show features that are not released yet. Use a released stack for the images that you commit.

## Add screenshots for a page

1. Create `specs/<component>/<page-name>.shot.ts`. Use `specs/dashboard/dashboard-users.shot.ts` as a model.
2. For each image, call `shot(page, '<folder>/<image-name>', { highlight })`. The name is the path under `img/` without `.png`.
3. Add seed data to `lib/seed.ts` if the screen needs it. The seed must be safe to run again.
4. Add an entry for each image to `manifest.yaml`.
5. Add the image folder to `COVERED` in `scripts/check-manifest.mjs`.
6. Run the scripts two times. The second `npm run compare` must report 0 changes. If it does not, find the value that changes between runs and make it fixed.
7. Update the page to use the new images.

## Manifest

`manifest.yaml` records each image:

| Field | Meaning |
|---|---|
| `image` | Path of the image in the repository |
| `component` | Product that the image shows |
| `source` | `auto` (made by a script), `manual` (third-party UI, captured by hand), or `diagram` |
| `script` | The script that makes the image (`auto` only) |
| `pages` | Pages that use the image |
| `verified` | Product version that the image was last checked against |

The `check-manifest` job fails a PR that adds an image to a covered folder without a manifest entry.

## Secrets for CI

| Secret | Use |
|---|---|
| `DOCS_SCREENSHOTS_DASH_LICENSE` | Dashboard licence for the CI stack. This secret does not exist yet. |
| `PROBE_APP_ID`, `PROBE_APP_PRIVATE_KEY` | GitHub App that opens the PR. Other tyk-docs workflows use the same app. |
