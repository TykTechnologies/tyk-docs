// Screenshots for api-management/traffic-transformation/request-size-limits.mdx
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

test('Tyk OAS: Request size limit settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Request size limit');
  const field = await fillOas(modal);
  await shot(page, `${DIR}/tyk-oas-request-size-limit-config`, { highlight: field });
});

test('Tyk Classic: Request size limit settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'POST');
  const panel = await addClassicPlugin(page, 'Request size limit');
  await fillClassic(panel);
  await shot(page, `${DIR}/classic-request-size-limit-config`, { highlight: panel });
});

async function fillOas(modal: Locator) {
  const input = modal.locator('input').first();
  await setValue(input, '100');
  return input;
}

async function fillClassic(panel: Locator) {
  await panel.locator('input').first().fill('100');
}
