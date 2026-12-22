// Screenshots for platform-management/api-categories.mdx
import { test } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { stableApiList } from '../../lib/lists';

const STUB_CATEGORIES = {
  categories: [
    { name: 'global', count: 2 },
    { name: 'staging', count: 2 },
  ],
};

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('OAS API Designer: Access tab categories', async ({ page }) => {
  await page.route('**/api/apis/categories', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(STUB_CATEGORIES) }),
  );
  await page.route('**/api/apis/oas/acme-orders/categories', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ categories: ['global'] }) }),
  );
  await page.goto(`${env.dashboardUrl}/apis/oas/acme-orders`);
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
  await page.getByRole('link', { name: 'Access' }).click();
  const desc = page.getByText('API categories enable you to group APIs');
  await desc.waitFor();
  const card = desc.locator('xpath=ancestor::div[contains(@class,"card") or contains(@class,"panel") or contains(@class,"wrapper")][1]');
  const combobox = card.locator('.tyk-combobox2').first();
  await combobox.waitFor();
  await page.waitForTimeout(300);
  await combobox.locator('input').first().click();
  await page.waitForTimeout(400);
  await shot(page, 'dashboard/classic-api/api-categories-oas');
});

test('Classic API Designer: API Settings categories', async ({ page }) => {
  await page.route('**/api/apis/categories', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(STUB_CATEGORIES) }),
  );
  await page.route('**/api/apis/acme-petstore', async (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    const response = await route.fetch();
    const json = await response.json();
    if (json?.api_definition?.name) {
      json.api_definition.name = 'Acme Petstore API #global #staging';
    }
    await route.fulfill({ response, json });
  });
  await page.goto(`${env.dashboardUrl}/apis/designer/acme-petstore`);
  await page.getByText('API Settings', { exact: true }).waitFor();
  const catInputBox = page.locator('tyk-tags-input .select2-selection').first();
  await catInputBox.waitFor();
  await catInputBox.locator('.select2-selection__choice', { hasText: '#global (2 APIs)' }).waitFor();
  await shot(page, 'dashboard/classic-api/api-categories-classic', { highlight: catInputBox });
});

test('Created APIs: filter by API category', async ({ page }) => {
  await page.route('**/api/apis/categories', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(STUB_CATEGORIES) }),
  );

  let taggedApis: any[] = [];
  await page.route('**/graphql', async (route) => {
    const raw = route.request().postData() ?? '';
    let body: any = null;
    try {
      body = JSON.parse(raw);
    } catch {
      return route.continue();
    }
    if (body?.operationName !== 'apis') return route.continue();

    const category = body?.variables?.q?.category;
    if (category === 'staging' && taggedApis.length > 0) {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            apis: {
              apis: taggedApis,
              total_pages: 1,
              stats: { total_apis: taggedApis.length, compliant: 0, non_compliant: 0, unassessed: taggedApis.length, __typename: null },
              __typename: 'ApiDefinitions',
            },
          },
        }),
      });
    }

    const response = await route.fetch();
    const json = await response.json();
    const list = json?.data?.apis?.apis;
    if (Array.isArray(list)) {
      for (const item of list) {
        if (item.api_id === 'acme-orders' || item.api_id === 'acme-petstore') {
          item.categories = ['staging', 'global'];
        }
      }
      const matched = list.filter((item: any) => item.api_id === 'acme-orders' || item.api_id === 'acme-petstore');
      if (matched.length === 2) taggedApis = matched;
    }
    await route.fulfill({ response, json });
  });

  await page.goto(`${env.dashboardUrl}/apis`);
  await page.getByText('Acme Inventory API', { exact: true }).waitFor();
  const label = page.getByText('API Category:', { exact: true });
  const filterGroup = label.locator('xpath=..');
  await filterGroup.locator('.tyk-form-control').first().click();
  await page.waitForTimeout(400);
  const opt = page.locator('.tyk-combobox2__list-item, [role=option], li').filter({ hasText: /staging/i }).first();
  await opt.waitFor();
  await opt.click();
  await page.getByText('Acme Inventory API', { exact: true }).waitFor({ state: 'detached' });
  await page.waitForTimeout(300);
  await stableApiList(page);
  await shot(page, 'dashboard/classic-api/api-categories-filter', { highlight: filterGroup });
});
