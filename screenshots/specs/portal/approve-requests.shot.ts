// Screenshots for tyk-stack/tyk-developer-portal/enterprise-developer-portal/api-access/approve-requests.mdx
import { test } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot } from '../../lib/portal-shot';

const DIR = 'portal/approve-requests';

test('auto approve access request on a plan', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/plans`);
  await page.waitForLoadState('networkidle');
  await page.getByText('Acme Standard Plan').first().click();
  await page.waitForLoadState('networkidle');

  // Tick the box but never save, so the seeded plan stays unchanged.
  const label = page.locator('label', { hasText: 'Auto approve access request' }).first();
  await label.scrollIntoViewIfNeeded();
  await label.locator('input[type="checkbox"]').check({ force: true }).catch(async () => { await label.click(); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await label.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await portalShot(page, `${DIR}/auto-approve-requests`, { highlight: label.locator('xpath=ancestor::*[contains(.,"leave it unchecked")][1]'), inset: true });
});
