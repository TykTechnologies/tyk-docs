// Screenshots for api-management/traffic-transformation/virtual-endpoints.mdx
import { test, Page } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  openClassicPluginList,
  addClassicPlugin,
  typeCode,
  setValue,
  virtualEndpointCode,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Virtual endpoint settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Virtual endpoint');
  const editor = modal.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, virtualEndpointCode);
  await setValue(modal.locator('input[name="functionName"]'), 'myVirtualHandler');
  await shot(page, `${DIR}/tyk-oas-virtual-endpoint-config`, { highlight: modal.getByRole('button', { name: 'Add Middleware' }) });
});

test('Tyk Classic: select the Virtual endpoint plugin', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const option = await openClassicPluginList(page, 'Virtual endpoint');
  await shot(page, `${DIR}/classic-virtual-endpoint-select`, { highlight: option, inset: true });
});

async function classicSettings(page: Page, source: 'File' | 'Inline') {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const panel = await addClassicPlugin(page, 'Virtual endpoint');
  await panel.locator('input').first().fill('myVirtualHandler');
  await panel.locator('select').first().selectOption({ label: source });
  await scrollToTop(panel, 80);
  return panel;
}

test('Tyk Classic: Virtual endpoint from a file', async ({ page }) => {
  const panel = await classicSettings(page, 'File');
  await panel.locator('input').last().fill('/opt/tyk-gateway/middleware/virtual-endpoint.js');
  await shot(page, `${DIR}/classic-virtual-endpoint-file`, { highlight: panel.locator('select').first() });
});

test('Tyk Classic: Virtual endpoint with inline code', async ({ page }) => {
  const panel = await classicSettings(page, 'Inline');
  const editor = panel.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, virtualEndpointCode);
  await scrollToTop(panel, 80);
  await shot(page, `${DIR}/classic-virtual-endpoint-inline`, { highlight: panel.locator('select').first() });
});
