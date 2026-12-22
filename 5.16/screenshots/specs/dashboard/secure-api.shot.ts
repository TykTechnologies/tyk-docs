// Screenshots for getting-started/secure-api.mdx
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { keepSeedRows, fixObjectIds } from '../../lib/lists';
import { openOasEndpoints, typeInto } from '../../lib/designer';
import { addOasMiddleware, oasMiddlewareCard, typeCode, hideMonacoScrollbars } from '../../lib/middleware-designer';

const DIR = 'dashboard/getting-started';

test.beforeEach(async ({ page }) => {
  await login(page);
});

// Collapses every sidebar accordion except those listed in `expanded`.
async function setSidebarSections(page: Page, expanded: string[] = []) {
  await page.locator('.sidebar-content > .menu-item').first().waitFor();
  const items = page.locator('.sidebar-content > .menu-item');
  const count = await items.count();
  for (let i = 0; i < count; i++) {
    const item = items.nth(i);
    const header = item.locator('> .menu-header');
    const arrow = header.locator('.arrow i');
    if ((await arrow.count()) === 0) continue;
    const label = ((await header.locator('.text').textContent()) ?? '').trim();
    const cls = (await arrow.getAttribute('class')) ?? '';
    const isExpanded = cls.includes('fa-chevron-up');
    const wantExpanded = expanded.includes(label);
    if (isExpanded !== wantExpanded) {
      await header.click();
    }
  }
  await page.waitForTimeout(200);
}

test('Add Key: select policy and create key', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/keys/add');
  await page.locator('table tbody tr').first().waitFor();
  await setSidebarSections(page, ['API Security']);
  const rows = page.locator('table tbody tr');
  await keepSeedRows(rows);
  await fixObjectIds(page.locator('table'));
  await rows.filter({ hasText: 'Acme Orders Gold' }).click();
  await page.getByText('Remove Access').first().waitFor();

  // Re-expand the Apply Policy collapsible panel so both the policy list and selected policy are visible.
  await page.locator('h3.tyk-panel__header.collapsable').first().click();
  await page.waitForTimeout(300);
  await keepSeedRows(page.locator('table tbody tr'));
  await fixObjectIds(page.locator('table'));
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/create-key-policy`, {
    highlight: page.getByRole('button', { name: 'Create Key' }),
  });
});

test('Add Key: configure key rate limiting', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/keys/add');
  await page.locator('table tbody tr').first().waitFor();
  await setSidebarSections(page, ['API Security']);

  await page.getByText('CHOOSE API').click();
  await page.waitForTimeout(300);
  const apiRows = page.locator('table tbody tr');
  await keepSeedRows(apiRows);
  await apiRows.filter({ hasText: 'Acme Orders API' }).click();
  await page.getByText('Remove Access').first().waitFor();
  await page.waitForTimeout(300);

  await page.getByText('Global Limits and Quota', { exact: false }).first().click();
  await page.waitForTimeout(300);

  const disableCb = page.locator('input[name="disableRateLimit"]').first();
  if (await disableCb.isVisible().catch(() => false)) {
    if (await disableCb.isChecked()) {
      await page.getByText('Disable rate limiting', { exact: false }).first().click();
      await page.waitForTimeout(200);
    }
  }
  await page.locator('input[name="rate"]').first().fill('3');
  await page.locator('input[name="per"]').first().fill('10');

  const rateLimitCol = page
    .getByText('Rate Limiting', { exact: true })
    .first()
    .locator('xpath=ancestor::*[.//*[contains(text(),"Per (seconds)")]] [1]');
  await rateLimitCol.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/key-rate-limit`, { highlight: rateLimitCol });
});

test('Key Management: delete an API key', async ({ page }) => {
  await page.route('**/graphql', async (route) => {
    const post = route.request().postData() ?? '';
    if (!post.includes('"operationName":"keys"')) return route.continue();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          keys: {
            __typename: 'KeysDetailed',
            pages: 1,
            keys: [
              {
                __typename: 'KeyDetailed',
                key_id: '1d8cb5fb7c93693e',
                key_hash: '1d8cb5fb7c93693e',
                data: {
                  __typename: 'KeyDataDetails',
                  alias: 'acme-orders-rate-limit',
                  allowance: 3,
                  expires: 0,
                  date_created: '2026-12-01T09:00:00Z',
                  tags: [],
                  apply_policies_data: [{ __typename: 'PolicyName', name: 'Acme Orders Gold' }],
                },
              },
              {
                __typename: 'KeyDetailed',
                key_id: '744354813d2657c2',
                key_hash: '744354813d2657c2',
                data: {
                  __typename: 'KeyDataDetails',
                  alias: 'acme-orders',
                  allowance: 5000,
                  expires: 0,
                  date_created: '2026-12-01T08:45:00Z',
                  tags: [],
                  apply_policies_data: [{ __typename: 'PolicyName', name: 'Acme Orders Gold' }],
                },
              },
            ],
          },
        },
      }),
    });
  });

  await page.goto(env.dashboardUrl + '/keys');
  await page.getByText('acme-orders-rate-limit').waitFor();
  await setSidebarSections(page, ['API Security']);
  await page.waitForTimeout(300);

  const deleteIcon = page.locator('table tbody tr').first().locator('td').last().locator('button').first();
  await shot(page, `${DIR}/delete-key`, { highlight: deleteIcon });
});

