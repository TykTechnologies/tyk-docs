// Screenshots for api-management/endpoint-designer.mdx.
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function openPetstoreDesigner(page: Page) {
  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByRole('button', { name: 'Actions' }).waitFor();
}

const FIXED_ORG_ID = '64f1c0a2e4b0d1a2b3c4d100';
const FIXED_TIME = '2026-12-01T09:00:00Z';

function debugLog(level: string, msg: string, extra: Record<string, string> = {}) {
  return JSON.stringify({
    api_id: 'acme-petstore',
    api_name: 'Acme Petstore API',
    level,
    msg,
    ...extra,
    org_id: FIXED_ORG_ID,
    time: FIXED_TIME,
    type: 'request',
  });
}

// Fixed debug response so the Response and Logs screenshots are deterministic
// and do not depend on an external upstream or live timestamps.
const STUB_DEBUG_RESPONSE = {
  message: 'ok',
  response: [
    '====== Request ======',
    'GET /pets HTTP/1.1\r',
    'Authorization: acme-example-key\r',
    'X-Api-Version: v1\r',
    '\r',
    '',
    '====== Response ======',
    'HTTP/1.1 200 OK\r',
    'Content-Type: application/json\r',
    'Date: Tue, 01 Dec 2026 09:00:00 GMT\r',
    'X-Ratelimit-Limit: 1000\r',
    'X-Ratelimit-Remaining: 999\r',
    '\r',
    '{',
    '  "pets": [',
    '    { "id": 1, "name": "Bella", "species": "dog", "status": "available" },',
    '    { "id": 2, "name": "Milo", "species": "cat", "status": "available" }',
    '  ]',
    '}',
  ].join('\n'),
  logs: [
    debugLog('debug', 'Initializing API'),
    debugLog('debug', 'Init', { mw: 'VersionCheck' }),
    debugLog('debug', 'Init', { mw: 'RateCheckMW' }),
    debugLog('debug', 'Init', { mw: 'TrackEndpointMiddleware' }),
    debugLog('info', 'Checking security policy: Token'),
    debugLog('debug', 'Setting Listen Path: /acme-petstore/'),
    debugLog('info', 'API Loaded'),
    debugLog('debug', 'Started', { mw: 'VersionCheck' }),
    debugLog('debug', 'Finished', { mw: 'VersionCheck' }),
    debugLog('debug', 'Started', { mw: 'AuthKey' }),
    debugLog('debug', 'Finished', { mw: 'AuthKey' }),
  ].join('\n'),
};

test('Core Settings tab', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('API Settings', { exact: true }).waitFor();
  await shot(page, 'dashboard/classic-api/designer-core');
});

test('Versions tab', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Versions', { exact: true }).click();
  await page.getByText('Version Settings', { exact: true }).waitFor();
  await shot(page, 'dashboard/classic-api/designer-versions');
});

test('Endpoint Designer tab', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Endpoint Designer', { exact: true }).click();
  await page.getByText('GLOBAL VERSION SETTINGS', { exact: false }).first().waitFor();
  await shot(page, 'dashboard/classic-api/designer-endpoint');
});

test('Advanced Options tab', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Advanced Options', { exact: true }).click();
  await page.getByText('Upstream Certificates', { exact: true }).waitFor();
  await shot(page, 'dashboard/classic-api/designer-advanced');
});

test('Uptime Tests tab', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Uptime Tests', { exact: true }).click();
  await page.getByText('Uptime test filter', { exact: true }).waitFor();
  await shot(page, 'dashboard/classic-api/designer-uptime');
});

test('Debugging tab: request builder, response and logs', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Debugging', { exact: true }).click();
  await page.getByText('Request Builder', { exact: true }).waitFor();
  await shot(page, 'dashboard/classic-api/designer-debugging');

  await page.route('**/api/debug', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(STUB_DEBUG_RESPONSE),
    });
  });

  await page.locator('input[name="request.path"]').fill('/pets');
  await page.locator('input[name="headerName"]').fill('Authorization');
  await page.locator('input[name="headerValue"]').fill('acme-example-key');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();

  const resultsHeading = page.getByText('Debugging results', { exact: true });
  await resultsHeading.waitFor();
  await scrollToTop(resultsHeading, 200);
  await shot(page, 'dashboard/classic-api/debugging-results');

  const logsHeading = page.getByText('Logs', { exact: true }).last();
  await logsHeading.waitFor();
  await scrollToTop(logsHeading, 180);
  await shot(page, 'dashboard/classic-api/debugging-logs');
});
