// Helpers for the middleware settings in the Tyk OAS and Tyk Classic API Designers. The seeded APIs are in lib/seed.ts.
import { Page, Locator } from '@playwright/test';
import { env } from './env';

// Opens a tab of a Tyk Classic API, for example "Endpoint Designer". Nothing is saved.
export async function openClassicApi(page: Page, apiId: string, tab = 'Core Settings') {
  await page.goto(`${env.dashboardUrl}/apis/designer/${apiId}`);
  await page.getByRole('button', { name: 'Update' }).first().waitFor();
  await page.getByText(tab, { exact: true }).first().click();
}

// Adds an endpoint in the Endpoint Designer.
export async function addClassicEndpoint(page: Page, path: string, method = 'GET') {
  await page.getByText('Add Endpoint').first().click();
  await page.locator('input[placeholder="/widgets/{id}"]').last().fill(path);
  if (method !== 'GET') await page.locator('select').filter({ hasText: 'PATCH' }).last().selectOption(method);
}

// Opens the Plugins list of the last endpoint, filters it and returns the option.
export async function openClassicPluginList(page: Page, plugin: string, filter = plugin): Promise<Locator> {
  await page.getByText('Select plugin').last().click();
  await page.locator('.tyk-combobox2__combobox-dropdown input').fill(filter);
  const option = page.locator('.tyk-combobox2__combobox-list li').filter({ hasText: plugin }).first();
  await option.waitFor();
  return option;
}

// Selects a plugin for the last endpoint, expands its settings and returns the panel.
export async function addClassicPlugin(page: Page, plugin: string): Promise<Locator> {
  await (await openClassicPluginList(page, plugin)).click();
  await page.keyboard.press('Escape');
  const panel = page.locator('.tyk-panel').filter({ has: page.locator('panel-header', { hasText: plugin }) }).last();
  await panel.locator('panel-header').click();
  await page.waitForTimeout(300);
  return panel;
}

// Opens the Endpoints tab of a Tyk OAS API in edit mode and selects an endpoint.
export async function openOasEndpoint(page: Page, apiId: string, path: string) {
  await page.goto(`${env.dashboardUrl}/apis/oas/${apiId}`);
  await page.getByText('Endpoints', { exact: true }).click();
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
  await page.getByText(path, { exact: true }).first().click();
  await page.getByRole('button', { name: 'Add Middleware' }).first().waitFor();
}

// Opens the Add Middleware screen and returns the card of a middleware. Some
// rows scroll sideways, so the card is scrolled into view.
export async function oasMiddlewareCard(page: Page, card: string): Promise<Locator> {
  await page.getByRole('button', { name: 'Add Middleware' }).first().click();
  const btn = page
    .locator('.tyk-modal.opened button.middleware-item')
    .filter({ has: page.locator('.middleware-item__title', { hasText: new RegExp(`^${card}$`) }) })
    .first();
  await btn.waitFor({ state: 'attached' });
  await btn.scrollIntoViewIfNeeded();
  return btn;
}

// Selects a middleware on the Add Middleware screen. Middleware that has
// settings opens them in a dialog, which this function returns.
export async function addOasMiddleware(page: Page, card: string): Promise<Locator> {
  await (await oasMiddlewareCard(page, card)).click();
  await page.locator('.tyk-modal.opened .tyk-modal__footer button, .tyk-modal.opened button.tyk-button--primary').last().click();
  return page.locator('.tyk-modal.opened');
}

// Replaces the code in a Monaco code editor. The code is pasted from the
// clipboard, because typed text gets auto-indent and auto-closing brackets.
export async function typeCode(page: Page, editor: Locator, code: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: env.dashboardUrl });
  await page.evaluate((text) => navigator.clipboard.writeText(text), code);
  await editor.locator('.view-lines').click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('ControlOrMeta+V');
  // Move to the first line, so the editor shows the start of the code. The
  // paste can finish after the key press, so try again until line 1 shows.
  const firstLine = editor.locator('.line-numbers').getByText('1', { exact: true });
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(200);
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home');
    await page.waitForTimeout(200);
    if (await firstLine.isVisible()) break;
  }
  await hideMonacoScrollbars(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

export const virtualEndpointCode = `function myVirtualHandler(request, session, config) {
  var responseObject = {
    Body: "THIS IS A VIRTUAL RESPONSE",
    Headers: { "x-example": "virtual" },
    Code: 200
  };
  return TykJsResponse(responseObject, session.meta_data);
}`;

// Sets the value of a React input without focus. In Tyk Dashboard 5.16 some
// middleware dialogs show "is required" on blur even when the field has a value.
export async function setValue(input: Locator, value: string) {
  await input.evaluate((el: HTMLInputElement, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

// Monaco shows its scrollbar sliders for a short time after a change, so some
// captures have them and some do not. Hides them in every capture.
export async function hideMonacoScrollbars(page: Page) {
  await page.addStyleTag({ content: '.monaco-editor .scrollbar .slider { visibility: hidden !important; }' });
}
