// Screenshots for api-management/traffic-transformation/allow-list.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  addClassicPlugin,
  setValue,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Allow list added to the endpoint', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  await addOasMiddleware(page, 'Allow list');
  await shot(page, `${DIR}/tyk-oas-allow-list-added`, { highlight: page.getByRole('button', { name: 'Edit', exact: true }).last() });
});

test('Tyk OAS: Allow list settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  await addOasMiddleware(page, 'Allow list');
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  const modal = page.locator('.tyk-modal.opened');
  await modal.getByText('Ignore Case').click();
  await shot(page, `${DIR}/tyk-oas-allow-list-config`, { highlight: modal.getByText('Case sensitivity').locator('xpath=..') });
});

test('Tyk Classic: Allow list settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const panel = await addClassicPlugin(page, 'Allow list');
  await panel.getByText('Ignore Case').click();
  await shot(page, `${DIR}/classic-allow-list-config`, { highlight: panel });
});
