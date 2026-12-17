// Screenshots for api-management/traffic-transformation/response-headers.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import { oasApiLevelHeaders, oasEndpointHeaders, classicGlobalHeaders, classicEndpointHeaders } from '../../lib/headers';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: API-level response header transform', async ({ page }) => {
  const card = await oasApiLevelHeaders(page, 'Transform response headers');
  await shot(page, `${DIR}/tyk-oas-response-headers-api-level`, { highlight: card, inset: true });
});

test('Tyk OAS: endpoint-level response header transform', async ({ page }) => {
  await oasEndpointHeaders(page, 'Response header transform');
  await shot(page, `${DIR}/tyk-oas-response-headers-endpoint`);
});

test('Tyk Classic: API-level response headers', async ({ page }) => {
  const panel = await classicGlobalHeaders(page, 'Response Headers');
  await shot(page, `${DIR}/classic-response-headers-global`, { highlight: panel.getByText('Response Headers', { exact: true }).first() });
});

test('Tyk Classic: Modify headers plugin, Response tab', async ({ page }) => {
  const panel = await classicEndpointHeaders(page, 'Response');
  await shot(page, `${DIR}/classic-response-headers-endpoint`, { highlight: panel.getByText('Response', { exact: true }).first() });
});
