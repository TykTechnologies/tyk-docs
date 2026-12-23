// Screenshots for api-management/plugins/overview.mdx
import { test } from '@playwright/test';
import { login, shot, replaceText } from '../../lib/shot';
import { env, placeholders } from '../../lib/env';
import { openOasSettings, scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import { openClassicApi, setValue, hideMonacoScrollbars } from '../../lib/middleware-designer';

const DIR = 'dashboard/plugins';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Plugin driver options', async ({ page }) => {
  await openOasSettings(page, 'acme-orders');
  const heading = page.getByText('Plugin configuration', { exact: true }).first();
  await heading.waitFor();
  await scrollToTop(heading, 210);
  const trigger = page.getByText('Select the plugin driver', { exact: true }).first();
  await trigger.click();
  const goOption = page.getByText('Go Plugin', { exact: true }).first();
  await goOption.waitFor();
  const menu = goOption.locator('xpath=ancestor::*[.//*[text()="Python"]][1]');
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/oas-plugin-driver-options`, { highlight: menu, inset: true });
});

test('Tyk OAS: Pre plugin configuration', async ({ page }) => {
  await openOasSettings(page, 'acme-orders');
  const preHeading = page.getByText('Pre plugin', { exact: true }).first();
  await preHeading.waitFor();
  await scrollToTop(preHeading, 200);
  const addBtn = preHeading.locator('xpath=following::button[1]');
  await addBtn.click();
  const fnInput = page.getByPlaceholder('Function name').first();
  await fnInput.waitFor();
  await setValue(fnInput, 'pre-plugin');
  const pathInput = page.getByText('Path', { exact: true }).first().locator('xpath=following::input[1]');
  await setValue(pathInput, '/path/to/plugin1.so');
  const preCard = preHeading.locator('xpath=ancestor::div[.//input[@placeholder="Function name"]][1]');
  await scrollToTop(preHeading, 200);
  await shot(page, `${DIR}/oas-plugin-config`, { highlight: preCard, inset: true });
});

test('Tyk OAS: Plugin bundle configuration', async ({ page }) => {
  await openOasSettings(page, 'acme-orders');
  const configHeading = page.getByText('Plugin configuration', { exact: true }).first();
  const bundleHeading = page.getByText('Plugin bundle', { exact: true }).first();
  await bundleHeading.waitFor();
  await scrollToTop(configHeading, 190);
  const toggle = bundleHeading.locator('xpath=following::*[contains(@class,"toggle") or self::label or @role="switch"][1]');
  await toggle.click();
  const bundleLabel = page.getByText('Bundle filename(s)', { exact: true }).first();
  await bundleLabel.waitFor();
  const bundleInput = bundleLabel.locator('xpath=following::input[1]');
  await setValue(bundleInput, 'plugin.zip');
  const bundleCard = bundleHeading.locator('xpath=ancestor::div[.//*[text()="Bundle filename(s)"]][1]');
  await scrollToTop(configHeading, 190);
  await shot(page, `${DIR}/oas-plugin-bundle-config`, { highlight: bundleCard, inset: true });
});

test('Tyk Classic: Actions menu with View raw definition', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Core Settings');
  await page.getByRole('button', { name: 'Actions' }).click();
  const item = page.getByText('View raw definition');
  await item.waitFor();
  await shot(page, `${DIR}/classic-plugin-options`, { highlight: item, inset: true });
});

test('Tyk Classic: Raw API Definition editor at custom_middleware', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Core Settings');
  await page.getByRole('button', { name: 'Actions' }).click();
  await page.getByText('View raw definition').click();
  const editor = page.locator('.monaco-editor').filter({ visible: true }).first();
  await editor.waitFor();
  // The Actions menu stays open over the editor, so close it first.
  await page.getByRole('button', { name: 'Actions' }).click();
  await editor.locator('.view-lines').click({ position: { x: 600, y: 300 }, force: true });
  await page.keyboard.press('ControlOrMeta+F');
  await page.keyboard.type('"custom_middleware"');
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.addStyleTag({ content: '.monaco-editor .minimap { visibility: hidden !important; }' });
  await hideMonacoScrollbars(page);
  await hideEditorScrollbars(page);
  await replaceText(editor, env.orgId, placeholders.orgId);
  await replaceText(editor, /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/, '2026-12-01T09:00:00Z');
  await shot(page, `${DIR}/classic-plugin-raw-definition`);
});
