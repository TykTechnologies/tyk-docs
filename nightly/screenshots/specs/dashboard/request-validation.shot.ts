// Screenshots for api-management/traffic-transformation/request-validation.mdx
import { test } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import {
  openOasEndpoint,
  addOasMiddleware,
  openClassicApi,
  addClassicEndpoint,
  openClassicPluginList,
  addClassicPlugin,
  typeCode,
  hideMonacoScrollbars,
} from '../../lib/middleware-designer';

const DIR = 'dashboard/middleware';

const sampleOasYaml = `openapi: 3.0.3
info:
  title: Acme Users API
  version: 1.0.0
servers:
  - url: http://httpbin.org/
paths:
  /register:
    post:
      operationId: registerUser
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                firstname:
                  type: string
                lastname:
                  type: string
      responses:
        '200':
          description: OK`;

const sampleJsonSchema = JSON.stringify(
  {
    type: 'object',
    properties: {
      firstname: {
        type: 'string',
        description: "The person's first name",
      },
      lastname: {
        type: 'string',
        description: "The person's last name",
      },
    },
  },
  null,
  2,
);

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Tyk OAS: import OpenAPI with request validation enabled', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/import');
  const editor = page.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, sampleOasYaml);
  const opt = page.getByText('Enable Request Validation', { exact: true });
  await opt.waitFor();
  const row = opt.locator('xpath=ancestor::*[.//input[@type="checkbox"]][1]');
  await row.locator('input[type="checkbox"]').locator('xpath=..').click();
  await hideEditorScrollbars(page);
  await scrollToTop(page.getByText('Automatic configuration options', { exact: true }).first(), 130);
  await shot(page, `${DIR}/tyk-oas-validate-request-import`, { highlight: row, inset: true });
});

test('Tyk OAS: Validate request middleware settings', async ({ page }) => {
  await openOasEndpoint(page, 'acme-orders', '/orders/{orderId}');
  const modal = await addOasMiddleware(page, 'Validate request');
  await modal.getByText('Error returned', { exact: true }).waitFor();
  await modal.locator('.monaco-editor').first().waitFor();
  await page.waitForTimeout(300);
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  await shot(page, `${DIR}/tyk-oas-validate-request-config`);
});

test('Tyk Classic: select the Validate JSON plugin', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await addClassicEndpoint(page, '/register', 'POST');
  const option = await openClassicPluginList(page, 'Validate JSON');
  await shot(page, `${DIR}/classic-validate-json-select`, { highlight: option, inset: true });
});

test('Tyk Classic: Validate JSON settings', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await addClassicEndpoint(page, '/register', 'POST');
  const panel = await addClassicPlugin(page, 'Validate JSON');
  const editor = panel.locator('.monaco-editor').first();
  await editor.waitFor();
  await typeCode(page, editor, sampleJsonSchema);
  await hideEditorScrollbars(page);
  await scrollToTop(panel, 230);
  await shot(page, `${DIR}/classic-validate-json-config`, { highlight: panel });
});
