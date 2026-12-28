// Screenshots for tyk-developer-portal/tyk-enterprise-developer-portal/api-consumer-portal/reset-password.mdx
import { test } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { portalShot } from '../../lib/portal-shot';

const DIR = 'portal/reset-password';

test('login screen with Forgot Password link highlighted', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/auth/password/login`);
  await page.waitForLoadState('networkidle');
  const forgotLink = page.locator('a[href="/auth/password/new"]').first();
  await forgotLink.waitFor();
  await portalShot(page, `${DIR}/login-forgot-password`, { highlight: forgotLink });
});

test('forgot password confirmation after requesting a reset email', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/auth/password/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').waitFor();

  // Submit a nonexistent .invalid address so Portal renders the real confirmation
  // message without mutating any seeded user account or sending an email.
  await page.fill('input[name="email"]', 'nonexistent.docs@example.invalid');
  await Promise.all([
    page.waitForLoadState('networkidle'),
    page.click('input[type="submit"]'),
  ]);
  await page.locator('.login-form-info', { hasText: 'instructions to reset your password' }).waitFor();
  await portalShot(page, `${DIR}/forgot-password-confirmation`);
});

test('password reset form reached from reset email link', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/auth/password/edit?token=example-reset-token`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="new_password"]').waitFor();
  await page.fill('input[name="new_password"]', 'Example-pass-2026!');
  await page.fill('input[name="confirm_password"]', 'Example-pass-2026!');
  await portalShot(page, `${DIR}/password-reset-form`);
});
