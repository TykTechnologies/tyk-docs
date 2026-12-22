// Screenshots for api-management/upstream-authentication/oauth.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasSettings, scrollToTop, typeInto } from '../../lib/designer';

const DIR = 'dashboard/api-designer';

// Fixed certificate ID (orgId + sha256 fingerprint format). The list is stubbed, so no key is stored.
const CERT = '64f1c0a2e4b0d1a2b3c4d000a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS API Designer: Upstream OAuth JWT bearer', async ({ page }) => {
  await page.route('**/api/certs*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        certs: [CERT],
        pages: 1,
        cert_basics: [
          {
            id: CERT,
            issuer_cn: 'tyk-gateway.example.com',
            subject_cn: 'tyk-gateway.example.com',
            dns_names: null,
            has_private: true,
            not_before: '2026-01-01T00:00:00Z',
            not_after: '2027-12-31T23:59:59Z',
            is_ca: false,
          },
        ],
      }),
    }),
  );

  await openOasSettings(page, 'acme-orders');
  const heading = page.getByText('Upstream authentication', { exact: true }).first();
  await heading.waitFor();
  await scrollToTop(heading, 200);
  await heading.locator('xpath=following::*[contains(@class,"tyk-toggle__item")][1]//label').first().click();

  const card = heading.locator('xpath=ancestor::div[.//*[normalize-space(text())="Authentication method"]][1]');
  await card.getByText('Select authentication method').click();
  await page.getByText('OAuth', { exact: true }).last().click();
  await card.getByText('JWT Bearer', { exact: true }).click();

  await card.getByRole('button', { name: /Attach certificate/i }).click();
  const dlg = page.locator('.tyk-modal.opened');
  await dlg.getByText('Use existing certificate').click();
  await dlg.getByText('Select a certificate', { exact: true }).click();
  await page.waitForTimeout(800);
  await page.getByText('Has private key:').first().click();
  await page.waitForTimeout(500);
  await dlg.getByRole('button', { name: 'Attach Certificate', exact: true }).click();
  await page.locator('.tyk-modal.opened').waitFor({ state: 'detached' });

  const field = (name: string) => card.locator(`input[name="x-tyk-api-gateway.upstream.authentication.oauth.jwtBearer.${name}"]`);
  await typeInto(field('headerName'), 'Authorization');
  await typeInto(field('tokenUrl'), 'https://login.example.com/services/oauth2/token');
  await typeInto(field('issuer'), 'example-client-id');
  await typeInto(field('subject'), 'integration@example.com');
  await typeInto(field('audience'), 'https://login.example.com');
  await typeInto(field('expiresIn'), '2m');
  // The Designer keeps a stale "Audience is required" message after the first entry. Edit the value again to clear it.
  await field('audience').click();
  await field('audience').press('End');
  await field('audience').press('Backspace');
  await field('audience').pressSequentially('m');
  await field('audience').press('Tab');

  await scrollToTop(card.getByText('Upstream header name', { exact: true }), 190);
  await page.waitForTimeout(500);
  const jwtBearer = card.getByRole('radio', { name: 'JWT Bearer' }).locator('xpath=..');
  await shot(page, `${DIR}/upstream-oauth-jwt-bearer`, { highlight: jwtBearer });
});
