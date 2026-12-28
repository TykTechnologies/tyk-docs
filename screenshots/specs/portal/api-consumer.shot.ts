// Screenshots for portal/api-consumer.mdx
import { test, Locator } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';
import { replaceText } from '../../lib/shot';

const DIR = 'portal/consumer';
const FIXED_INVITE_CODE = '8f9b405403b04e67a57518b1cef5c6e0';

async function normalizeInviteCodes(scope: Locator) {
  await fixPortalDates(scope);
  await fixPortalIds(scope);
  await replaceText(scope, /\b[0-9a-f]{32}\b/i, FIXED_INVITE_CODE);
}

test('live portal home with Log in highlighted', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/`);
  await page.waitForLoadState('networkidle');
  const loginBtn = page.locator('a.btn-login, a[href="/auth/password/login"]').first();
  await loginBtn.waitFor();
  await portalShot(page, `${DIR}/live-portal-login`, { highlight: loginBtn });
});

test('self-registration form', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/auth/password/register`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').waitFor();
  await page.fill('input[name="email"]', 'jordan.lee@example.com');
  await page.fill('input[name="first"]', 'Jordan');
  await page.fill('input[name="last"]', 'Lee');
  await page.fill('input[name="password1"]', 'Example-pass-2026!');
  await page.fill('input[name="password2"]', 'Example-pass-2026!');
  await portalShot(page, `${DIR}/register-account`);
});

test('invite codes list and add invite code form', async ({ page }) => {
  await loginPortalAdmin(page);

  await page.goto(`${portalEnv.portalUrl}/admin/invite_codes`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr').first().waitFor();
  await normalizeInviteCodes(page.locator('body'));

  // Highlight the invite code cell in the list view (replaces add-invite-code and share-invite-codes)
  const codeCell = page.locator('tbody tr').first().locator('td').nth(1);
  await portalShot(page, `${DIR}/invite-codes-list`, { highlight: codeCell, inset: true });

  // Open Add Invite Code form and fill example values without saving
  await page.goto(`${portalEnv.portalUrl}/admin/invite_codes/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.Quota"]').waitFor();
  const select2 = page.locator('.select2-selection').first();
  await select2.waitFor();

  await page.locator('input[name="QorResource.Quota"]').fill('100');
  await page.locator('input[name="QorResource.Expires"]').fill('2026-12-31 00:00');

  const activeCheckbox = page.locator('input[type="checkbox"][name="QorResource.Active"]');
  if (!(await activeCheckbox.isChecked())) {
    await activeCheckbox.check({ force: true });
  }

  await select2.click();
  const opt = page.locator('.select2-results__option', { hasText: 'Platform Team | Acme Corp' }).first();
  await opt.waitFor();
  await opt.click();

  await portalShot(page, `${DIR}/add-invite-code`);
});
