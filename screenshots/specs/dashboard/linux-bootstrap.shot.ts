// Screenshots for tyk-self-managed/install/linux.mdx
import { test, expect } from '@playwright/test';
import { env } from '../../lib/env';
import { shot } from '../../lib/shot';

const DIR = 'dashboard/users';

test('Dashboard initial bootstrap screen', async ({ page }) => {
  // The running stack is already seeded, so GET /bootstrap redirects (302) to /.
  // Dashboard still serves its embedded bootstrap template at /_bootstrap.html;
  // fetch the live template from the running container and strip the Go {{ if .Fail }}
  // error block so the screen matches an unbootstrapped first visit without mutating the stack.
  await page.route('**/bootstrap', async (route) => {
    const res = await route.fetch({ url: `${env.dashboardUrl}/_bootstrap.html` });
    expect(res.ok()).toBeTruthy();
    const html = (await res.text()).replace(/\{\{\s*if\s+\.Fail\s*\}\}[\s\S]*?\{\{\s*end\s*\}\}/g, '');
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: html,
    });
  });

  await page.goto(`${env.dashboardUrl}/bootstrap`, { waitUntil: 'networkidle' });
  await page.locator('#owner_name').waitFor({ state: 'visible' });
  await page.locator('#bootstrap').waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);

  await shot(page, `${DIR}/dashboard-bootstrap`);
});
