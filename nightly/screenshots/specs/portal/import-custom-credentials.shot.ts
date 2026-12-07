// Screenshots for tyk-developer-portal/import-custom-credentials.mdx
// Needs TYK_GW_ENABLEHASHEDKEYSLISTING (see stack/docker-compose.portal.yml) to open the new key in the Dashboard.
import { test, Page } from '@playwright/test';
import { portalEnv, portalAdmin } from '../../lib/portal-env';
import { loginPortalAdmin, loginPortalConsumer, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';
import { replaceText, shot } from '../../lib/shot';

const DIR = 'portal/custom-credentials';
const APP_NAME = 'Demo App';
const TOKEN = 'acme-custom-token-2026';

async function setSelect(page: Page, selector: string, match: string, multiple = false) {
  await page.locator(selector).last().evaluate((el: HTMLSelectElement, args: { m: string; multiple: boolean }) => {
    const opt = Array.from(el.options).find((o) => o.text.trim().toLowerCase().includes(args.m.toLowerCase()));
    if (!opt) throw new Error(`Option "${args.m}" not in ${el.name}: ${Array.from(el.options).map((o) => o.text.trim()).join(' | ')}`);
    if (args.multiple) opt.selected = true; else el.value = opt.value;
    const jq = (window as any).jQuery;
    if (jq) jq(el).val(args.multiple ? [opt.value] : opt.value).trigger('change');
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { m: match, multiple });
  await page.waitForTimeout(400);
}

test('custom credentials flow', async ({ page, context }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/admin_profile`);
  const portalToken = (await page.content()).match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)![0];
  const papi = async (p: string, method = 'GET') => {
    const r = await fetch(`${portalEnv.portalUrl}/portal-api${p}`, { method, headers: { Authorization: portalToken } });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return t; }
  };
  const cleanup = async () => {
    const apps = await papi('/apps');
    for (const a of Array.isArray(apps) ? apps : []) if (a.Name === APP_NAME) await papi(`/apps/${a.ID}`, 'DELETE');
  };

  const gwKeys = async (): Promise<string[]> => {
    const r = await fetch('http://gateway:8080/tyk/keys/', { headers: { 'x-tyk-authorization': 'docs-screenshots-gw-secret' } });
    const t = await r.text();
    try { return JSON.parse(t).keys ?? []; } catch { console.log('GW_KEYS_ERR', r.status, t.slice(0, 200)); return []; }
  };
  // A Gateway that started before the seed created the policies has not loaded them yet; reload it.
  await fetch('http://gateway:8080/tyk/reload/group?block=true', { headers: { 'x-tyk-authorization': 'docs-screenshots-gw-secret' } });
  const before = await gwKeys();

  await cleanup();
  try {
    // 1. Add app + custom credential (admin UI)
    await page.goto(`${portalEnv.portalUrl}/admin/apps/new`);
    await page.waitForLoadState('networkidle');
    await page.getByRole('textbox').first().fill(APP_NAME);
    await page.getByRole('combobox', { name: 'Select user' }).first().click();
    await page.locator('.select2-results__option:visible', { hasText: 'alex.morgan@example.com' }).first().click();
    await page.waitForTimeout(300);

    await page.getByRole('button', { name: /Add Credential/i }).first().click();
    await page.waitForTimeout(500);
    await page.locator('input[name$=".CustomCredentialAlias"]:visible').first().fill('Custom API Token');
    await setSelect(page, 'select[name$=".CustomCredentialType"]', 'Tyk managed');
    const C = (f: string) => `[name$=".${f}"]`; // last match = the new fieldset (the first is a hidden template)
    await setSelect(page, `select${C('CustomCredentialAuthenticationMethod')}`, 'Auth token');
    await setSelect(page, `select${C('CustomCredentialAuthToken')}`, 'Custom');
    await page.locator(`input${C('CustomCredentialKeyID')}`).last().fill(TOKEN);
    const planSel = page.locator(`select${C('CustomCredentialAppPlan')}`).last();
    await planSel.locator('xpath=following-sibling::span[contains(@class,"select2")]').first().click();
    await page.locator('.select2-results__option:visible', { hasText: 'Acme Standard Plan' }).first().click();
    await page.waitForTimeout(1500);
    const prodSel = page.locator(`select${C('CustomCredentialProduct')}`).last();
    await prodSel.locator('xpath=following-sibling::span[contains(@class,"select2")]').first().click();
    await page.waitForTimeout(1500);
    await page.locator('.select2-results__option:visible', { hasText: 'Acme Orders Product' }).first().click();
    await page.waitForTimeout(400);
    await page.setViewportSize({ width: 1440, height: 1500 });
    await page.getByText('Credentials', { exact: true }).first().scrollIntoViewIfNeeded();
    await portalShot(page, `${DIR}/add-custom-credential`);
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole('button', { name: 'Save Changes' }).first().click();
    await page.waitForTimeout(2500);

    // 2. Dashboard key view
    const dash = await context.newPage();
    // The Dashboard is reached as http://dashboard:3000 in the capture network. Chromium sends `Origin: null`
    // for that untrusted host, which fails the Dashboard CSRF check, so send the real origin.
    await dash.route('**/login', async (route) => {
      const headers = await route.request().allHeaders();
      if (headers['origin'] === 'null') headers['origin'] = portalEnv.dashboardUrl;
      return route.continue({ headers });
    });
    await dash.goto(`${portalEnv.dashboardUrl}/`);
    await dash.fill('input[name="username"]', portalAdmin.email);
    await dash.fill('input[name="password"]', portalAdmin.password);
    await dash.click('button[type="submit"]');
    await dash.waitForTimeout(4000);
    await dash.locator('a.sidebar-nav-link').first().waitFor({ state: 'attached' });
    const created = (await gwKeys()).filter((k) => !before.includes(k));
    if (created.length !== 1) throw new Error(`Expected exactly one new key, got ${JSON.stringify(created)}`);
    await dash.goto(`${portalEnv.dashboardUrl}/keys/${created[0]}`);
    await dash.waitForTimeout(4000);
    await dash.getByText('Acme Standard Plan').first().waitFor();
    await dash.waitForTimeout(800);
    // The key hash depends on the organisation ID, which changes on every fresh stack.
    await replaceText(dash.locator('body'), created[0], '5f3a9c2e7b14d860');
    await shot(dash, `${DIR}/custom-credentials-dashboard`, { highlight: dash.getByText('Key hash:').first().locator('xpath=..') });
    await dash.close();

    // 3. Live portal views (end user)
    const live = await context.newPage();
    await loginPortalConsumer(live);
    await live.goto(`${portalEnv.portalUrl}/portal/private/dashboard`);
    await live.waitForLoadState('networkidle');
    const normalizeLive = async () => {
      const body = live.locator('body');
      await replaceText(body, /\b\d{1,2} [A-Z][a-z]{2}, \d{4} \d{2}:\d{2}\b/, '1 Dec, 2026 09:00');
      await fixPortalDates(body);
      await fixPortalIds(body);
    };
    await normalizeLive();
    await live.waitForTimeout(1500);
    await portalShot(live, `${DIR}/view-apps`, { highlight: live.getByRole('link', { name: APP_NAME }).first() });

    await live.getByRole('link', { name: APP_NAME }).first().click();
    await live.waitForLoadState('networkidle');
    await live.setViewportSize({ width: 1440, height: 1500 });
    await live.getByText('Custom API Token', { exact: true }).first().click();
    await live.waitForTimeout(1000);
    await normalizeLive();
    // The app ID is a database sequence, so it changes on every run.
    await replaceText(live.locator('body'), new RegExp(`\\b\\d+(?=\\s*$)`), '1').catch(() => {});
    await live.evaluate(() => {
      const el = Array.from(document.querySelectorAll('body *')).find((e) => e.children.length === 0 && /^\d+$/.test((e.textContent || '').trim()) && /APP ID/i.test(e.parentElement?.parentElement?.textContent || ''));
      if (el) el.textContent = '1';
    });
    await portalShot(live, `${DIR}/view-credentials`);
    await live.close();
  } finally {
    await cleanup();
  }
});
