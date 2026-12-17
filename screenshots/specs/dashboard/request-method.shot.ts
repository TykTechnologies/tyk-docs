// Screenshots for api-management/traffic-transformation/request-method.mdx
import { test, Locator } from '@playwright/test';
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

test('Tyk OAS: Method transform settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Method transform');
  const field = await fillOas(modal);
  await shot(page, `${DIR}/tyk-oas-method-transform-config`, { highlight: field });
});

test('Tyk Classic: Method transform settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'GET');
  const panel = await addClassicPlugin(page, 'Method transform');
  await fillClassic(panel);
  await shot(page, `${DIR}/classic-method-transform-config`, { highlight: panel });
});

async function fillOas(modal: Locator) {
  await modal.getByText('Select HTTP method').click();
  await modal.page().locator('li').filter({ hasText: /^POST$/ }).click();
  return modal.getByText('Method to be used in upstream request').locator('xpath=../..');
}

async function fillClassic(panel: Locator) {
  await panel.locator('select').first().selectOption('POST');
}
