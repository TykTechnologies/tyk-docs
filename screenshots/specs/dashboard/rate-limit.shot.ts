// Screenshots for api-management/rate-limit.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { openOasEndpoint, addOasMiddleware, setValue } from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Rate limit middleware settings', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  const modal = await addOasMiddleware(page, 'Rate limit');
  const inputs = modal.locator('input:not([type="checkbox"])');
  await inputs.first().waitFor();
  await setValue(inputs.nth(0), '120');
  await setValue(inputs.nth(1), '2m');
  await shot(page, `${DIR}/tyk-oas-rate-limit-config`);
});
