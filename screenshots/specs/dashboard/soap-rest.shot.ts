// Screenshots for advanced-configuration/transform-traffic/soap-rest.mdx
import { test, Page, Locator } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { env } from '../../lib/env';
import { login, shot, replaceText } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import { openClassicApi, typeCode, setValue } from '../../lib/middleware-designer';
import { numberConversion } from '../../lib/seed';

const DIR = 'dashboard/soap-to-rest';
const wsdl = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'numberconversion.wsdl'), 'utf8');

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('import the WSDL', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  await page.getByText('WSDL/XML', { exact: true }).click();
  // The page builds a new editor for the WSDL import type.
  await page.waitForTimeout(1000);
  const editor = page.locator('.monaco-editor').filter({ visible: true }).first();
  await editor.locator('.view-lines').waitFor();
  await typeCode(page, editor, wsdl);
  const upstream = page.getByText('Upstream URL', { exact: true }).locator('xpath=following::input[1]');
  await setValue(upstream, 'https://www.dataaccess.com/webservicesserver/numberconversion.wso');
  await scrollToTop(page.getByText('Import Type', { exact: true }), 160);
  // The API is not imported, so the stack stays the same between runs.
  await shot(page, `${DIR}/import-wsdl`, {
    highlight: page.getByText('WSDL/XML', { exact: true }).locator('xpath=ancestor::*[.//input[@type="radio"]][1]'),
  });
});

test('NumberConversion in the API list', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis');
  await page.locator('input[placeholder="Search by name"]').fill(numberConversion.name);
  await page.keyboard.press('Enter');
  // Wait until the search has removed the other APIs from the list.
  await page.getByText('Globex Echo API', { exact: true }).waitFor({ state: 'detached' });
  const row = page
    .getByText(numberConversion.name, { exact: true })
    .locator('xpath=ancestor::*[.//button[contains(., "Actions")]][1]');
  await row.waitFor();
  // The creation date changes on every stack.
  await replaceText(row, /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/, '30/11/2026 09:00:00');
  await shot(page, `${DIR}/numberconversion-api`, { highlight: row, inset: true });
});

async function openEndpoint(page: Page, name: string): Promise<Locator> {
  await openClassicApi(page, numberConversion.id, 'Endpoint Designer');
  const header = page.locator('panel-header').filter({ hasText: name }).first();
  await header.click();
  return header.locator('xpath=ancestor::*[contains(@class,"tyk-panel")][1]');
}

test('NumberConversion endpoints', async ({ page }) => {
  await openClassicApi(page, numberConversion.id, 'Endpoint Designer');
  const header = page.locator('panel-header').filter({ hasText: 'NumberToWords' }).first();
  await header.waitFor();
  await shot(page, `${DIR}/numberconversion-endpoints`, { highlight: header });
});

async function addPlugin(page: Page, endpoint: Locator, plugin: string): Promise<Locator> {
  await endpoint.locator('.tyk-combobox2').first().click();
  await page.locator('.tyk-combobox2__combobox-dropdown input').fill(plugin);
  await page.locator('.tyk-combobox2__combobox-list li').filter({ hasText: plugin }).first().click();
  await page.keyboard.press('Escape');
  const panel = endpoint.locator('.tyk-panel').filter({ has: page.locator('panel-header', { hasText: plugin }) }).last();
  await panel.locator('panel-header').click();
  await page.waitForTimeout(300);
  return panel;
}

test('Body transform response input type', async ({ page }) => {
  const endpoint = await openEndpoint(page, 'NumberToWords');
  const panel = await addPlugin(page, endpoint, 'Body transform');
  await panel.getByText('Response', { exact: true }).first().click();
  const inputType = panel.locator('select').filter({ visible: true }).first();
  await inputType.selectOption({ label: 'XML' });
  await scrollToTop(panel, 160);
  await shot(page, `${DIR}/body-transform-response-input`, { highlight: inputType });
});

async function addHeader(page: Page, panel: Locator, tab: 'Request' | 'Response', value: string) {
  await panel.getByText(tab, { exact: true }).first().click();
  const pane = panel.locator('.tab-pane.active, [role=tabpanel]').filter({ visible: true }).first();
  const inputs = pane.locator('input[type=text], input:not([type])').filter({ visible: true });
  // The first field is "Delete this header". The next two are "Add this header".
  await inputs.nth(1).fill('content-type');
  await inputs.nth(2).fill(value);
  await pane.getByRole('button', { name: 'Add' }).nth(1).click();
  return pane;
}

test('Modify headers: request header', async ({ page }) => {
  const endpoint = await openEndpoint(page, 'NumberToWords');
  const panel = await addPlugin(page, endpoint, 'Modify headers');
  const pane = await addHeader(page, panel, 'Request', 'text/xml');
  await scrollToTop(panel, 160);
  await shot(page, `${DIR}/modify-headers-request`, { highlight: pane });
});

test('Modify headers: response header', async ({ page }) => {
  const endpoint = await openEndpoint(page, 'NumberToWords');
  const panel = await addPlugin(page, endpoint, 'Modify headers');
  const pane = await addHeader(page, panel, 'Response', 'application/json');
  await scrollToTop(panel, 160);
  await shot(page, `${DIR}/modify-headers-response`, { highlight: pane });
});
