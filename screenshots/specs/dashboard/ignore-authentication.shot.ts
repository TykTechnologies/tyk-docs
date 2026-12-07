// Screenshots for api-management/traffic-transformation/ignore-authentication.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  addClassicPlugin,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Ignore authentication added to the endpoint', async ({ page }) => {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  await addOasMiddleware(page, 'Ignore authentication');
  await shot(page, `${DIR}/tyk-oas-ignore-auth-added`, { highlight: page.getByRole('button', { name: 'Edit', exact: true }).last() });
});

test('Tyk OAS: Ignore authentication settings', async ({ page }) => {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  await addOasMiddleware(page, 'Ignore authentication');
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  const modal = page.locator('.tyk-modal.opened');
  await modal.getByText('Ignore Case').click();
  await shot(page, `${DIR}/tyk-oas-ignore-auth-config`, { highlight: modal.getByText('Case sensitivity').locator('xpath=..') });
});

test('Tyk Classic: Ignore settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const panel = await addClassicPlugin(page, 'Ignore');
  await panel.getByText('Ignore Case').click();
  await shot(page, `${DIR}/classic-ignore-auth-config`, { highlight: panel });
});
