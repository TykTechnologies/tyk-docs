// Screenshots for api-management/api-sharding.mdx
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';

const DIR = 'dashboard/sharding';

const EDGE_ENDPOINTS = [
  {
    name: 'Private Gateway',
    endpoint: 'https://private-gw.example.com',
    tags: ['edge', 'private-gw'],
  },
  {
    name: 'Public Gateway',
    endpoint: 'https://public-gw.example.com',
    tags: ['edge', 'public-gw'],
  },
];

// Injects window.EdgeEndpoints into Dashboard HTML responses, matching
// edge_endpoints configured in tyk_analytics.conf.
async function stubEdgeEndpoints(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    const contentType = response.headers()['content-type'] ?? '';
    if (!contentType.includes('text/html')) return route.fulfill({ response });
    const html = await response.text();
    const patched = html.replace(
      /var\s+EdgeEndpoints\s*=\s*null\s*;/,
      `var EdgeEndpoints = ${JSON.stringify(EDGE_ENDPOINTS)};`,
    );
    await route.fulfill({ response, body: patched });
  });
}

// Walks the Create new API wizard into the Tyk Classic API Designer.
// Nothing is saved until you select Save.
async function openNewClassicDesigner(page: Page, apiName = 'Acme Healthcare API') {
  await page.goto(env.dashboardUrl + '/apis/add');
  const name = page.locator('input[name="x-tyk-api-gateway.info.name"]');
  await name.waitFor();
  await page.waitForTimeout(2500);
  await name.fill(apiName);
  await page.waitForTimeout(400);
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Continue' }).click();
    if (await page.getByText('legacy API definition').isVisible().catch(() => false)) break;
    await page.waitForTimeout(800);
    if (await page.getByText('legacy API definition').isVisible().catch(() => false)) break;
    await name.fill(apiName);
    await page.waitForTimeout(800);
  }
  await page.getByText('legacy API definition').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk Classic: Segment Tags in Advanced Options', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Advanced Options');
  const heading = page.getByText('Segment Tags (Node Segmentation)', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  const input = panel.locator('input:visible').first();
  await input.click();
  await input.fill('edge');
  await input.press('Enter');
  await input.fill('private-gw');
  await input.press('Enter');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await scrollToTop(panel, 180);
  await shot(page, `${DIR}/classic-segment-tags`, { highlight: panel });
});

test('Edge endpoints: Connect your gateways modal', async ({ page }) => {
  await stubEdgeEndpoints(page);
  await openNewClassicDesigner(page);
  const modal = page.locator('.tyk-modal.opened');
  await modal.getByText('Connect your gateways', { exact: true }).waitFor();
  await modal.locator('input:visible').first().click();
  await page.getByText('Private Gateway | Public Gateway').waitFor();
  await page.waitForTimeout(200);
  await shot(page, `${DIR}/connect-gateways`);
});

test('Edge endpoints: prefilled Segment Tags and API URLs', async ({ page }) => {
  await stubEdgeEndpoints(page);
  await openNewClassicDesigner(page);
  const modal = page.locator('.tyk-modal.opened');
  await modal.getByText('Connect your gateways', { exact: true }).waitFor();
  const gwInput = modal.locator('input:visible').first();
  await gwInput.click();
  await page.locator('li', { hasText: /^private-gw\s*Private Gateway$/ }).click();
  await page.locator('li', { hasText: /^public-gw\s*Public Gateway$/ }).click();
  await modal.getByText('Connect your gateways', { exact: true }).click();
  await modal.getByRole('button', { name: /Confirm|Continue/ }).click();
  await modal.waitFor({ state: 'hidden' });

  // Core Settings: API URLs banner at top of page
  const apiUrlLabel = page.getByText('API URL:', { exact: true }).first();
  await apiUrlLabel.waitFor();
  const urlBanner = apiUrlLabel.locator('xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"card") or contains(@class,"api-url") or contains(@class,"header")][1]');
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/edge-api-urls`, { highlight: urlBanner });

  // Advanced Options: prefilled Segment Tags
  await page.getByText('Advanced Options', { exact: true }).first().click();
  const heading = page.getByText('Segment Tags (Node Segmentation)', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  await scrollToTop(panel, 180);
  await shot(page, `${DIR}/edge-segment-tags`, { highlight: panel });
});
