// Screenshots for api-management/plugins/plugin-types.mdx (per-endpoint custom plugins)
import { test } from '@playwright/test';
import { login, shot, replaceText } from '../../lib/shot';
import { env, placeholders } from '../../lib/env';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  openClassicPluginList,
  setValue,
  hideMonacoScrollbars,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Go post-plugin settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Go post-plugin');
  await setValue(modal.locator('input').nth(0), 'myUniqueFunctionName');
  await setValue(modal.locator('input').nth(1), '/middleware/myPlugin.so');
  await shot(page, `${DIR}/tyk-oas-go-post-plugin-config`, { highlight: modal.getByRole('button', { name: 'Add Middleware' }) });
});

test('Tyk Classic: select the Go Plugin plugin', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const option = await openClassicPluginList(page, 'Go Plugin', 'Go');
  await shot(page, `${DIR}/classic-go-plugin-select`, { highlight: option, inset: true });
});

test('Tyk Classic: find go_plugin in the raw API definition', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  await (await openClassicPluginList(page, 'Go Plugin', 'Go')).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Actions' }).click();
  await page.getByText('View raw definition').click();
  const editor = page.locator('.monaco-editor').filter({ visible: true }).first();
  // The Actions menu stays open over the editor, so close it first.
  await page.getByRole('button', { name: 'Actions' }).click();
  await editor.locator('.view-lines').click({ position: { x: 600, y: 300 }, force: true });
  await page.keyboard.press('ControlOrMeta+F');
  await page.keyboard.type('"go_plugin"');
  await page.waitForTimeout(500);
  const find = editor.locator('.find-widget');
  // The minimap draws the whole definition, including timestamps that change on every stack.
  await page.addStyleTag({ content: '.monaco-editor .minimap { visibility: hidden !important; }' });
  await hideMonacoScrollbars(page);
  await replaceText(editor, env.orgId, placeholders.orgId);
  await shot(page, `${DIR}/classic-go-plugin-raw`, { highlight: find, inset: true });
});
