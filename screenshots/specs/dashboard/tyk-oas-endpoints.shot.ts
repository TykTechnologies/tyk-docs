// Shared Tyk OAS API Designer screenshots. The middleware pages use them in the
// "Add an endpoint" step.
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasEndpoints } from '../../lib/designer';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('API with no endpoints', async ({ page }) => {
  await openOasEndpoints(page, 'acme-inventory');
  await shot(page, `${DIR}/tyk-oas-no-endpoints`, { highlight: page.getByRole('button', { name: 'Add Endpoint' }).first() });
});

test('Add endpoint dialog', async ({ page }) => {
  await openOasEndpoints(page, 'acme-inventory');
  await page.getByRole('button', { name: 'Add Endpoint' }).first().click();
  // The dialog moves to the centre after it opens.
  await page.waitForTimeout(1500);
  await page.getByText('Select Method').click();
  await page.locator('li').filter({ hasText: /^GET$/ }).click();
  await page.locator('input[name="path"]').fill('/items');
  await page.locator('input[name="meta.summary"]').fill('List items');
  await shot(page, `${DIR}/tyk-oas-add-endpoint`, { highlight: page.getByRole('button', { name: 'Add Endpoint' }).last() });
});

test('endpoint with no middleware', async ({ page }) => {
  await openOasEndpoints(page, 'acme-orders');
  const addMiddleware = page.getByRole('button', { name: 'Add Middleware' }).first();
  await addMiddleware.waitFor();
  await page.getByText('No response middleware yet').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/tyk-oas-no-middleware`, { highlight: addMiddleware });
});
