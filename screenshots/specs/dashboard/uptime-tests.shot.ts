// Screenshots for planning-for-production/ensure-high-availability/uptime-tests.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openClassicApi } from '../../lib/middleware-designer';

const DIR = 'dashboard/classic-api';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Uptime Tests tab and Path Details dialog', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Uptime Tests');

  const addBtn = page.getByRole('button', { name: /^Add$/i }).first();
  await addBtn.waitFor();
  await shot(page, `${DIR}/uptime-tests-tab`, { highlight: addBtn });

  await addBtn.click();
  const modal = page.locator('.tyk-modal.opened, .modal.in, .modal.show, [role="dialog"]').first();
  await modal.waitFor();

  await modal.locator('input[name="path"]').fill('http://internal-service.local/health');
  await modal.locator('select[name="withMethod"]').selectOption('POST');
  await modal.locator('textarea').fill('{"foo": "bar"}');
  await modal.locator('input[name="headerName"]').fill('X-Custom-Header');
  await modal.locator('input[name="headerValue"]').fill('value');
  await modal.getByRole('button', { name: /^Add$/i }).first().click();
  await modal.getByText('X-Custom-Header', { exact: false }).waitFor();

  const modalAddBtn = modal.getByRole('button', { name: /^Add$/i }).last();
  await shot(page, `${DIR}/uptime-tests-path-details`, { highlight: modalAddBtn });
});
