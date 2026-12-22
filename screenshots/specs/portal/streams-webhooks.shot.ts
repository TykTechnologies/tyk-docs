// Portal screenshots for api-management/event-driven-apis.mdx (enable-portal-webhooks, subscribe-webhooks)
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, loginPortalConsumer, portalShot, reloadGateway } from '../../lib/portal-shot';

const DIR = 'portal/streams-webhooks';
const PRODUCT = 'Acme Orders Product';
const EVENT = 'order.created';
const APP_NAME = 'Order Events App';

async function openProductWebhooks(page: Page) {
  await page.goto(`${portalEnv.portalUrl}/admin/products`);
  await page.waitForLoadState('networkidle');
  await page.getByText(PRODUCT).first().click();
  await page.waitForLoadState('networkidle');
  await page.locator('button.qor-tabs__tab', { hasText: 'Webhooks' }).click();
  await page.waitForTimeout(500);
}

const enabledBox = (page: Page) => page.locator('input[type="checkbox"][name="QorResource.WebhooksEnabled"]');
const eventsInput = (page: Page) => page.locator('input[name="QorResource.EventTypes"]');
// Never press Enter in the form: it submits and saves the product.
const saveProduct = async (page: Page) => {
  await page.getByRole('button', { name: 'Save Changes' }).first().click();
  await page.waitForURL(/\/admin\/products(\?.*)?$/);
};

async function resetProductWebhooks(page: Page) {
  await openProductWebhooks(page);
  if ((await enabledBox(page).isChecked()) || (await eventsInput(page).inputValue())) {
    await enabledBox(page).uncheck({ force: true });
    await eventsInput(page).fill('');
    await saveProduct(page);
  }
}

test('product webhooks tab (unsaved)', async ({ page }) => {
  await loginPortalAdmin(page);
  await resetProductWebhooks(page);
  await openProductWebhooks(page);
  await enabledBox(page).check({ force: true });
  await eventsInput(page).fill(EVENT);
  await portalShot(page, `${DIR}/enable-portal-webhooks`);
});

test('subscribe to webhooks in the live portal', async ({ page, context }) => {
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
  const cleanupApp = async () => {
    const apps = await papi('/apps');
    for (const a of Array.isArray(apps) ? apps : []) if (a.Name === APP_NAME) await papi(`/apps/${a.ID}`, 'DELETE');
  };

  await reloadGateway();
  await cleanupApp();
  await resetProductWebhooks(page);
  try {
    // The Subscribe section only exists for an approved product with webhooks enabled: use a temporary app and product setting.
    await openProductWebhooks(page);
    await enabledBox(page).check({ force: true });
    await eventsInput(page).fill(EVENT);
    await saveProduct(page);

    const alex = (await papi('/users')).find((u: any) => u.Email === 'alex.morgan@example.com');
    const product = (await papi('/products')).find((p: any) => p.Name === PRODUCT);
    const plan = (await papi('/plans')).find((p: any) => p.Name === 'Acme Standard Plan');
    const app = await papi('/apps', 'POST', { Name: APP_NAME, Description: 'Order events consumer', UserID: alex.ID });
    await papi(`/apps/${app.ID}/provision`, 'PUT', { ProductIDs: [product.ID], PlanID: plan.ID, CatalogueID: 1 });
    const req = (await papi('/access_requests')).find((r: any) => r.Client === APP_NAME);
    await papi(`/access_requests/${req.ID}/approve`, 'PUT');

    const live = await context.newPage();
    await loginPortalConsumer(live);
    await live.goto(`${portalEnv.portalUrl}/portal/private/apps/${app.ID}`);
    await live.waitForLoadState('networkidle');
    await live.setViewportSize({ width: 1440, height: 1800 });
    await live.getByText('Credential 1', { exact: true }).first().click();
    await live.waitForTimeout(1000);
    await live.getByRole('button', { name: 'Subscribe' }).or(live.getByText('Subscribe', { exact: true })).first().click();
    await live.waitForTimeout(1000);
    await live.locator('input[name="webhook-url"]').fill('https://orders.example.com/webhooks/portal');
    await live.locator('input[name="webhook-secret"]').fill('example-hmac-secret');
    await live.locator('input[name="webhook-event-types[]"]').first().check();
    await live.setViewportSize({ width: 1440, height: 900 });
    // app ID is a database sequence
    await live.evaluate(() => {
      const el = Array.from(document.querySelectorAll('body *')).find((e) => e.children.length === 0 && /^\d+$/.test((e.textContent || '').trim()) && /APP ID/i.test(e.parentElement?.parentElement?.textContent || ''));
      if (el) el.textContent = '1';
    });
    await portalShot(live, `${DIR}/subscribe-webhooks`);
  } finally {
    await cleanupApp();
    // The consumer login above replaced the shared admin session cookie.
    await loginPortalAdmin(page);
    await resetProductWebhooks(page);
  }
});
