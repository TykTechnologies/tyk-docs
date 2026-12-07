// Shared steps for the request and response header transform pages.
import { Page, Locator } from '@playwright/test';
import { env } from './env';
import { openClassicApi, openOasEndpoint, addOasMiddleware, setValue } from './middleware-designer';

export const header = { add: { name: 'X-Request-Source', value: 'acme-gateway' }, remove: 'X-Internal-Debug' };

// Settings tab of the Tyk OAS API in edit mode, with one header transform switched on.
export async function oasApiLevelHeaders(page: Page, toggleLabel: string): Promise<Locator> {
  await page.goto(`${env.dashboardUrl}/apis/oas/acme-orders`);
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
  const toggle = page.getByText(toggleLabel, { exact: true }).locator('xpath=..');
  await toggle.locator('.tyk-toggle__item label').click();
  await page.getByRole('button', { name: 'New Header' }).first().waitFor();
  const card = page
    .locator('div')
    .filter({ has: page.getByText(toggleLabel, { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'New Header' }) })
    .last();
  await fillOasHeaders(card);
  await card.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -10));
  return card;
}

// Adds one header to the "Add" list and one to the "Remove" list.
export async function fillOasHeaders(scope: Locator) {
  const newHeader = scope.getByRole('button', { name: 'New Header' });
  await newHeader.nth(0).click();
  await newHeader.nth(1).click();
  const names = scope.locator('input[placeholder="Enter header name"]');
  await setValue(names.nth(0), header.add.name);
  await setValue(scope.locator('input[placeholder="Enter header value"]').first(), header.add.value);
  await setValue(names.nth(1), header.remove);
  await scope.page().evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

// The settings dialog of a header transform middleware on GET /orders.
export async function oasEndpointHeaders(page: Page, middleware: string): Promise<Locator> {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  const dialog = await addOasMiddleware(page, middleware);
  await dialog.getByRole('button', { name: 'New Header' }).first().waitFor();
  await fillOasHeaders(dialog);
  return dialog;
}

// Fills the "Delete this header" and "Add this header" fields of a Tyk Classic
// header editor and selects Add, so that the lists show the headers.
export async function fillClassicHeaders(scope: Locator) {
  // The fields are, in order: header to delete, header to add, value to add.
  const fields = scope.locator('input.form-control:visible');
  await fields.nth(0).fill(header.remove);
  await scope.getByRole('button', { name: 'Add' }).filter({ visible: true }).nth(0).click();
  await fields.nth(1).fill(header.add.name);
  await fields.nth(2).fill(header.add.value);
  await scope.getByRole('button', { name: 'Add' }).filter({ visible: true }).nth(1).click();
  await scope.page().evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

// Global Version Settings of the Tyk Classic API, on the Request Headers or Response Headers tab.
export async function classicGlobalHeaders(page: Page, tab: 'Request Headers' | 'Response Headers'): Promise<Locator> {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await page.getByText('GLOBAL VERSION SETTINGS').click();
  await page.getByText(tab, { exact: true }).first().click();
  const panel = page
    .locator('.tyk-panel')
    .filter({ has: page.getByText('GLOBAL VERSION SETTINGS') })
    .filter({ has: page.getByText('Delete this header') })
    .last();
  await fillClassicHeaders(panel);
  await page.evaluate(() => window.scrollTo(0, 0));
  return panel;
}

// A new endpoint with the Modify headers plugin, on the Request or Response tab.
export async function classicEndpointHeaders(page: Page, tab: 'Request' | 'Response'): Promise<Locator> {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await page.getByText('Add Endpoint').first().click();
  await page.locator('input[placeholder="/widgets/{id}"]').last().fill('/pets/{id}/photos');
  await page.getByText('Select plugin').last().click();
  await page.locator('.tyk-combobox2__combobox-dropdown input').fill('Modify');
  await page.locator('.tyk-combobox2__combobox-list li').filter({ hasText: 'Modify headers' }).first().click();
  await page.keyboard.press('Escape');
  const panel = page.locator('.tyk-panel').filter({ has: page.locator('panel-header', { hasText: 'Modify headers' }) }).last();
  await panel.locator('panel-header').click();
  await panel.getByText(tab, { exact: true }).first().click();
  await fillClassicHeaders(panel);
  // Show the endpoint row above the plugin settings.
  await page.getByText(': /acme-petstore/pets/{id}/photos').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -140));
  return panel;
}

// The Plugins list of a new endpoint, filtered to Modify headers.
export async function classicModifyHeadersOption(page: Page): Promise<Locator> {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await page.getByText('Add Endpoint').first().click();
  await page.locator('input[placeholder="/widgets/{id}"]').last().fill('/pets/{id}/photos');
  await page.getByText('Select plugin').last().click();
  await page.locator('.tyk-combobox2__combobox-dropdown input').fill('Modify');
  const option = page.locator('.tyk-combobox2__combobox-list li').filter({ hasText: 'Modify headers' }).first();
  await option.waitFor();
  return option;
}
