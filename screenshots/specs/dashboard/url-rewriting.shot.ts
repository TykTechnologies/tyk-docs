// Screenshots for transform-traffic/url-rewriting.mdx
import { test, expect, Page, Locator } from '@playwright/test';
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

const BASIC_PATTERN = '/(\\w+)/(\\w+)';
const BASIC_REWRITE_TO = 'books-service/$1/$2';
const ADV_REWRITE_TO = 'regional-books-service/$tyk_context.trigger-0-region-0/$1/$2';

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function openOasUrlRewrite(page: Page): Promise<Locator> {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'URL rewrite');
  await modal.locator('input[name="pattern"]').waitFor();
  await setValue(modal.locator('input[name="pattern"]'), BASIC_PATTERN);
  await setValue(modal.locator('input[name="rewriteTo"]'), BASIC_REWRITE_TO);
  return modal;
}

test('Tyk OAS: URL rewrite basic trigger', async ({ page }) => {
  const modal = await openOasUrlRewrite(page);
  await shot(page, `${DIR}/tyk-oas-url-rewrite-basic`, {
    highlight: modal.getByRole('button', { name: 'Add Middleware' }),
  });
});

test('Tyk OAS: URL rewrite advanced triggers', async ({ page }) => {
  const modal = await openOasUrlRewrite(page);
  await modal.getByRole('button', { name: 'Add Trigger' }).click();

  // Select Condition = ALL.
  await modal.getByText('Select Condition', { exact: true }).click();
  await page.locator('ul li:visible').filter({ hasText: /^ALL$/ }).first().click();

  // Add Rule prepends the new empty row at index 0, so fill the second rule
  // first (Header: X-Preview doesn't match true), click Add Rule, then fill
  // the first rule (Query Parameter: region matches \w+).
  await modal.getByText('Location', { exact: true }).first().click();
  await page.locator('ul li:visible').filter({ hasText: /^Header$/ }).first().click();
  const key0 = modal.locator('input[name="triggers.0.rules.0.name"]');
  await setValue(key0, 'X-Preview');
  await modal.getByText('Matches', { exact: true }).first().click();
  await page.locator('ul li:visible').filter({ hasText: /^Doesn't match$/ }).last().click();
  const pat0 = modal.locator('input[name="triggers.0.rules.0.pattern"]');
  await setValue(pat0, 'true');

  // Prepend Rule 1 at index 0. On a slow runner, the first click on Add Rule can
  // do nothing because the form has not registered the typed pattern yet. So
  // click again until the second row exists, and never add a third row.
  const secondRule = modal.locator('input[name="triggers.0.rules.1.name"]');
  await expect(async () => {
    if ((await secondRule.count()) === 0) await modal.getByRole('button', { name: 'Add Rule' }).click();
    await expect(secondRule).toHaveCount(1, { timeout: 2000 });
  }).toPass({ timeout: 20000 });
  await modal.getByText('Location', { exact: true }).first().click();
  await page.locator('ul li:visible').filter({ hasText: /^Query Parameter$/ }).first().click();
  const keyTop = modal.locator('input[name="triggers.0.rules.0.name"]');
  await setValue(keyTop, 'region');
  await modal.getByText('Matches', { exact: true }).first().click();
  await page.locator('ul li:visible').filter({ hasText: /^Matches$/ }).last().click();
  const patTop = modal.locator('input[name="triggers.0.rules.0.pattern"]');
  await setValue(patTop, '\\w+');

  // Trigger Rewrite to.
  // setValue fills each text field without focus. Typing and then leaving a
  // field can show a false "is required" error (Dashboard 5.16 bug).
  await setValue(modal.locator('input[name="triggers.0.rewriteTo"]'), ADV_REWRITE_TO);

  await scrollToTop(modal.getByText('Advanced triggers', { exact: true }), 130);
  await shot(page, `${DIR}/tyk-oas-url-rewrite-advanced`, {
    highlight: modal.getByRole('button', { name: 'Add Rule' }),
  });
});

async function openClassicUrlRewrite(page: Page): Promise<Locator> {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/{category}/{id}', 'GET');
  const panel = await addClassicPlugin(page, 'URL rewrite');
  const inputs = panel.locator('input:visible');
  await inputs.nth(0).fill(BASIC_PATTERN);
  await inputs.nth(1).fill(BASIC_REWRITE_TO);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  return panel;
}

test('Tyk Classic: URL rewrite basic trigger', async ({ page }) => {
  const panel = await openClassicUrlRewrite(page);
  const endpointHeader = page.getByText(': /globex-echo-classic/{category}/{id}').first();
  await scrollToTop(endpointHeader, 208);
  await shot(page, `${DIR}/classic-url-rewrite-basic`, { highlight: panel });
});

test('Tyk Classic: URL rewrite advanced triggers', async ({ page }) => {
  const panel = await openClassicUrlRewrite(page);
  await panel.getByRole('button', { name: /create advanced trigger/i }).click();

  const modalEl = panel.locator('.tyk-modal:visible, .modal:visible').first();
  await modalEl.waitFor();
  const condSelect = modalEl.locator('select[name="selectCondition"]');
  const rewriteInput = modalEl.locator('input[name="rewriteTo"]:visible').first();

  const addClassicRule = async (matchType: string, key: string, value: string, pattern: string) => {
    await modalEl.locator('select[name="matchType"]').selectOption({ value: matchType });
    await page.waitForTimeout(300);
    await modalEl.locator('input[name="key"]:visible').first().fill(key);
    await modalEl.locator('input[name="value"]:visible').first().fill(value);
    await modalEl.locator('select[name="pattern"]').selectOption({ value: pattern });
    const inlineAdd = modalEl.locator('.submit-inline-form-btn button').first();
    await inlineAdd.waitFor();
    await page.waitForTimeout(100);
    await inlineAdd.click();
    await page.waitForTimeout(200);
  };

  await condSelect.selectOption({ label: 'ALL' });
  await rewriteInput.fill(ADV_REWRITE_TO);

  await addClassicRule('query_val_matches', 'region', '\\w+', 'reverse_match');
  await addClassicRule('header_matches', 'X-Preview', 'true', 'reverse_do_not_match');

  await modalEl.locator('button.tyk-button--primary').click();
  await modalEl.waitFor({ state: 'hidden' });

  const triggerHeader = panel.getByText(/Trigger 0/i).first();
  await triggerHeader.waitFor();
  // Expand Trigger 0 if collapsed so the rules table is shown.
  if ((await panel.locator('table:visible').count()) === 0) {
    await triggerHeader.click();
    await page.waitForTimeout(300);
  }

  await scrollToTop(panel.getByText('Advanced URL Rewrite', { exact: true }), 190);
  await shot(page, `${DIR}/classic-url-rewrite-advanced`, {
    highlight: panel.locator('.tyk-panel').filter({ hasText: /Trigger 0/i }).first(),
  });
});
