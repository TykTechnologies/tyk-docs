// Screenshots for api-management/event-driven-apis.mdx
import { test, Page, Locator } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';

const DIR = 'dashboard/streams';

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function startStreamsWizard(page: Page) {
  await page.goto(env.dashboardUrl + '/apis/add');
  const name = page.locator('input[name="x-tyk-api-gateway.info.name"]');
  await name.waitFor();
  await page.waitForTimeout(2500);
  await name.fill('Acme Chat Stream');
  await page.waitForTimeout(400);
  const streamsCard = page.locator('.tyk-card', { hasText: 'Supports real-time data streaming' });
  await streamsCard.click();
  await page.waitForTimeout(400);
  return streamsCard;
}

async function toStreamsConfigStep(page: Page) {
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Continue' }).click();
    if (await page.locator('input[name="advanced_input"]').isVisible().catch(() => false)) return;
    await page.waitForTimeout(800);
    if (await page.locator('input[name="advanced_input"]').isVisible().catch(() => false)) return;
    await page.locator('input[name="x-tyk-api-gateway.info.name"]').fill('Acme Chat Stream');
    await page.waitForTimeout(800);
  }
  throw new Error('The Streams config framework step did not open');
}

async function selectComboboxOption(page: Page, combobox: Locator, optionText: string) {
  await combobox.click();
  await page.waitForTimeout(300);
  await page.locator('[class*="combobox"] li').filter({ hasText: optionText }).first().click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
}

test('create Streams API: select Streams type', async ({ page }) => {
  const streamsCard = await startStreamsWizard(page);
  await shot(page, `${DIR}/streams-create-option`, { highlight: streamsCard });
});

test('create Streams API: Streams config framework', async ({ page }) => {
  await startStreamsWizard(page);
  await toStreamsConfigStep(page);

  const comboboxes = page.locator('input.tyk-combobox2__entry-field');
  await selectComboboxOption(page, comboboxes.nth(0), 'Kafka');
  await selectComboboxOption(page, comboboxes.nth(0), 'Websocket');
  await selectComboboxOption(page, comboboxes.nth(1), 'Avro to JSON');
  await selectComboboxOption(page, comboboxes.nth(2), 'Kafka');

  // Click outside to close any open dropdown list and blur input
  await page.getByText('Streams config framework').click();
  await page.waitForTimeout(300);

  await shot(page, `${DIR}/streams-input-output`);
});
