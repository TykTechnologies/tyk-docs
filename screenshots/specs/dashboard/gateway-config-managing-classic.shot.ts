// Screenshots for api-management/gateway-config-managing-classic.mdx and the
// snippets it imports: create-api-include, create-api-key-include and
// create-security-policy-include.
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { keepSeedRows, fixObjectIds, stableApiList } from '../../lib/lists';
import { scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import { seedNames } from '../../lib/seed';

const API_ROWS = '.cp-grouped-accordion > .tyk-accordion__item';

test.beforeEach(async ({ page }) => {
  await login(page);
});

// The Create new API wizard needs a moment before it keeps typed values.
async function startClassicApi(page: Page) {
  await page.goto(env.dashboardUrl + '/apis/add');
  const name = page.locator('input[name="x-tyk-api-gateway.info.name"]');
  await name.waitFor();
  await page.waitForTimeout(2500);
  await name.fill('Acme Bookings API');
  await page.waitForTimeout(400);
}

async function toStyleStep(page: Page) {
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Continue' }).click();
    if (await page.getByText('legacy API definition').isVisible().catch(() => false)) return;
    await page.waitForTimeout(800);
    if (await page.getByText('legacy API definition').isVisible().catch(() => false)) return;
    await page.locator('input[name="x-tyk-api-gateway.info.name"]').fill('Acme Bookings API');
    await page.waitForTimeout(800);
  }
  throw new Error('The API Style step did not open');
}

test('create API: overview step', async ({ page }) => {
  await startClassicApi(page);
  await shot(page, 'dashboard/classic-api/create-api-overview', {
    highlight: page.getByText('Standard web service API').locator('xpath=ancestor::*[contains(@class,"card") or self::label][1]'),
  });
});

test('create API: API style step', async ({ page }) => {
  await startClassicApi(page);
  await toStyleStep(page);
  const classic = page.getByText('legacy API definition').locator('xpath=ancestor::*[contains(@class,"card") or self::label][1]');
  await classic.click();
  await shot(page, 'dashboard/classic-api/create-api-style', { highlight: classic });
});

test('create API: authentication section', async ({ page }) => {
  await startClassicApi(page);
  await toStyleStep(page);
  await page.getByText('legacy API definition').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  // Finish opens the API Designer. Nothing is saved until you select Save.
  const heading = page.getByText('Authentication', { exact: true }).first();
  await heading.waitFor();
  const card = page.getByText('Authentication mode:').locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  await scrollToTop(heading, 170);
  await shot(page, 'dashboard/classic-api/authentication', { highlight: card, inset: true });
});

test('APIs list: API ID', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis');
  await stableApiList(page);
  const id = page.locator(API_ROWS, { hasText: seedNames.classicApi }).getByText('ID: acme-petstore').locator('xpath=..');
  await shot(page, 'dashboard/classic-api/api-id', { highlight: id });
});

// Keys use the Tyk OAS API, because a versioned Tyk Classic API also needs a version.
async function addKeyForOrders(page: Page) {
  await page.goto(env.dashboardUrl + '/keys/add');
  await page.getByText('CHOOSE API').click();
  const rows = page.locator('table tbody tr');
  await keepSeedRows(rows);
  await rows.filter({ hasText: seedNames.oasApi }).click();
  await page.getByText('Remove Access').first().waitFor();
}

test('key: behaviour on key expiry', async ({ page }) => {
  await addKeyForOrders(page);
  await page.getByText('2. Configurations').click();
  await page.getByText('Expires after specific period').click();
  await page.getByText('Retain key', { exact: true }).click();
  const label = page.getByText('Behaviour on key expiry', { exact: true });
  await label.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await shot(page, 'dashboard/keys/key-expiry-behaviour', {
    highlight: label.locator('xpath=ancestor::*[.//*[text()="Use API or gateway default"]][1]'),
  });
});

test('key: Key Successfully Generated', async ({ page }) => {
  await addKeyForOrders(page);
  // Return a fixed key instead of creating one, so the stack does not change.
  await page.route('**/graphql', async (route) => {
    if (!(route.request().postData() ?? '').includes('"createKey"')) return route.continue();
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          keys_create: {
            __typename: 'KeyData',
            key_hash: '5f3a9c2e7b14d860',
            key_id: 'eyJvcmciOiI2NGYxYzBhMmU0YjBkMWEyYjNjNGQwMDAiLCJpZCI6ImFjbWUtZXhhbXBsZS1rZXkiLCJoIjoibXVybXVyNjQifQ==',
            data: { __typename: null, basic_auth_data: { __typename: null, user: null, password: null } },
          },
        },
      }),
    });
  });
  await page.getByRole('button', { name: 'Create Key' }).click();
  await page.getByText('Your key has been created').waitFor();
  // Hide the "Key has been successfully created" notification.
  await page.getByText('Key has been successfully created').evaluateAll((els) => els.forEach((e) => ((e.closest('[class*=toast], [class*=notification]') as HTMLElement ?? e as HTMLElement).style.visibility = 'hidden')));
  await page.waitForTimeout(800);
  await shot(page, 'dashboard/keys/key-created');
});

