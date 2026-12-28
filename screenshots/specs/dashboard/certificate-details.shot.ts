// Screenshots for api-management/certificates.mdx
import { test, Page } from '@playwright/test';
import { X509Certificate } from 'crypto';
import * as fs from 'fs';
import { env, placeholders } from '../../lib/env';
import { login, shot, stabilise, replaceText } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import { hooliCert } from '../../lib/seed';

const DIR = 'dashboard/certificate-details';

test.use({ viewport: { width: 1440, height: 1000 } });

test.beforeEach(async ({ page }) => {
  await login(page);
});

// The certificate ID is the organisation ID followed by the SHA-256 fingerprint.
async function openDetails(page: Page) {
  const fingerprint = new X509Certificate(fs.readFileSync(hooliCert.file)).fingerprint256.replace(/:/g, '').toLowerCase();
  await page.goto(`${env.dashboardUrl}/certificate/${env.orgId}${fingerprint}`);
  await page.getByText('Certificate info', { exact: true }).waitFor();
  await page.getByText('Last updated:').waitFor({ timeout: 45_000 });
  await page.getByText('Hooli Legacy Payments API').waitFor();
  await replaceText(page.locator('body'), env.orgId, placeholders.orgId);
  const gateways = panel(page, 'Gateways using this certificate');
  const cell = gateways.locator('td').filter({ hasText: /[0-9a-f]{8}-[0-9a-f]{4}-/ }).first();
  const hostname = (await cell.innerText()).split('\n')[0].trim();
  await replaceText(gateways, hostname, 'gateway-eu-west-1');
  await replaceText(gateways, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, '4f7c9a2e-1b3d-4e68-9a0c-7d2e5b8f1a34');
  await replaceText(gateways, /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} GMT\+00:00/, '2026-12-01 09:00:00 GMT+00:00');
  await stabilise(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
}

const panel = (page: Page, heading: string) =>
  page.getByText(heading, { exact: true }).locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');

test('Certificate details', async ({ page }) => {
  await openDetails(page);
  await shot(page, `${DIR}/certificate-details`);
});

test('APIs that reference the certificate', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  await openDetails(page);
  const apis = panel(page, 'APIs that reference this certificate');
  await scrollToTop(apis, 175);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/certificate-apis`, { highlight: apis, inset: true });
});

test('Gateways that use the certificate', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await openDetails(page);
  const gateways = panel(page, 'Gateways using this certificate');
  await scrollToTop(gateways, 175);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/certificate-gateways`, { highlight: gateways, inset: true });
});
