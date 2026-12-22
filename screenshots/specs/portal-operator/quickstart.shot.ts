// Screenshots for portal/operator/quickstart.mdx: the Portal at the end of the quickstart.
//
// This spec is not part of the daily refresh. It needs Tyk Operator, which the Portal stack does
// not have, so it lives outside specs/portal/. See "Tyk Operator quickstart screenshots" in README.md.
import { test, Page, Locator } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates } from '../../lib/portal-shot';
import { replaceText } from '../../lib/shot';

const DIR = 'portal/operator';

// The Portal names a Product '<namespace>/<name>-<first 8 hex of sha256("<namespace>/<name>")>'.
// This is the name for the quickstart resource default/payments.
const PRODUCT_NAME = 'default/payments-2241e442';

// Marks the nearest ancestor that is a whole card (about 300 to 420 px wide and taller than 200 px).
async function card(inner: Locator, page: Page): Promise<Locator> {
  await inner.evaluate((el) => {
    let n: HTMLElement | null = el as HTMLElement;
    while (n && n.parentElement) {
      const r = n.getBoundingClientRect();
      if (r.width >= 300 && r.width <= 420 && r.height >= 200) break;
      n = n.parentElement;
    }
    n?.setAttribute('data-docs-card', '1');
  });
  return page.locator('[data-docs-card]');
}

async function openAdmin(page: Page, p: string) {
  await page.goto(`${portalEnv.portalUrl}${p}`);
  await page.waitForLoadState('networkidle');
  await fixPortalDates(page.locator('body'));
}

test('Portal at the end of the Tyk Operator quickstart', async ({ page, browser }) => {
  await loginPortalAdmin(page);

  await openAdmin(page, '/admin/products');
  await portalShot(page, `${DIR}/quickstart-products`, { highlight: await card(page.getByText(PRODUCT_NAME), page) });

  await openAdmin(page, '/admin/plans');
  await portalShot(page, `${DIR}/quickstart-plans`, { highlight: await card(page.getByText('Bronze', { exact: true }), page) });

  // The first Catalogue ID that a new Portal gives is 3, after the two default Catalogues.
  await openAdmin(page, '/admin/catalogues');
  const row = page.locator('tr', { hasText: 'Partner Catalogue' });
  await replaceText(row.locator('td').first(), /^\s*\d+\s*$/, '3');
  await portalShot(page, `${DIR}/quickstart-catalogues`, { highlight: row.locator('td').nth(2), inset: true });

  // The live Portal without a login, as a developer sees it. This page never reaches network idle.
  const live = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-GB', timezoneId: 'UTC', colorScheme: 'light' })).newPage();
  await live.goto(`${portalEnv.portalUrl}/portal/catalogue-products`);
  await live.waitForTimeout(3000);
  await portalShot(live, `${DIR}/quickstart-live-portal`, { highlight: await card(live.getByText('Payments', { exact: true }), live) });
});
