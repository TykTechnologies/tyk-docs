// Screenshots for api-management/traffic-transformation/response-body.mdx
import { test, Page, Locator } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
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

async function cleanMonaco(page: Page) {
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  // Hide async Monaco JSON validation squigglies and minimap so Go templates look clean and deterministic.
  await page.addStyleTag({
    content:
      '.monaco-editor .squiggly-warning, .monaco-editor .squiggly-error { display: none !important; } .monaco-editor .minimap { visibility: hidden !important; }',
  });
}

async function openOasResponseBody(page: Page): Promise<Locator> {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  const modal = await addOasMiddleware(page, 'Response body transform');
  // Select JSON as the Body Format.
  await modal
    .getByText('Body Format', { exact: true })
    .locator('xpath=following::*[contains(@class,"tyk-combobox") or self::input][1]')
    .click();
  await page.locator('li').filter({ hasText: /^JSON$/ }).first().click();
  const editor = modal.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, oasTemplate);
  await cleanMonaco(page);
  return modal;
}

test('Tyk OAS: Response body transform settings', async ({ page }) => {
  const modal = await openOasResponseBody(page);
  await shot(page, `${DIR}/tyk-oas-response-body-config`, {
    highlight: modal.getByRole('button', { name: 'Add Middleware' }),
  });
});

test('Tyk OAS: test the Response body transform', async ({ page }) => {
  const modal = await openOasResponseBody(page);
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
  await cleanMonaco(page);
  await scrollToTop(modal.getByText('Body Transformation Template', { exact: true }), 90);
  await shot(page, `${DIR}/tyk-oas-response-body-test`, { highlight: runBtn });
});

async function openClassicResponseBody(page: Page): Promise<Locator> {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything', 'POST');
  const panel = await addClassicPlugin(page, 'Body transform');
  await panel.getByText('Response', { exact: true }).first().click();
  const inputType = panel.locator('select').filter({ visible: true }).first();
  await inputType.selectOption({ label: 'JSON' });
  const editor = panel.locator('.monaco-editor').filter({ visible: true }).first();
  await editor.waitFor();
  await typeCode(page, editor, classicTemplate);
  await cleanMonaco(page);
  return panel;
}

test('Tyk Classic: Body transform plugin, Response tab', async ({ page }) => {
  const panel = await openClassicResponseBody(page);
  await scrollToTop(panel, 190);
  await shot(page, `${DIR}/classic-response-body-config`, {
    highlight: panel.getByText('Response', { exact: true }).first(),
  });
});

test('Tyk Classic: test the Body transform plugin (Response)', async ({ page }) => {
  const panel = await openClassicResponseBody(page);
  const editors = panel.locator('.monaco-editor').filter({ visible: true });
  await editors.nth(1).waitFor();
  await typeCode(page, editors.nth(1), classicTestInput);
  const testBtn = panel.getByRole('button', { name: 'Test', exact: true }).filter({ visible: true }).first();
  await testBtn.click();
  await editors.nth(2).getByText('"value1": "world"', { exact: false }).waitFor({ timeout: 10000 });
  await cleanMonaco(page);
  await scrollToTop(panel.getByText('Input', { exact: true }).filter({ visible: true }).first(), 100);
  await shot(page, `${DIR}/classic-response-body-test`, { highlight: testBtn });
});
