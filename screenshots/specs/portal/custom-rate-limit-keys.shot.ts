// Screenshots for tyk-stack/tyk-developer-portal/enterprise-developer-portal/api-access/configuring-custom-rate-limit-keys.mdx
import { test } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, openDashboard, gatewayKeyHashes, reloadGateway } from '../../lib/portal-shot';
import { shot, replaceText } from '../../lib/shot';

const DIR = 'portal/rate-limit-keys';
const APP_NAME = 'Metadata Demo App';

test('plan advanced settings', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/plans`);
  await page.waitForLoadState('networkidle');
  await page.getByText('Acme Standard Plan').first().click();
  await page.waitForLoadState('networkidle');
  const adv = page.getByText(/Advanced settings/i).first();
  await adv.scrollIntoViewIfNeeded();
  await adv.click();
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 1440, height: 1100 });
  const heading = page.getByText('Credential metadata', { exact: true }).first();
  await heading.scrollIntoViewIfNeeded();
  await portalShot(page, `${DIR}/portal-plan-advanced-settings`, { highlight: heading.locator('xpath=ancestor::div[.//text()[contains(.,"Metadata key")]][1]'), inset: true });
});

test('credential metadata in the Dashboard', async ({ page, context }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/admin_profile`);
  const token = (await page.content()).match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)![0];
  const papi = async (p: string, method = 'GET', body?: unknown) => {
    const r = await fetch(`${portalEnv.portalUrl}/portal-api${p}`, {
      method, headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return t; }
  };
  const cleanup = async () => {
    const apps = await papi('/apps');
    for (const a of Array.isArray(apps) ? apps : []) if (a.Name === APP_NAME) await papi(`/apps/${a.ID}`, 'DELETE');
  };

  await reloadGateway();
  await cleanup();
  const before = await gatewayKeyHashes();
  try {
    const users = await papi('/users');
    const alex = users.find((u: any) => u.Email === 'alex.morgan@example.com');
    const product = (await papi('/products')).find((p: any) => p.Name === 'Acme Orders Product');
    const plan = (await papi('/plans')).find((p: any) => p.Name === 'Acme Standard Plan');
    const app = await papi('/apps', 'POST', { Name: APP_NAME, Description: 'Demo', UserID: alex.ID });
    await papi(`/apps/${app.ID}/provision`, 'PUT', { ProductIDs: [product.ID], PlanID: plan.ID, CatalogueID: 1 });
    const reqs = await papi('/access_requests');
    const req = reqs.find((r: any) => r.Client === APP_NAME);
    await papi(`/access_requests/${req.ID}/approve`, 'PUT');

    let created: string[] = [];
    for (let i = 0; i < 10 && created.length === 0; i++) {
      if (i === 4) await reloadGateway();
      await new Promise((r) => setTimeout(r, 1000));
      created = (await gatewayKeyHashes()).filter((k) => !before.includes(k));
    }
    if (created.length !== 1) throw new Error(`Expected one new key, got ${JSON.stringify(created)}`);

    const dash = await openDashboard(context);
    await dash.goto(`${portalEnv.dashboardUrl}/keys/${created[0]}`);
    await dash.getByText('2. Configurations').click();
    await dash.getByText('ApplicationID', { exact: true }).waitFor();
    await dash.setViewportSize({ width: 1440, height: 1500 });
    const meta = dash.getByText('Metadata', { exact: true }).first();
    await meta.scrollIntoViewIfNeeded();
    await dash.waitForTimeout(1000);
    // The key hash and the app ID depend on the stack (organisation ID, database sequence).
    await replaceText(dash.locator('body'), created[0], '5f3a9c2e7b14d860');
    await replaceText(dash.locator('body'), /portal-app-\d+/, 'portal-app-2');
    await dash.evaluate(() => {
      const leaves = Array.from(document.querySelectorAll('body *')).filter((e) => e.children.length === 0);
      const i = leaves.findIndex((e) => (e.textContent || '').trim() === 'ApplicationID');
      const value = leaves.slice(i + 1).find((e) => /^\d+$/.test((e.textContent || '').trim()));
      if (value) value.textContent = '2';
    });
    // The Dashboard lists the key tags in no fixed order; show the organisation tag first.
    await dash.evaluate(() => {
      const leaves = Array.from(document.querySelectorAll('body *')).filter((e) => e.children.length === 0);
      const org = leaves.find((e) => /^portal-org-/.test((e.textContent || '').trim()))?.parentElement;
      const app = leaves.find((e) => /^portal-app-/.test((e.textContent || '').trim()))?.parentElement;
      if (org && app && org.parentElement === app.parentElement) org.parentElement!.insertBefore(org, app);
    });
    await shot(dash, `${DIR}/credential-metadata`, { highlight: dash.getByText('ApplicationID', { exact: true }).locator('xpath=ancestor::*[contains(.,"DeveloperID")][1]') });
  } finally {
    await cleanup();
  }
});
