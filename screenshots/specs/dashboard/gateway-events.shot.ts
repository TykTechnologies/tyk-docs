// Screenshots for api-management/gateway-events.mdx
import { test, Page } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasSettings, scrollToTop, typeInto } from '../../lib/designer';
import { openClassicApi, setValue } from '../../lib/middleware-designer';

const DIR = 'dashboard/webhooks';

const STUB_HOOKS = {
  hooks: [
    {
      id: '64f1c0a2e4b0d1a2b3c4d101',
      org_id: '64f1c0a2e4b0d1a2b3c4d000',
      name: 'Acme Security Alert',
      method: 'POST',
      target_path: 'https://hooks.example.com/security-alerts',
      template_path: '',
      header_map: { 'X-Tyk': 'example-webhook' },
      event_timeout: 0,
    },
    {
      id: '64f1c0a2e4b0d1a2b3c4d102',
      org_id: '64f1c0a2e4b0d1a2b3c4d000',
      name: 'Acme Rate Limit Monitor',
      method: 'POST',
      target_path: 'https://hooks.example.com/rate-limits',
      template_path: '',
      header_map: { 'X-Tyk': 'rate-limit-monitor' },
      event_timeout: 0,
    },
  ],
  pages: 1,
};

async function stubHooks(page: Page) {
  await page.route('**/api/hooks**', (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(STUB_HOOKS) });
  });
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Global webhook details form', async ({ page }) => {
  await page.locator('a.sidebar-nav-link', { hasText: 'Webhooks' }).click();
  const addBtn = page.getByRole('button', { name: /Add Webhook/i }).or(page.getByRole('link', { name: /Add Webhook/i })).first();
  await addBtn.waitFor();
  await addBtn.click();
  await page.getByRole('heading', { name: /Add Global Webhook/i }).waitFor();
  await page.waitForTimeout(300);

  const nameInput = page.locator('label', { hasText: /^Name$/ }).locator('xpath=following::input[1]');
  await nameInput.fill('Acme Security Alert');

  const methodField = page.locator('label', { hasText: /^Method$/ }).locator('xpath=..');
  await methodField.locator('.tyk-form-control').first().click();
  await page.locator('li, [role="option"], .tyk-combobox2__list-item').filter({ hasText: /^POST$/ }).first().click();

  const urlInput = page.locator('label', { hasText: /^URL$/ }).locator('xpath=following::input[1]');
  await urlInput.fill('https://hooks.example.com/security-alerts');

  await page.locator('input[name="key"]').fill('X-Tyk');
  await page.locator('input[name="value"]').fill('example-webhook');
  await page.getByRole('button', { name: /^ADD$/i }).click();
  await page.getByText('example-webhook', { exact: true }).waitFor();
  await page.waitForTimeout(300);

  await shot(page, `${DIR}/webhook-details`);
});

test('Tyk OAS: Event handlers', async ({ page }) => {
  await stubHooks(page);
  await openOasSettings(page, 'acme-inventory');

  const serverHeading = page.getByText(/^Server$/i).first();
  await serverHeading.waitFor();
  const ehHeading = page.getByText(/^Event handlers$/i).first();
  await ehHeading.waitFor();
  await scrollToTop(serverHeading, 200);
  await page.waitForTimeout(400);

  const addEventBtn = page.getByRole('button', { name: /Add Event/i }).first();
  await addEventBtn.waitFor();
  await shot(page, `${DIR}/oas-event-handlers`, { highlight: addEventBtn });

  await addEventBtn.click();
  await page.waitForTimeout(400);
  await scrollToTop(ehHeading, 200);
  await page.waitForTimeout(300);

  await page.getByText(/Enable event/i).first().waitFor();
  const ehCard = ehHeading.locator(
    'xpath=ancestor::div[.//*[contains(translate(text(),"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz"),"enable event")]][1]',
  );

  // Open Event trigger dropdown
  const triggerLabel = ehCard.getByText(/Event trigger/i).first();
  await triggerLabel.locator('xpath=..').locator('.tyk-form-control').first().click();
  await page.waitForTimeout(400);
  await shot(page, `${DIR}/oas-webhook-event-trigger`);

  // Select Quota exceeded and choose a global webhook
  await page.locator('li, [role="option"], .tyk-combobox2__list-item').filter({ hasText: /^Quota exceeded$/i }).first().click();
  await page.waitForTimeout(300);

  const globalWhLabel = ehCard.getByText(/Global webhooks/i).first();
  await globalWhLabel.waitFor();
  await globalWhLabel.locator('xpath=..').locator('.tyk-form-control').first().click();
  await page.waitForTimeout(300);
  const acmeOpt = page.locator('li, [role="option"], .tyk-combobox2__list-item').filter({ hasText: /Acme Security Alert/ }).first();
  await acmeOpt.waitFor();
  await acmeOpt.click();
  await ehCard.getByText('https://hooks.example.com/security-alerts').waitFor();
  await scrollToTop(ehHeading, 200);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/oas-webhook-global`, { highlight: ehCard, inset: true });

  // Switch to Local webhook and fill fields + custom header
  await ehCard.getByText(/Local webhook/i).first().click();
  await page.waitForTimeout(300);

  const localName = ehCard.locator('label', { hasText: /^Name$/i }).locator('xpath=following::input[1]');
  await setValue(localName, 'Acme Local Alert');

  const methodLabel = ehCard.locator('label', { hasText: /^Method$/i }).first();
  await methodLabel.locator('xpath=..').locator('.tyk-form-control').first().click();
  await page.waitForTimeout(300);
  await page.locator('li, [role="option"], .tyk-combobox2__list-item').filter({ hasText: /^POST$/ }).first().click();

  const localUrl = ehCard.locator('label', { hasText: /^URL$/i }).locator('xpath=following::input[1]');
  await setValue(localUrl, 'https://hooks.example.com/local-alerts');

  const newHeaderBtn = ehCard.getByRole('button', { name: /New Header/i }).first();
  await newHeaderBtn.click();
  const headerKey = ehCard.getByPlaceholder('Enter header key').first();
  const headerVal = ehCard.getByPlaceholder('Enter header value').first();
  await headerKey.waitFor();
  await typeInto(headerKey, 'X-Tyk');
  await typeInto(headerVal, 'local-webhook');
  await page.waitForTimeout(300);

  await scrollToTop(ehHeading, 185);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/oas-webhook-local`, { highlight: ehCard, inset: true });
});

test('Tyk Classic: Advanced Options Webhooks', async ({ page }) => {
  await stubHooks(page);
  await openClassicApi(page, 'acme-petstore', 'Advanced Options');
  const activeHooksText = page.getByText('Active hooks', { exact: false }).first();
  await activeHooksText.waitFor();
  const whPanel = activeHooksText.locator('xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"panel")][1]');
  await scrollToTop(whPanel, 180);
  await page.waitForTimeout(400);

  await whPanel.locator('select[name="apiEvent"]').selectOption({ label: 'Quota exceeded' });
  await whPanel.locator('select[name="webhookToUse"]').selectOption({ label: 'Acme Security Alert' });
  await whPanel.locator('input[name="cooldownPeriod"]').fill('60');
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/classic-webhooks-settings`, { highlight: whPanel });
});
