import { Page, Locator, BrowserContext } from '@playwright/test';
import * as path from 'path';
import { portalEnv, portalAdmin, portalDeveloper } from './portal-env';
import { OUT_DIR, replaceText } from './shot';

const PORTAL_STABLE_CSS = `
  *, *::before, *::after {
    transition: none !important;
    animation: none !important;
    caret-color: transparent !important;
  }
  .docs-shot-highlight {
    outline: 3px solid #E5157A !important;
    outline-offset: 3px !important;
    border-radius: 6px;
  }
  .docs-shot-highlight-inset {
    outline: 3px solid #E5157A !important;
    outline-offset: -3px !important;
    border-radius: 6px;
  }
`;

export async function loginPortalAdmin(page: Page) {
  await page.goto(`${portalEnv.portalUrl}/auth/password/login`);
  await page.fill('input[name="login"]', portalAdmin.email);
  await page.fill('input[name="password"]', portalAdmin.password);
  await Promise.all([
    page.waitForURL(/\/admin/),
    page.click('input[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle');
}

export async function loginPortalConsumer(page: Page, email = portalDeveloper.email, password = portalDeveloper.password) {
  await page.goto(`${portalEnv.portalUrl}/auth/password/login`);
  await page.fill('input[name="login"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([
    page.waitForLoadState('networkidle'),
    page.click('input[type="submit"]'),
  ]);
}

export async function stabilisePortal(page: Page) {
  await page.addStyleTag({ content: PORTAL_STABLE_CSS });
  await page.evaluate(() => document.fonts.ready);
  // Hide Portal version strings in footer/sidebar if present so patch bumps don't churn every screenshot.
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      if (el.children.length === 0 && /^v?\d+\.\d+\.\d+[\w.-]*$/.test((el.textContent ?? '').trim())) {
        const cls = (el.className || '').toString();
        if (/version/i.test(cls)) (el as HTMLElement).style.visibility = 'hidden';
      }
    }
  });
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

// Replaces timestamps and relative times (e.g. "2026-12-01 02:19", "7 minutes ago") with fixed values.
export async function fixPortalDates(scope: Locator) {
  await replaceText(scope, /\b\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?(?:\s*UTC)?)?\b/, '2026-12-01 09:00');
  await replaceText(scope, /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b/, '01 Dec 2026');
  await replaceText(scope, /\b(?:a few seconds|\d+\s+(?:second|minute|hour|day)s?)\s+ago\b/i, '5 minutes ago');
}

// Replaces Portal KSUIDs / 24-hex Mongo IDs / JWT tokens / invite codes with deterministic values.
export async function fixPortalIds(scope: Locator) {
  await replaceText(scope, /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwb3J0YWwtYWRtaW4ifQ.example-signature-token');
  await replaceText(scope, /\b[0-9a-f]{24}\b/, '64f1c0a2e4b0d1a2b3c4d100');
  await replaceText(scope, /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
}

type ShotOptions = {
  highlight?: Locator;
  inset?: boolean;
};

export async function portalShot(page: Page, name: string, opts: ShotOptions = {}) {
  await stabilisePortal(page);
  const cls = opts.inset ? 'docs-shot-highlight-inset' : 'docs-shot-highlight';
  if (opts.highlight) {
    await opts.highlight.scrollIntoViewIfNeeded();
    await opts.highlight.evaluate((el, c) => el.classList.add(c), cls);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, name + '.png'), animations: 'disabled' });
  if (opts.highlight) {
    await opts.highlight.evaluate((el, c) => el.classList.remove(c), cls);
  }
}

// Opens a logged-in Dashboard page. Inside the capture network the Dashboard is reached as http://dashboard:3000,
// and Chromium sends `Origin: null` for that untrusted host, which fails the Dashboard CSRF check on login.
export async function openDashboard(context: BrowserContext): Promise<Page> {
  const dash = await context.newPage();
  await dash.route('**/login', async (route) => {
    const headers = await route.request().allHeaders();
    if (headers['origin'] === 'null') headers['origin'] = portalEnv.dashboardUrl;
    return route.continue({ headers });
  });
  await dash.goto(`${portalEnv.dashboardUrl}/`);
  await dash.fill('input[name="username"]', portalAdmin.email);
  await dash.fill('input[name="password"]', portalAdmin.password);
  await dash.click('button[type="submit"]');
  await dash.locator('a.sidebar-nav-link').first().waitFor({ state: 'attached' });
  return dash;
}

// Lists key hashes on the Gateway (needs TYK_GW_ENABLEHASHEDKEYSLISTING, set in the Portal stack).
export async function gatewayKeyHashes(): Promise<string[]> {
  const r = await fetch('http://gateway:8080/tyk/keys/', { headers: { 'x-tyk-authorization': 'docs-screenshots-gw-secret' } });
  return (await r.json()).keys ?? [];
}

// A Gateway that started before the seed created the policies has not loaded them yet.
export async function reloadGateway() {
  await fetch('http://gateway:8080/tyk/reload/group?block=true', { headers: { 'x-tyk-authorization': 'docs-screenshots-gw-secret' } });
}
