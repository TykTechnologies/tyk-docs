// Screenshots for api-management/plugins/rich-plugins.mdx and snippets/grpc-include.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/plugins';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk Classic: Bundle filename in Plugin Options', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Advanced Options');
  const heading = page.getByText('Plugin Options', { exact: true }).first();
  await heading.waitFor();
  const section = heading.locator('xpath=ancestor::div[.//input][1]');
  await section.locator('input').first().fill('bundle.zip');
  await scrollToTop(heading, 220);
  await shot(page, `${DIR}/classic-plugin-bundle-filename`, { highlight: section });
});

test('Tyk Classic: custom authentication mode', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Core Settings');
  const label = page.getByText('Authentication mode:', { exact: true }).first();
  const select = label.locator('xpath=following::select[1]');
  await select.selectOption({ label: 'Custom authentication (Python, CoProcess and JSVM plugins)' });
  await scrollToTop(label, 260);
  await shot(page, `${DIR}/classic-custom-auth-mode`, { highlight: select });
});