test('Tyk OAS API: /xml endpoint with response transformation middleware', async ({ page }) => {
  await openOasEndpoints(page, 'acme-orders');
  await setSidebarSections(page, ['API Management']);

  // Add GET /xml endpoint in client-side edit mode (never saved).
  await page.getByRole('button', { name: 'Add Endpoint' }).first().click();
  // The dialog moves to the centre after it opens.
  await page.waitForTimeout(1500);
  const addEpModal = page.locator('.tyk-modal.opened');
  await addEpModal.getByText('Select Method').click();
  await page.locator('li').filter({ hasText: /^GET$/ }).click();
  await typeInto(addEpModal.locator('input[name="path"]'), '/xml');
  await typeInto(addEpModal.locator('input[name="meta.summary"]'), 'Transform XML response to JSON');
  await addEpModal.getByRole('button', { name: 'Add Endpoint' }).click();
  await addEpModal.waitFor({ state: 'hidden' });
  await page.waitForTimeout(500);

  // Select GET /xml in the endpoints list.
  await page.getByText('/xml', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Add Middleware' }).first().waitFor();

  // Add Allow list (request middleware).
  const allowCard = await oasMiddlewareCard(page, 'Allow list');
  await allowCard.click();
  await page.locator('.tyk-modal.opened .tyk-modal__footer button, .tyk-modal.opened button.tyk-button--primary').last().click();
  await page.waitForTimeout(400);
  if (await page.locator('.tyk-modal.opened').isVisible().catch(() => false)) {
    await page.locator('.tyk-modal.opened .tyk-modal__footer button.tyk-button--primary').last().click();
    await page.waitForTimeout(400);
  }

  // Add Response body transform (XML -> JSON).
  const bodyModal = await addOasMiddleware(page, 'Response body transform');
  await bodyModal
    .getByText('Body Format', { exact: true })
    .locator('xpath=following::*[contains(@class,"tyk-combobox") or self::input][1]')
    .click();
  await page.locator('li').filter({ hasText: /^XML$/ }).first().click();
  const editor = bodyModal.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, '{\n  "title": "{{.slideshow.title}}",\n  "author": "{{.slideshow.author}}"\n}');
  await hideMonacoScrollbars(page);
  await bodyModal.getByRole('button', { name: 'Add Middleware' }).click();
  await bodyModal.waitFor({ state: 'hidden' });
  await page.waitForTimeout(400);

  // Add Response header transform (Content-Type: application/json).
  const headerModal = await addOasMiddleware(page, 'Response header transform');
  await headerModal.getByRole('button', { name: 'New Header' }).first().waitFor();
  await headerModal.getByRole('button', { name: 'New Header' }).first().click();
  await headerModal.getByRole('button', { name: 'New Header' }).nth(1).click();
  await typeInto(headerModal.locator('input[placeholder="Enter header name"]').nth(0), 'Content-Type');
  await typeInto(headerModal.locator('input[placeholder="Enter header value"]').first(), 'application/json');
  await typeInto(headerModal.locator('input[placeholder="Enter header name"]').nth(1), 'X-Internal-Xml');
  await headerModal.getByRole('button', { name: 'Add Middleware' }).click();
  await headerModal.waitFor({ state: 'hidden' });
  await page.waitForTimeout(500);

  // Dismiss any transient validation toast from Dashboard 5.16 middleware dialog blur handling.
  const errToast = page.getByText('Please fix the errors before updating the middleware');
  if (await errToast.isVisible().catch(() => false)) {
    const alertBox = page.locator('[role="alert"]').filter({ has: errToast }).first();
    await alertBox.locator('button, i, svg, [class*="close"]').last().click().catch(() => {});
    await errToast.waitFor({ state: 'hidden', timeout: 2000 }).catch(async () => {
      await page.addStyleTag({ content: '[role="alert"] { display: none !important; }' });
    });
  }

  const bodyCard = page
    .getByText('Response body transform', { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"card") or .//button[normalize-space(.)="Edit"]][1]');
  await bodyCard.waitFor();
  await shot(page, `${DIR}/xml-endpoint-transform`, { highlight: bodyCard });
});
