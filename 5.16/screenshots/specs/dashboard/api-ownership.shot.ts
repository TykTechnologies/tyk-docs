// Screenshots for platform-management/api-ownership.mdx
import { test, Page } from '@playwright/test';
import { env, placeholders } from '../../lib/env';
import { login, shot, replaceText } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';
import { globexUserGroups } from '../../lib/seed';

const DIR = 'dashboard/user-groups';

// Patches window.EnableOwnership into Dashboard HTML responses, matching
// enable_ownership: true in tyk_analytics.conf.
async function stubEnableOwnership(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document' || route.request().method() !== 'GET') {
      return route.continue();
    }
    const response = await route.fetch();
    const contentType = response.headers()['content-type'] ?? '';
    if (!contentType.includes('text/html')) return route.fulfill({ response });
    const html = await response.text();
    const patched = html.replace(
      /var\s+EnableOwnership\s*=\s*false\s*;/,
      'var EnableOwnership = true;',
    );
    await route.fulfill({ response, body: patched });
  });
}

test.beforeEach(async ({ page }) => {
  await login(page);
  await stubEnableOwnership(page);
});

test('owned analytics permission in user permissions', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/users');
  const row = page.locator('.tyk-table tbody tr', { hasText: 'alex.morgan@example.com' });
  await row.getByText('Actions').click();
  await page.getByText('Edit', { exact: true }).first().click();
  await page.getByText('Tyk Dashboard API Access Credentials').waitFor();

  const body = page.locator('body');
  await replaceText(body, env.orgId, placeholders.orgId);
  await replaceText(body, /\b(?!64f1c0a2)[0-9a-f]{24}\b/, placeholders.userId);

  const table = page.locator('table', { has: page.locator('input[name="user_permissions.analytics"]') });
  await table.waitFor();

  const analyticsRow = table.locator('tr', { has: page.locator('input[name="user_permissions.analytics"]') });
  // Ensure Analytics is set to Read (index 1: Deny, Read, Write).
  await analyticsRow.locator('input[name="user_permissions.analytics"]').nth(1).click();
  await page.waitForTimeout(300);

  // Select "Owned" from the owned_analytics dropdown next to Analytics.
  const ownedDropdown = analyticsRow.locator('.owned-analytics-filter .tyk-form-control').first();
  await ownedDropdown.waitFor();
  await ownedDropdown.click();
  await page.waitForTimeout(250);
  await page.locator('.tyk-combobox2__list-item, [role=option], li').filter({ hasText: /^Owned$/ }).first().click();
  await page.waitForTimeout(200);

  const adminCheckbox = page.getByText('Account is admin', { exact: true });
  await scrollToTop(adminCheckbox, 195);
  // Nothing is saved, so the stack stays the same between runs.
  await shot(page, `${DIR}/api-ownership-permissions`, { highlight: analyticsRow, inset: true });
});

test('OAS API Designer: Access tab API Ownership', async ({ page }) => {
  await page.goto(`${env.dashboardUrl}/apis/oas/acme-orders`);
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
  await page.getByRole('link', { name: 'Access' }).click();

  const heading = page.getByText('API Ownership', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=following-sibling::div[contains(@class,"tyk-panel")][1]');
  await panel.waitFor();

  // Select Globex API Editors in User groups (unsaved).
  const groupsCombo = panel.locator('[name="extraConfig.apiOwnership.userGroupIds"]');
  await groupsCombo.locator('input').first().click();
  await page.waitForTimeout(300);
  await page.locator('.tyk-combobox2__list-item, [role=option], li').filter({ hasText: globexUserGroups[0].name }).first().click();
  await page.waitForTimeout(200);
  await heading.click();
  await page.waitForTimeout(200);

  await shot(page, `${DIR}/api-ownership-oas`, { highlight: panel });
});

test('Classic API Designer: API Ownership', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Core Settings');
  const heading = page.getByText('API Ownership', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');

  // Select Globex API Editors in UserGroups (unsaved).
  const groupsCombo = panel.locator('.tyk-combobox2').nth(1);
  await groupsCombo.locator('.tyk-form-control').first().click();
  await page.waitForTimeout(300);
  await page.locator('.tyk-combobox2__list-item, [role=option], li').filter({ hasText: globexUserGroups[0].name }).first().click();
  await page.waitForTimeout(200);
  await heading.click();
  await page.waitForTimeout(200);

  await scrollToTop(panel, 195);
  await shot(page, `${DIR}/api-ownership-classic`, { highlight: panel });
});
