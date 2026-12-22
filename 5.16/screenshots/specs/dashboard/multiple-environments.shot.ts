// Screenshots for api-management/multiple-environments.mdx
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { stableApiList, keepSeedRows } from '../../lib/lists';
import { hideEditorScrollbars, scrollToTop } from '../../lib/designer';
import { typeCode } from '../../lib/middleware-designer';
import { seedNames } from '../../lib/seed';

const API_ROWS = '.cp-grouped-accordion > .tyk-accordion__item';

const sampleTykDefinition = JSON.stringify(
  {
    name: 'Acme Petstore API',
    slug: 'acme-petstore',
    api_id: 'acme-petstore',
    use_keyless: false,
    use_standard_auth: true,
    active: true,
    proxy: {
      listen_path: '/acme-petstore/',
      target_url: 'http://httpbin.org/',
      strip_listen_path: true,
    },
  },
  null,
  2,
);

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('export API from the APIs list Actions menu', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis');
  await stableApiList(page);
  const row = page.locator(API_ROWS, { hasText: seedNames.classicApi });
  await row.getByRole('button', { name: 'Actions' }).click();
  const exportItem = page
    .locator('.tyk-dropdown-menu, [class*=dropdown], [role=menu]')
    .filter({ visible: true })
    .getByText('Export', { exact: true })
    .first()
    .locator('xpath=ancestor-or-self::*[self::li or self::button or self::a][1]');
  await exportItem.waitFor();
  await shot(page, 'dashboard/import/multi-env-export-api', { highlight: exportItem, inset: true });
});

test('import API: TykAPI definition', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  await page.locator('.monaco-editor').first().waitFor();
  const tykLabel = page.locator('label').filter({ hasText: /^API$/ }).first();
  await tykLabel.click();
  await page.waitForTimeout(800);
  const editor = page.locator('.monaco-editor').filter({ visible: true }).first();
  await editor.locator('.view-lines').waitFor();
  await typeCode(page, editor, sampleTykDefinition);
  await hideEditorScrollbars(page);
  // Hide the Monaco minimap and stale OpenAPI schema squiggles after switching to TykAPI.
  await page.addStyleTag({
    content: '.monaco-editor .minimap, .monaco-editor .squiggly-warning, .monaco-editor .squiggly-error { visibility: hidden !important; }',
  });
  await scrollToTop(page.getByText('Import Type', { exact: true }), 160);
  await shot(page, 'dashboard/import/multi-env-import-tyk-api', { highlight: tykLabel });
});

async function openPoliciesWithIds(page: Page, ids: string[]) {
  await page.goto(env.dashboardUrl + '/policies');
  const rows = page.locator('table tbody tr');
  await keepSeedRows(rows);
  await rows.evaluateAll((trs, fixedIds) => {
    const visible = trs.filter((tr) => (tr as HTMLElement).style.display !== 'none');
    visible.forEach((tr, i) => {
      const id = fixedIds[i] ?? fixedIds[fixedIds.length - 1];
      const wrapper = tr.querySelector('.id-label .tyk-tooltip__wrapper');
      if (wrapper) wrapper.textContent = id.slice(0, 15) + '...';
      const btn = tr.querySelector('.id-label button[copy]');
      if (btn) btn.setAttribute('copy', id);
    });
  }, ids);
  return rows.filter({ hasText: 'Acme Petstore Standard' }).locator('.id-label .tyk-tooltip__wrapper').first();
}

test('policies: Policy IDs in source environment', async ({ page }) => {
  const idText = await openPoliciesWithIds(page, [
    '5ed7d76c5d6583000105b002',
    '5eb1b133e7644400013e54ec',
  ]);
  await shot(page, 'dashboard/policies/multi-env-policy-id-before', { highlight: idText });
});

test('policies: Policy IDs in target environment after migration', async ({ page }) => {
  const idText = await openPoliciesWithIds(page, [
    '5f03be2ce043fd000177b048',
    '5f03be2ce043fe000177b047',
  ]);
  await shot(page, 'dashboard/policies/multi-env-policy-id-after', { highlight: idText });
});
