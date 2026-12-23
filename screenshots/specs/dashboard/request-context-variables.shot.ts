// Screenshots for api-management/traffic-transformation/request-context-variables.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasSettings, scrollToTop } from '../../lib/designer';
import { openClassicApi, openOasEndpoint, addOasMiddleware, setValue } from '../../lib/middleware-designer';

const DIR = 'dashboard/middleware';

const exampleHeaders = [
  { name: 'x-remote-addr', value: '$tyk_context.remote_addr' },
  { name: 'x-token', value: '$tyk_context.token' },
  { name: 'x-jwt-sub', value: '$tyk_context.jwt_claims_sub' },
  { name: 'x-part-path', value: '$tyk_context.path_parts' },
  { name: 'x-req-id', value: '$tyk_context.request_id' },
  { name: 'x-trace-id', value: '$tyk_context.tyk_trace_id' },
];

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Context variables syntax in Request header transform', async ({ page }) => {
  await openOasEndpoint(page, 'acme-orders', '/orders');
  const dialog = await addOasMiddleware(page, 'Request header transform');
  await dialog.getByRole('button', { name: 'New Header' }).first().waitFor();

  const addSection = dialog
    .locator('div')
    .filter({ has: page.getByText('Add request headers', { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'New Header' }) })
    .last();

  const addButton = addSection.getByRole('button', { name: 'New Header' }).first();
  const names = addSection.locator('input[placeholder="Enter header name"]');
  const values = addSection.locator('input[placeholder="Enter header value"]');

  // The table renders rows in reverse order, so add in reverse to display top-to-bottom.
  const rows = [...exampleHeaders].reverse();
  for (let i = 0; i < rows.length; i++) {
    await addButton.click();
    await names.nth(i).waitFor();
    await setValue(names.nth(i), rows[i].name);
    await setValue(values.nth(i), rows[i].value);
  }

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(300);

  await shot(page, `${DIR}/context-variables-syntax`, { highlight: addSection, inset: true });
});

test('Tyk OAS: Context variables toggle in Middleware settings', async ({ page }) => {
  await openOasSettings(page, 'acme-orders');

  const label = page.getByText('Context variables', { exact: true }).first();
  await label.waitFor();
  const card = label.locator(
    'xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"card") or contains(@class,"section") or contains(@class,"item")][1]',
  );
  const middlewareHeading = page.getByText('Middleware', { exact: true }).first();
  await scrollToTop(middlewareHeading, 185);
  await page.waitForTimeout(200);

  await card.locator('.tyk-toggle__item label').first().click();

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/context-variables-oas-toggle`, { highlight: card });
});

test('Tyk Classic: Enable context variables in Advanced Options', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Advanced Options');

  const heading = page.getByText('Context Variables', { exact: true }).first();
  await heading.waitFor();
  const panel = heading.locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  const checkbox = panel.locator('input[type="checkbox"]').first();
  if (!(await checkbox.isChecked())) {
    await panel.getByText('Enable context variables', { exact: true }).click();
  }

  await scrollToTop(panel, 220);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/context-variables-classic-toggle`, { highlight: panel });
});
