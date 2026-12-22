// Helpers for Tyk Cloud screenshots. Tyk Cloud is a live production service, so:
//
// - Read-only safety net: every POST, PUT, PATCH and DELETE request is aborted, except the
//   login request in cloud-global-setup.ts. Each aborted request is logged.
// - No real data: the console's own UI code runs live, but every GET to the console API is
//   answered from fixtures/tyk-cloud.json. The fixtures hold placeholder values only
//   ("Acme Org", "Priya Shah", example.com hosts). This also makes the images deterministic.
// - Record mode (TYK_CLOUD_RECORD=1): GETs go to the live API, CloudSanitizer replaces the
//   real values, and the result is written to the fixtures. A test fails if a real value is
//   left. Use it only when the console needs data that the fixtures do not have.
import { Page, Locator, BrowserContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { OUT_DIR } from './shot';
import { CloudSanitizer } from './cloud-sanitize';

export const cloudEnv = {
  url: (process.env.TYK_CLOUD_URL ?? 'https://dashboard.cloud.tyk.io').replace(/\/$/, ''),
  record: process.env.TYK_CLOUD_RECORD === '1',
};
export const CLOUD_STATE = path.join(require('os').tmpdir(), 'tyk-docs-cloud-state.json');
const FIXTURES = path.join(__dirname, '..', 'fixtures', 'tyk-cloud.json');
// The console shows some dates relative to today, and some requests include the date.
const FIXED_NOW = '2026-12-01T10:00:00Z';

type Fixture = { status: number; json?: unknown; text?: string };
let fixtures: Record<string, Fixture> | null = null;
function loadFixtures() {
  if (!fixtures) fixtures = fs.existsSync(FIXTURES) ? JSON.parse(fs.readFileSync(FIXTURES, 'utf8')) : {};
  return fixtures!;
}
function saveFixtures() {
  const all = loadFixtures();
  const sorted = Object.fromEntries(Object.keys(all).sort().map((k) => [k, all[k]]));
  fs.mkdirSync(path.dirname(FIXTURES), { recursive: true });
  fs.writeFileSync(FIXTURES, JSON.stringify(sorted, null, 1) + '\n');
}

export let blockedWrites = 0;

// Aborts every write request. `allowLogin` lets the one login request through.
export async function installGuard(ctx: BrowserContext, allowLogin: () => boolean = () => false) {
  await ctx.route('**/*', (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return route.continue();
    const url = new URL(req.url());
    if (method === 'POST' && url.origin === cloudEnv.url && url.pathname === '/api/login' && allowLogin()) {
      console.log(`[cloud-guard] allowed login request: POST ${url.pathname}`);
      return route.continue();
    }
    blockedWrites++;
    console.log(`[cloud-guard] blocked ${method} ${url.origin}${url.pathname}`);
    return route.abort('blockedbyclient');
  });
}

const sanitizer = new CloudSanitizer();
let primed: Promise<void> | null = null;

// Record mode: map the user, Organisation and team first, in a fixed order, so that the
// placeholder for each real value is the same whichever spec runs first.
function prime(page: Page) {
  primed ??= (async () => {
    const get = async (p: string) => {
      const res = await page.request.get(cloudEnv.url + p);
      const text = await res.text();
      return { status: res.status(), text };
    };
    const who = await get('/api/users/whoami');
    const user = JSON.parse(who.text);
    const role = user.roles?.[0] ?? {};
    const order = ['/api/users/whoami', `/api/organisations/${role.org_id}`, `/api/organisations/${role.org_id}/teams`];
    const bodies = [who];
    for (const p of order.slice(1)) bodies.push(await get(p));
    bodies.forEach((b) => { try { sanitizer.prime(JSON.parse(b.text)); } catch {} });
    order.forEach((p, i) => store(p, bodies[i].status, bodies[i].text));
  })();
  return primed;
}

function store(realPath: string, status: number, text: string) {
  const key = sanitizer.path(realPath);
  const body = sanitizer.body(text);
  const leaks = sanitizer.leaks(key + body);
  if (leaks) throw new Error(`record: ${leaks} real value(s) left in the response for ${key}. Fix cloud-sanitize.ts.`);
  const parsed = JSON.parse(body);
  loadFixtures()[key] = typeof parsed === 'string' ? { status, text: parsed } : { status, json: parsed };
  saveFixtures();
  return loadFixtures()[key];
}

// Call at the start of every test: guard, fixtures and a fixed clock.
export async function setupCloud(page: Page) {
  await installGuard(page.context());
  // Leaving a form with unsaved changes asks for confirmation. Leaving sends no request.
  page.on('dialog', (d) => (d.type() === 'beforeunload' ? d.accept() : d.dismiss()));
  await page.clock.setFixedTime(new Date(FIXED_NOW));
  await page.route(`${cloudEnv.url}/api/**`, async (route) => {
    const req = route.request();
    if (req.method() !== 'GET') return route.fallback();
    const u = new URL(req.url());
    const key = u.pathname + u.search;
    let fx: Fixture | undefined;
    if (cloudEnv.record) {
      await prime(page);
      const res = await route.fetch({ url: cloudEnv.url + sanitizer.realPath(key) });
      fx = store(sanitizer.realPath(key), res.status(), await res.text());
    } else {
      fx = loadFixtures()[key];
    }
    if (!fx) {
      console.log(`[cloud-fixtures] no fixture for GET ${key}`);
      return route.fulfill({ status: 404, json: { error: 'no fixture' } });
    }
    return fx.json !== undefined
      ? route.fulfill({ status: fx.status, json: fx.json })
      : route.fulfill({ status: fx.status, contentType: 'text/plain', body: fx.text ?? '' });
  });
}


export async function gotoCloud(page: Page, p: string) {
  await page.goto(cloudEnv.url + p);
  await page.waitForLoadState('networkidle');
  // Wait until the loading spinners are gone.
  await page.waitForFunction(() => !document.querySelector('[class*="spinner" i], [class*="loader" i], [class*="loading" i]'), null, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);
}

const STABLE_CSS = `
  *, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }
  .docs-shot-highlight { outline: 3px solid #E5157A !important; outline-offset: 3px !important; border-radius: 6px; }
  .docs-shot-highlight-inset { outline: 3px solid #E5157A !important; outline-offset: -3px !important; border-radius: 6px; }
`;

export async function cloudShot(
  page: Page,
  name: string,
  opts: { highlight?: Locator; inset?: boolean; scrollTo?: Locator; fullPage?: boolean } = {},
) {
  await page.addStyleTag({ content: STABLE_CSS });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // The page header is sticky, so keep a margin above the section.
  if (opts.scrollTo) {
    await opts.scrollTo.evaluate((el) => {
      (el as HTMLElement).style.scrollMarginTop = '180px';
      el.scrollIntoView({ block: 'start' });
    });
  }
  const cls = opts.inset ? 'docs-shot-highlight-inset' : 'docs-shot-highlight';
  if (opts.highlight) {
    if (!opts.scrollTo) await opts.highlight.scrollIntoViewIfNeeded();
    await opts.highlight.evaluate((el, c) => el.classList.add(c), cls);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, name + '.png'), animations: 'disabled', fullPage: opts.fullPage });
  if (opts.highlight) await opts.highlight.evaluate((el, c) => el.classList.remove(c), cls);
}

export async function reportGuard(page: Page, file: string) {
  // Background requests can still arrive after the last screenshot.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  console.log(`[cloud-guard] ${path.basename(file)}: ${blockedWrites} write request(s) blocked`);
}

// Opens a deployment from the Deployments list (Control Planes) or from its Control Plane.
export async function openDeployment(page: Page, name: string, controlPlane?: string) {
  if (page.url().startsWith(cloudEnv.url)) {
    // Inside the single-page app, a full page load from a form page is aborted. Use the menu.
    await page.locator('a[href="/deployments"]').first().click();
    await page.waitForURL(/\/deployments$/);
    await page.waitForLoadState('networkidle');
  } else {
    await gotoCloud(page, '/deployments');
  }
  if (controlPlane) {
    await page.getByRole('link', { name: controlPlane, exact: true }).first().click();
    await page.waitForLoadState('networkidle');
  }
  await page.getByRole('link', { name, exact: true }).first().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
}
