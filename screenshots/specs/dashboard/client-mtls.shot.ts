// Screenshots for basic-config-and-security/security/mutual-tls/client-mtls.mdx
import { test, Page } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasSettings, scrollToTop } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';

const DIR = 'dashboard/classic-api';

// Fixed deterministic certificate IDs (matching Tyk's orgId + sha256 fingerprint format).
const CERT_SELECTED = '64f1c0a2e4b0d1a2b3c4d000a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const CERT_EXISTING_1 = '64f1c0a2e4b0d1a2b3c4d0009f8e7d6c5b4a39281706f5e4d3c2b1a098765432';
const CERT_EXISTING_2 = '64f1c0a2e4b0d1a2b3c4d0003c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90a1b2c3';

async function stubCerts(page: Page) {
  await page.route('**/api/certs*', async (route) => {
    const url = route.request().url();
    if (url.includes('mode=detailed')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cert_basics: [
            {
              id: CERT_SELECTED,
              subject: 'CN=client-a.example.com,O=Acme Corp',
              issuer: 'CN=Acme Root CA,O=Acme Corp',
              valid_not_before: '2026-01-01T00:00:00Z',
              valid_not_after: '2027-12-31T23:59:59Z',
            },
            {
              id: CERT_EXISTING_1,
              subject: 'CN=client-b.example.com,O=Acme Corp',
              issuer: 'CN=Acme Root CA,O=Acme Corp',
              valid_not_before: '2026-01-01T00:00:00Z',
              valid_not_after: '2027-12-31T23:59:59Z',
            },
          ],
          pages: 1,
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        certs: [CERT_SELECTED, CERT_EXISTING_1, CERT_EXISTING_2],
        pages: 1,
      }),
    });
  });
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Classic API Designer: Mutual TLS authentication with certificates', async ({ page }) => {
  await stubCerts(page);
  await page.route('**/api/apis/acme-petstore', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    const data = await res.json();
    if (data?.api_definition) {
      data.api_definition.use_standard_auth = false;
      data.api_definition.use_mutual_tls_auth = true;
      data.api_definition.client_certificates = [CERT_SELECTED];
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
  });

  await openClassicApi(page, 'acme-petstore', 'Core Settings');
  const authPanel = page.getByText('Authentication mode:').locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  await authPanel.waitFor();
  await scrollToTop(authPanel, 175);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/client-mtls-classic-auth`, { highlight: authPanel, inset: true });
});

test('Tyk OAS API Designer: Certificate Authentication (Dynamic mTLS)', async ({ page }) => {
  await stubCerts(page);
  await openOasSettings(page, 'acme-orders');
  const oasAuthHeading = page.getByText('Authentication', { exact: true }).first();
  await oasAuthHeading.waitFor();
  await scrollToTop(oasAuthHeading, 200);

  await page.getByText('Auth Token', { exact: true }).first().click();
  await page.getByText('Certificate Authentication', { exact: true }).first().click();
  await page.waitForTimeout(500);

  const authCard = oasAuthHeading.locator('xpath=ancestor::div[.//*[text()="Certificate Authentication"]][1]');
  await scrollToTop(authCard, 175);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/client-mtls-oas-auth`, { highlight: authCard, inset: true });
});
