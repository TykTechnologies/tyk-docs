// Screenshots for key-concepts/tcp-proxy.mdx
import { test, expect } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { scrollToTop, typeInto } from '../../lib/designer';
import { openClassicApi } from '../../lib/middleware-designer';

const DIR = 'dashboard/classic-api';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Classic API Designer: Core Settings Protocol and Port', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Core Settings');

  const protocolLabel = page.getByText('Protocol', { exact: true }).first();
  await protocolLabel.waitFor();

  const box = protocolLabel.locator('xpath=ancestor::div[contains(@class,"well")][1]');
  await box.locator('select').first().selectOption('tcp');
  await page.waitForTimeout(300);

  const portInput = box.locator('input[placeholder="Default Port"]');
  await typeInto(portInput, '30001');
  await expect(portInput).toHaveValue('30001');

  await scrollToTop(box, 190);
  await shot(page, `${DIR}/tcp-proxy-protocol-and-port`, { highlight: box });
});
