// Screenshots for planning-for-production/ensure-high-availability/circuit-breakers.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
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

test('Tyk OAS: Circuit breaker settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Circuit breaker');
  const inputs = modal.locator('input[type="number"], input[type="text"]');
  await inputs.first().waitFor();
  await setValue(inputs.nth(0), '0.5');
  await setValue(inputs.nth(1), '10');
  await setValue(inputs.nth(2), '60');
  const halfOpen = modal.locator('input[name="halfOpenStateEnabled"]');
  if (!(await halfOpen.isChecked())) {
    await halfOpen.locator('xpath=..').click();
  }
  await shot(page, `${DIR}/tyk-oas-circuit-breaker-config`);
});

test('Tyk Classic: Circuit breaker settings', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'GET');
  const panel = await addClassicPlugin(page, 'Circuit breaker');
  const inputs = panel.locator('input:visible');
  await inputs.nth(0).fill('0.5');
  await inputs.nth(1).fill('10');
  await inputs.nth(2).fill('60');
  await shot(page, `${DIR}/classic-circuit-breaker-config`, { highlight: panel });
});

test('Tyk Classic: Circuit breaker webhook event', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Advanced Options');
  const heading = page.getByText('Webhooks', { exact: true }).first();
  await heading.waitFor();
  const section = page.locator('.tyk-panel').filter({ has: heading }).last();
  await section.locator('select').first().selectOption({ label: 'Circuit breaker tripped' });
  await scrollToTop(heading, 180);
  await shot(page, `${DIR}/classic-circuit-breaker-webhook`, { highlight: section });
});