async function openPolicies(page: Page) {
  await page.goto(env.dashboardUrl + '/policies');
  await keepSeedRows(page.locator('table tbody tr'));
  await fixObjectIds(page.locator('table'));
}

test('policies list', async ({ page }) => {
  await openPolicies(page);
  await shot(page, 'dashboard/policies/policy-list', { highlight: page.getByText('Add Policy') });
});

async function addPolicyForPetstore(page: Page) {
  await page.goto(env.dashboardUrl + '/policies/add');
  const rows = page.locator('table tbody tr');
  await keepSeedRows(rows);
  return rows.filter({ hasText: seedNames.classicApi });
}

test('policy: select an API', async ({ page }) => {
  const row = await addPolicyForPetstore(page);
  await shot(page, 'dashboard/policies/policy-select-api', { highlight: row, inset: true });
});

test('policy: global limits and quota', async ({ page }) => {
  const row = await addPolicyForPetstore(page);
  await row.click();
  await page.getByText('Remove Access').first().waitFor();
  const heading = page.getByText('Global Limits and Quota').first();
  await heading.click();
  await page.getByText('Rate Limiting', { exact: true }).waitFor();
  await scrollToTop(heading, 170);
  await shot(page, 'dashboard/policies/policy-global-limits', {
    highlight: heading.locator('xpath=ancestor::*[.//*[text()="Policy Partitioning"]][1]'),
    inset: true,
  });
});

test('policy: behaviour on key expiry', async ({ page }) => {
  const row = await addPolicyForPetstore(page);
  await row.click();
  await page.getByText('2.Configurations').click();
  await page.getByText('Expires after specific period').click();
  await page.getByText('Retain key', { exact: true }).click();
  const label = page.getByText('Behaviour on key expiry', { exact: true });
  await label.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await shot(page, 'dashboard/policies/policy-expiry-behaviour', {
    highlight: label.locator('xpath=ancestor::*[.//*[text()="Use API or gateway default"]][1]'),
  });
});

test('import API: OpenAPI', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  await page.locator('.monaco-editor').first().waitFor();
  await hideEditorScrollbars(page);
  await shot(page, 'dashboard/import/import-api', { highlight: page.getByText('openAPI', { exact: true }).locator('xpath=ancestor::label[1]') });
});

test('import API: WSDL', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  await page.getByText('WSDL/XML').click();
  await page.getByText('Paste API Definition').waitFor();
  await hideEditorScrollbars(page);
  await shot(page, 'dashboard/import/import-api-wsdl', { highlight: page.getByText('WSDL/XML').locator('xpath=ancestor::label[1]') });
});

test('import API: OpenAPI 2.0 upstream URL', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  await page.locator('.monaco-editor').first().click();
  const doc = {
    swagger: '2.0',
    info: { title: 'Acme Catalog API', version: '1.0.0' },
    basePath: '/v1',
    paths: { '/products': { get: { responses: { '200': { description: 'OK' } } } } },
  };
  // One line, because the editor indents typed new lines.
  await page.keyboard.insertText(JSON.stringify(doc));
  await page.keyboard.press('Home');
  const upstream = page.locator('input[name="upstreamURLSwagger"]');
  await upstream.waitFor();
  await page.getByText('OpenAPI v2 format detected.').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.locator('.monaco-editor textarea').evaluate((e) => (e as HTMLElement).blur());
  await hideEditorScrollbars(page);
  await shot(page, 'dashboard/import/import-oas2-upstream', { highlight: upstream });
});

async function openPetstoreDesigner(page: Page) {
  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByRole('button', { name: 'Actions' }).waitFor();
}

test('import new version: Actions menu', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByRole('button', { name: 'Actions' }).click();
  const item = page.getByText('Import new version');
  await item.waitFor();
  await shot(page, 'dashboard/import/import-version-menu', { highlight: item });
});

test('import new version: dialog', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByRole('button', { name: 'Actions' }).click();
  await page.getByText('Import new version').click();
  await page.keyboard.press('Escape').catch(() => {});
  const dialog = page.getByText('Import API Version', { exact: true }).first();
  await dialog.waitFor();
  const name = page.getByText('API Version Name').locator('xpath=following::input[1]');
  await name.fill('v3');
  await page.waitForTimeout(1000);
  await hideEditorScrollbars(page);
  await shot(page, 'dashboard/import/import-version-dialog', { highlight: name });
});

test('Endpoint Designer: select a version', async ({ page }) => {
  await openPetstoreDesigner(page);
  await page.getByText('Endpoint Designer', { exact: true }).click();
  const select = page.getByText('Edit Version:').locator('xpath=following::select[1]');
  await select.selectOption({ label: 'v2' });
  await page.waitForTimeout(1500);
  await shot(page, 'dashboard/classic-api/endpoint-designer-version', { highlight: select });
});
