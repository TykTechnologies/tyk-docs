// Screenshots for api-management/traffic-transformation/do-not-track.mdx
import { test } from '@playwright/test';
import { login, shot } from '../../lib/shot';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  openClassicPluginList,
} from '../../lib/middleware-designer';
import { globex } from '../../lib/seed';

const DIR = 'dashboard/middleware';

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: Do not track endpoint added to the endpoint', async ({ page }) => {
  await openOasEndpoint(page, globex.oasApi.id, globex.oasApi.endpoint.path);
  await addOasMiddleware(page, 'Do not track endpoint');
  const card = page.locator('div, li, article').filter({ has: page.getByText('Do not track endpoint', { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Remove', exact: true }) }).last();
  await card.waitFor();
  await shot(page, `${DIR}/tyk-oas-do-not-track-added`, { highlight: card });
});

test('Tyk Classic: select the Do not track endpoint plugin', async ({ page }) => {
  await openClassicApi(page, globex.classicApi.id, 'Endpoint Designer');
  await addClassicEndpoint(page, '/anything');
  const option = await openClassicPluginList(page, 'Do not track endpoint', 'Do not track');
  await shot(page, `${DIR}/classic-do-not-track-select`, { highlight: option, inset: true });
});
