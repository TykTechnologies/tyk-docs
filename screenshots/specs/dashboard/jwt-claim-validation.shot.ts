// Screenshots for api-management/authentication/jwt-claim-validation.mdx
// and api-management/authentication/jwt-authorization.mdx
import { test, expect, Page } from '@playwright/test';
import { login, shot, stabilise } from '../../lib/shot';
import { openOasSettings, scrollToTop, typeInto } from '../../lib/designer';
import { hooliJwtApi } from '../../lib/seed';

const DIR = 'dashboard/jwt';

test.beforeEach(async ({ page }) => {
  await login(page);
});

// Opens the seeded Tyk OAS JWT API in edit mode.
async function openJwtApi(page: Page) {
  await openOasSettings(page, hooliJwtApi.id);
  await page.getByRole('heading', { name: /Claim validation/ }).waitFor();
  // Wait until the page has its final layout, so that every run scrolls to the same place.
  await stabilise(page);
  await page.getByText('tenant_id', { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
}

test('JWT: Claim validation section', async ({ page }) => {
  // A taller viewport shows the standard claims and the whole custom rules table.
  await page.setViewportSize({ width: 1440, height: 1500 });
  await openJwtApi(page);
  const heading = page.getByRole('heading', { name: /Claim validation/ });
  const header = heading.locator('xpath=ancestor::*[contains(@class,"tyk-panel__body")][1]');
  await scrollToTop(heading);
  await shot(page, `${DIR}/claim-validation`, { highlight: header, inset: true });
});

test('JWT: Add claim rule dialog', async ({ page }) => {
  await openJwtApi(page);
  const modal = page.locator('.tyk-modal.opened .tyk-modal__dialog');
  await page.getByRole('button', { name: '+ Add claim rule' }).click();
  await modal.waitFor();
  await typeInto(modal.getByPlaceholder('e.g. user.role'), 'department');
  await expect(modal.getByText('Rule type')).toBeVisible();
  await shot(page, `${DIR}/add-claim-rule`, {
    highlight: modal.getByRole('button', { name: 'Add claim rule', exact: true }),
  });
});

test('JWT: Access message for claims-only mode', async ({ page }) => {
  await openJwtApi(page);
  const message = page.locator('.tyk-message--info').filter({ hasText: 'Access is controlled by claim rules only' });
  await scrollToTop(message);
  await shot(page, `${DIR}/claims-only-message`, { highlight: message });
});
