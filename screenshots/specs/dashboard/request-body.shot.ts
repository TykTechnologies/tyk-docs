// Screenshots for api-management/traffic-transformation/request-body.mdx
import { test, Page, Locator } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasEndpoints, scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import {
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  openClassicPluginList,
  addClassicPlugin,
  typeCode,
  hideMonacoScrollbars,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

const oasTemplate = `{
  "value1": "{{.value2}}",
  "value2": "{{.value1}}",
  "req-header": "{{._tyk_context.headers_X_Header}}",
  "req-param": "{{._tyk_context.request_data.param}}"
}`;

const oasTestInput = `{
  "value1": "world",
  "value2": "hello"
}`;

const classicTemplate = `{
  "value1": "{{.value2}}",
  "value2": "{{.value1}}",
  "transformed_list": [
    {{- range $index, $element := .value_list}}
    {{- if $index}},{{end}}
    "{{$element}}"
    {{- end}}
  ]
}`;

const classicTestInput = `{
  "value1": "hello",
  "value2": "world",
  "value_list": ["one", "two", "three"]
}`;

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function openOasRequestBody(page: Page): Promise<Locator> {
  await openOasEndpoints(page, 'acme-orders', { method: 'POST', path: '/orders' });
  const modal = await addOasMiddleware(page, 'Request body transform');
  // Select JSON as the Body Format.
  await modal
    .getByText('Body Format', { exact: true })
    .locator('xpath=following::*[contains(@class,"tyk-combobox") or self::input][1]')
    .click();
  await page.locator('li').filter({ hasText: /^JSON$/ }).first().click();
  const editor = modal.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, oasTemplate);
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  return modal;
}

test('Tyk OAS: Request body transform settings', async ({ page }) => {
  const modal = await openOasRequestBody(page);
  await shot(page, `${DIR}/tyk-oas-request-body-config`, {
    highlight: modal.getByRole('button', { name: 'Add Middleware' }),
  });
});

test('Tyk OAS: test the Request body transform', async ({ page }) => {
  const modal = await openOasRequestBody(page);
  // Turn on "Test with data" toggle.
  const toggleLabel = modal.getByText('Test with data', { exact: true });
  await toggleLabel.locator('xpath=following::input[@type="checkbox"][1]/..').click();
  const editors = modal.locator('.monaco-editor');
  await editors.nth(1).waitFor();
  await typeCode(page, editors.nth(1), oasTestInput);
  const runBtn = modal.getByRole('button', { name: /Run Tests?/i });
  await runBtn.click();
  // Wait for the rendered output (context variables evaluate to <no value> in the tester).
  await modal.getByText('<no value>', { exact: false }).first().waitFor({ timeout: 10000 });
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  // Hide async Monaco JSON schema warning squigglies so captures are deterministic.
  await page.addStyleTag({ content: '.monaco-editor .squiggly-warning { display: none !important; }' });
  await scrollToTop(modal.getByText('Body Transformation Template', { exact: true }), 90);
  await shot(page, `${DIR}/tyk-oas-request-body-test`, { highlight: runBtn });
});

// Also used by response-body.mdx.
test('Tyk Classic: select the Body transform plugin', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'POST');
  const option = await openClassicPluginList(page, 'Body transform');
  await shot(page, `${DIR}/classic-body-transform-select`, { highlight: option, inset: true });
});

async function openClassicRequestBody(page: Page): Promise<Locator> {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'POST');
  const panel = await addClassicPlugin(page, 'Body transform');
  await panel.getByText('Request', { exact: true }).first().click();
  const inputType = panel.locator('select').filter({ visible: true }).first();
  await inputType.selectOption({ label: 'JSON' });
  const editor = panel.locator('.monaco-editor').filter({ visible: true }).first();
  await editor.waitFor();
  await typeCode(page, editor, classicTemplate);
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  return panel;
}

test('Tyk Classic: Body transform plugin, Request tab', async ({ page }) => {
  const panel = await openClassicRequestBody(page);
  await scrollToTop(panel, 190);
  await shot(page, `${DIR}/classic-request-body-config`, {
    highlight: panel.getByText('Request', { exact: true }).first(),
  });
});

test('Tyk Classic: test the Body transform plugin', async ({ page }) => {
  const panel = await openClassicRequestBody(page);
  const editors = panel.locator('.monaco-editor').filter({ visible: true });
  await editors.nth(1).waitFor();
  await typeCode(page, editors.nth(1), classicTestInput);
  const testBtn = panel.getByRole('button', { name: 'Test', exact: true }).filter({ visible: true }).first();
  await testBtn.click();
  await editors.nth(2).getByText('"value1": "world"', { exact: false }).waitFor({ timeout: 10000 });
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  await scrollToTop(panel.getByText('Input', { exact: true }).filter({ visible: true }).first(), 100);
  await shot(page, `${DIR}/classic-request-body-test`, { highlight: testBtn });
});
