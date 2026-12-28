// Screenshots for planning-for-production/ensure-high-availability/enforced-timeouts.mdx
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

test('Tyk OAS: Enforce timeout settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Enforce timeout');
  const field = await fillOas(modal);
  await shot(page, `${DIR}/tyk-oas-enforce-timeout-config`, { highlight: field });
});

test('Tyk Classic: Enforced timeout settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'GET');
  const panel = await addClassicPlugin(page, 'Enforced timeout');
  await fillClassic(panel);
  await shot(page, `${DIR}/classic-enforce-timeout-config`, { highlight: panel });
});

async function fillOas(modal: Locator) {
  const input = modal.locator('input').first();
  await setValue(input, '3');
  return input;
}

async function fillClassic(panel: Locator) {
  await panel.locator('input').first().fill('3');
}
