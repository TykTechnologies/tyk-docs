// Screenshots for api-management/response-caching.mdx
import { test, Page } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import {
  openClassicApi,
  openOasEndpoint,
  addOasMiddleware,
  setValue,
  openClassicPluginList,
  addClassicPlugin,
  addClassicEndpoint,
} from '../../lib/middleware-designer';

const DIR = 'dashboard/caching';
const CLASSIC_PATH = '/pets/{id}/photos';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk Classic: Cache Options', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Advanced Options');
  const heading = page.getByText('Cache Options', { exact: true }).first();
  const section = page.locator('.tyk-panel').filter({ has: heading }).filter({ has: page.getByText('Global cache') }).last();
  await section.getByText('Enable caching', { exact: true }).click();
  const numbers = section.locator('input[type="number"]:visible');
  await numbers.nth(0).fill('60');
  await numbers.nth(1).fill('200');
  await section.getByRole('button', { name: 'Add' }).first().click();
  await numbers.nth(1).fill('');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await scrollToTop(section, 180);
  await shot(page, `${DIR}/classic-cache-options`, { highlight: section });
});

test('Tyk OAS: Cache middleware settings', async ({ page }) => {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  const dialog = await addOasMiddleware(page, 'Cache');
  await dialog.locator('input:visible').first().waitFor();
  await setValue(dialog.locator('input:visible').first(), '60');
  // Select HTTP response codes so the screenshot shows the removable tags.
  await dialog.getByPlaceholder('eg. 200').click();
  await page.getByText('200 OK', { exact: true }).click();
  await page.getByText('201 Created', { exact: true }).click();
  await dialog.getByText('Cache Timeout', { exact: true }).click();
  await shot(page, `${DIR}/tyk-oas-cache-config`);
});

async function cacheOption(page: Page, plugin: string) {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await addClassicEndpoint(page, CLASSIC_PATH);
  return openClassicPluginList(page, plugin, 'Cache');
}

test('Tyk Classic: select the Cache plugin', async ({ page }) => {
  await cacheOption(page, 'Cache');
  await shot(page, `${DIR}/classic-cache-select`, {
    highlight: page.locator('.tyk-combobox2__combobox-list li').filter({ hasText: /^Cache$/ }).first(),
    inset: true,
  });
});

test('Tyk Classic: select the Advanced Cache plugin', async ({ page }) => {
  const option = await cacheOption(page, 'Advanced Cache');
  await shot(page, `${DIR}/classic-advanced-cache-select`, { highlight: option, inset: true });
});

test('Tyk Classic: Advanced Cache settings', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await addClassicEndpoint(page, CLASSIC_PATH);
  const panel = await addClassicPlugin(page, 'Advanced Cache');
  const fields = panel.locator('input:visible');
  await fields.nth(0).fill('30');
  await fields.nth(1).fill('200');
  await panel.getByRole('button', { name: 'Add' }).first().click();
  await fields.nth(1).fill('');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const endpointHeader = page.getByText(`: /acme-petstore${CLASSIC_PATH}`).first();
  await scrollToTop(endpointHeader, 190);
  await shot(page, `${DIR}/classic-advanced-cache-config`, { highlight: panel });
});
