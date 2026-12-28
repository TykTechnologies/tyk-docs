// Screenshots for api-management/traffic-transformation/request-headers.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { oasApiLevelHeaders, oasEndpointHeaders, classicGlobalHeaders, classicEndpointHeaders, classicModifyHeadersOption } from '../../lib/headers';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: API-level request header transform', async ({ page }) => {
  const card = await oasApiLevelHeaders(page, 'Transform request headers');
  await shot(page, `${DIR}/tyk-oas-request-headers-api-level`, { highlight: card, inset: true });
});

test('Tyk OAS: endpoint-level request header transform', async ({ page }) => {
  await oasEndpointHeaders(page, 'Request header transform');
  await shot(page, `${DIR}/tyk-oas-request-headers-endpoint`);
});

test('Tyk Classic: API-level request headers', async ({ page }) => {
  const panel = await classicGlobalHeaders(page, 'Request Headers');
  await shot(page, `${DIR}/classic-request-headers-global`, { highlight: panel.getByText('Request Headers', { exact: true }).first() });
});

test('Tyk Classic: Modify headers plugin, Request tab', async ({ page }) => {
  const panel = await classicEndpointHeaders(page, 'Request');
  await shot(page, `${DIR}/classic-request-headers-endpoint`, { highlight: panel.getByText('Request', { exact: true }).first() });
});

// Also used by response-headers.mdx.
test('Tyk Classic: select the Modify headers plugin', async ({ page }) => {
  const option = await classicModifyHeadersOption(page);
  await shot(page, `${DIR}/classic-modify-headers-select`, { highlight: option, inset: true });
});
