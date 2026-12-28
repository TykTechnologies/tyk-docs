// Screenshots for api-management/logs/traffic-logs.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasSettings, scrollToTop } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';

const DIR = 'dashboard/classic-api';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Record payload in traffic logs', async ({ page }) => {
  await openOasSettings(page, 'acme-orders');
  const label = page.getByText('Record payload in traffic logs', { exact: true }).first();
  await label.waitFor();
  const card = label.locator(
    'xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"card") or contains(@class,"section") or contains(@class,"item")][1]',
  );
  await scrollToTop(label, 340);
  const toggle = label.locator('xpath=following::*[contains(@class,"toggle")][1]');
  await toggle.click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/traffic-logs-oas-detailed`, { highlight: card });
});

test('Tyk Classic: Enable Detailed Logging', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Core Settings');
  const heading = page.getByText('Enable Detailed Logging', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  await panel.locator('.tyk-toggle__item label, label').first().click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/traffic-logs-classic-detailed`, { highlight: panel });
});

test('Tyk Classic: Tag Headers in Advanced Options', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Advanced Options');
  const heading = page.getByText('Tag Headers', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  const input = panel.locator('input:visible').first();
  await input.click();
  await input.fill('x-account-id');
  await panel.getByRole('button', { name: /^ADD$/i }).click();
  await panel.getByText('x-account-id', { exact: true }).waitFor();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await scrollToTop(panel, 220);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/traffic-logs-tag-headers`, { highlight: panel });
});
