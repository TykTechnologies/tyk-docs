// Screenshots for api-management/graphql.mdx.
// All GraphQL/Federation APIs and debug responses are stubbed via page.route so
// the Dashboard stack is never mutated and every capture is deterministic.
import { test, expect, Page, Locator } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot, replaceText } from '../../lib/shot';
import { scrollToTop, hideEditorScrollbars } from '../../lib/designer';
import { hideMonacoScrollbars } from '../../lib/middleware-designer';
import { stableApiList } from '../../lib/lists';

const COUNTRIES_SCHEMA = `type Query {
  continents: [Continent!]!
  countries: [Country!]!
  country(code: ID!): Country
  languages: [Language!]!
}

type Continent {
  code: ID!
  name: String!
  countries: [Country!]!
}

type Country {
  code: ID!
  name: String!
  capital: String
  emoji: String!
  continent: Continent!
  languages: [Language!]!
  states: [State!]!
  coordinates: Coordinates
}

type Coordinates {
  latt: Float!
  longt: Float!
}

type Language {
  code: ID!
  name: String
  native: String
  rtl: Boolean!
}

type State {
  code: String
  name: String!
}`;

// Same Countries schema ordered so Coordinates, Continent, and Language appear
// at the top of the Field-Based Permissions panel (matching the docs examples).
const POLICY_SCHEMA = `type Coordinates {
  latt: Float!
  longt: Float!
}

type Continent {
  code: ID!
  name: String!
  countries: [Country!]!
}

type Language {
  code: ID!
  name: String
  native: String
  rtl: Boolean!
}

type Country {
  code: ID!
  name: String!
  capital: String
  emoji: String!
  continent: Continent!
  languages: [Language!]!
  states: [State!]!
  coordinates: Coordinates
}

type State {
  code: String
  name: String!
}

type Query {
  continents: [Continent!]!
  countries: [Country!]!
  country(code: ID!): Country
  languages: [Language!]!
}`;

const FIXED_ORG_ID = '64f1c0a2e4b0d1a2b3c4d100';
const FIXED_TIME = '2026-12-01T09:00:00Z';

function makeGraphqlDef(base: any) {
  const def = structuredClone(base);
  def.api_id = 'acme-countries-gql';
  def.name = 'Acme Countries GraphQL';
  def.slug = 'acme-countries-gql';
  def.use_keyless = false;
  def.use_standard_auth = true;
  def.auth = { auth_header_name: 'Authorization' };
  def.auth_configs = { authToken: { auth_header_name: 'Authorization' } };
  def.proxy.listen_path = '/acme-countries-gql/';
  def.proxy.target_url = 'https://countries.trevorblades.com/';
  def.version_data = {
    not_versioned: true,
    default_version: 'Default',
    versions: { Default: { name: 'Default', use_extended_paths: false, extended_paths: {} } },
  };
  def.graphql = {
    enabled: true,
    execution_mode: 'proxyOnly',
    version: '2',
    schema: COUNTRIES_SCHEMA,
    last_schema_update: '2026-12-01T07:00:00Z',
    type_field_configurations: null,
    playground: { enabled: true, path: '/playground' },
    engine: { field_configs: null, data_sources: null, global_headers: null },
    proxy: {
      features: { use_immutable_headers: true },
      auth_headers: { Authorization: 'Basic dXNlcjpwYXNzd29yZA==' },
      sse_use_post: false,
      request_headers: { 'X-Context-Path': '$tyk_context.path' },
      use_response_extensions: { on_error_forwarding: false },
      request_headers_rewrite: null,
    },
    subgraph: { sdl: '' },
    supergraph: { subgraphs: null, merged_sdl: '', global_headers: null, disable_query_batching: false },
    introspection: { disabled: false },
  };
  return def;
}

function makeSupergraphDef(base: any) {
  const def = makeGraphqlDef(base);
  def.api_id = 'acme-storefront-supergraph';
  def.name = 'Acme Storefront Supergraph';
  def.slug = 'acme-storefront-supergraph';
  def.proxy.listen_path = '/acme-storefront-supergraph/';
  def.graphql.execution_mode = 'supergraph';
  def.graphql.supergraph = {
    subgraphs: [
      { api_id: 'acme-users-subgraph', name: 'Acme Users Subgraph', url: 'http://users-service:4001/graphql', sdl: '' },
      { api_id: 'acme-products-subgraph', name: 'Acme Products Subgraph', url: 'http://products-service:4002/graphql', sdl: '' },
    ],
    merged_sdl: COUNTRIES_SCHEMA,
    global_headers: { 'X-Supergraph-Source': 'acme-gateway' },
    disable_query_batching: false,
  };
  return def;
}

async function stubGraphqlApi(page: Page, builder = makeGraphqlDef) {
  await page.route('**/api/apis/acme-petstore', async (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    const response = await route.fetch();
    const json = await response.json();
    json.api_definition = builder(json.api_definition);
    await route.fulfill({ response, json });
  });
}

async function startAddApiWizard(page: Page, apiName: string) {
  await page.goto(env.dashboardUrl + '/apis/add');
  const name = page.locator('input[name="x-tyk-api-gateway.info.name"]');
  await name.waitFor();
  await page.waitForTimeout(2500);
  await name.fill(apiName);
  await page.waitForTimeout(400);
}

async function continueWizardUntil(page: Page, apiName: string, expectedText: string) {
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Continue' }).click();
    if (await page.getByText(expectedText, { exact: false }).first().isVisible().catch(() => false)) return;
    await page.waitForTimeout(600);
    if (await page.getByText(expectedText, { exact: false }).first().isVisible().catch(() => false)) return;
    const name = page.locator('input[name="x-tyk-api-gateway.info.name"]');
    if (await name.isVisible().catch(() => false)) {
      await name.fill(apiName);
      await page.waitForTimeout(500);
    }
  }
  throw new Error(`Wizard step showing "${expectedText}" did not open`);
}

async function openPolicyWithGraphqlApi(page: Page) {
  await page.route('**/graphql', async (route) => {
    const post = route.request().postData() ?? '';
    const response = await route.fetch();
    if (!post.includes('"operationName":"apis"')) return route.fulfill({ response });
    const json = await response.json();
    const list = json?.data?.apis?.apis;
    if (Array.isArray(list) && list.length > 0) {
      const petstore = list.find((a: any) => a.api_id === 'acme-petstore') ?? list[0];
      const gql = structuredClone(petstore);
      gql.id = '64f1c0a2e4b0d1a2b3c4d199';
      gql.api_id = 'acme-countries-gql';
      gql.name = 'Acme Countries GraphQL';
      gql.slug = 'acme-countries-gql';
      gql.is_oas = false;
      gql.version_data = { not_versioned: true, __typename: null };
      gql.versions = [{ name: 'Default', endpoints: [], __typename: null }];
      gql.graphql = { enabled: true, execution_mode: 'proxyOnly', schema: POLICY_SCHEMA, __typename: null };
      json.data.apis.apis = [gql, ...list];
    }
    await route.fulfill({ response, json });
  });

  await page.goto(env.dashboardUrl + '/policies/add');
  const row = page.locator('table tbody tr', { hasText: 'Acme Countries GraphQL' }).first();
  await row.waitFor();
  await row.click();
  await page.getByText('Remove Access').first().waitFor();
  await page.waitForTimeout(400);
}

async function togglePolicyOption(heading: Locator) {
  const page = heading.page();
  const row = heading.locator('xpath=ancestor::div[.//*[contains(@class,"tyk-toggle")]][1]');
  const toggle = row.locator('.tyk-toggle__item label, .tyk-toggle label, .tyk-toggle__item, .tyk-toggle').first();
  await toggle.scrollIntoViewIfNeeded();
  await toggle.click();
  await page.waitForTimeout(400);
  // Enabling per-API limits disables Policy Partitioning and prompts to confirm.
  const confirmBtn = page.locator('.tyk-modal.opened').getByRole('button', { name: 'Confirm', exact: true });
  if (await confirmBtn.isVisible().catch(() => false)) {
    await confirmBtn.click();
    await page.waitForTimeout(400);
  }
}

function debugLog(level: string, msg: string, extra: Record<string, string> = {}) {
  return JSON.stringify({
    api_id: 'acme-countries-gql',
    api_name: 'Acme Countries GraphQL',
    level,
    msg,
    ...extra,
    org_id: FIXED_ORG_ID,
    time: FIXED_TIME,
    type: 'request',
  });
}

const STUB_GQL_DEBUG_RESPONSE = {
  message: 'ok',
  response: [
    '====== Request ======',
    'POST /acme-countries-gql/ HTTP/1.1\r',
    'Content-Type: application/json\r',
    '\r',
    '{"query":"query($countryCode: ID!) { country(code: $countryCode) { name capital emoji } }","variables":{"countryCode":"GB"}}',
    '',
    '====== Response ======',
    'HTTP/1.1 200 OK\r',
    'Content-Type: application/json\r',
    'Date: Tue, 01 Dec 2026 09:00:00 GMT\r',
    '\r',
    JSON.stringify(
      {
        data: {
          country: {
            name: 'United Kingdom',
            capital: 'London',
            emoji: '🇬🇧',
          },
        },
      },
      null,
      2,
    ),
  ].join('\n'),
  logs: [
    debugLog('info', 'API Loaded'),
    debugLog('info', 'Checking security policy: Token'),
    debugLog('debug', 'Started', { mw: 'VersionCheck' }),
    debugLog('debug', 'Started', { mw: 'GraphQLMiddleware' }),
    debugLog('debug', 'Upstream request URL: https://countries.trevorblades.com/', { mw: 'ReverseProxy' }),
    debugLog('debug', 'Finished', { mw: 'GraphQLMiddleware' }),
    debugLog('error', 'Cache miss for operation GetCountry', { mw: 'RedisCacheMiddleware' }),
  ].join('\n'),
};

async function pasteIntoGraphiqlEditor(page: Page, index: number, content: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: env.dashboardUrl });
  await page.evaluate((t) => navigator.clipboard.writeText(t), content);
  const editor = page.locator('.graphiql-editor').nth(index);
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('ControlOrMeta+V');
  await page.waitForTimeout(300);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('create GraphQL API: overview and upstream introspection auth', async ({ page }) => {
  await startAddApiWizard(page, 'Acme Countries GraphQL');
  const gqlLabel = page.getByText('Flexible query language for specific data requests from an API.').locator('xpath=ancestor::*[contains(@class,"card") or self::label][1]');
  await gqlLabel.click();
  await page.waitForTimeout(300);
  await shot(page, 'dashboard/graphql-api/create-graphql-overview');

  await continueWizardUntil(page, 'Acme Countries GraphQL', 'Does upstream introspection require authentication?');
  await page.getByText('Yes', { exact: true }).nth(1).click();
  await page.getByText('Configure authentication headers').click();
  await page.locator('input[placeholder="Header name"]').fill('Authorization');
  await page.locator('input[placeholder="Header value"]').fill('Basic dXNlcjpwYXNzd29yZA==');
  await page.getByRole('button', { name: 'ADD', exact: true }).click();
  await page.getByText('Store header details on the API definition for future use.').click();
  await page.getByText('Configure TLS certificates').click();
  await page.waitForTimeout(300);
  const authHeading = page.getByText('Does upstream introspection require authentication?');
  await scrollToTop(authHeading, 185);
  await shot(page, 'dashboard/graphql-api/upstream-introspection-auth');
});

test('GraphQL API Designer: authentication, schema sync, headers', async ({ page }) => {
  await stubGraphqlApi(page);
  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByRole('button', { name: 'Update' }).first().waitFor();

  // Core Settings -> Authentication
  const authHeading = page.getByText('Authentication', { exact: true }).first();
  await authHeading.waitFor();
  const authPanel = page.getByText('Authentication mode:').locator('xpath=ancestor::div[contains(@class,"tyk-panel")][1]');
  await scrollToTop(authHeading, 160);
  await shot(page, 'dashboard/graphql-api/graphql-authentication', { highlight: authPanel, inset: true });

  // Schema tab -> schema sync
  await page.getByText('Schema', { exact: true }).first().click();
  const schemaBanner = page.getByText('This schema has been automatically downloaded').locator('xpath=ancestor::div[.//button][1]');
  const syncBtn = schemaBanner.getByRole('button').first();
  await syncBtn.waitFor();
  await replaceText(page.locator('body'), /Schema last updated [^.]+\./, 'Schema last updated about 2 hours ago.');
  await hideEditorScrollbars(page);
  await hideMonacoScrollbars(page);
  await shot(page, 'dashboard/graphql-api/schema-sync', { highlight: syncBtn });

  // Advanced Options -> Introspection headers & Request headers
  await page.getByText('Advanced Options', { exact: true }).first().click();
  const introHeading = page.getByText('Introspection headers', { exact: true }).first();
  await introHeading.waitFor();
  const introCard = introHeading.locator('xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"card")][1]');
  await shot(page, 'dashboard/graphql-api/introspection-headers', { highlight: introCard, inset: true });

  const reqHeading = page.getByText('Request headers', { exact: true }).first();
  const reqCard = reqHeading.locator('xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"card")][1]');
  await shot(page, 'dashboard/graphql-api/request-headers', { highlight: reqCard, inset: true });
});

test('Policies: disable introspection, query depth limits, field-based permissions', async ({ page }) => {
  await openPolicyWithGraphqlApi(page);

  // 1. Disable introspection
  const disableInner = page.getByText('Disable introspection', { exact: true }).locator('xpath=ancestor::div[.//input[@type="checkbox"]][1]');
  const disableCard = disableInner.locator('xpath=..');
  await scrollToTop(page.getByText('API Access', { exact: true }).first(), 140);
  await disableCard.scrollIntoViewIfNeeded();
  await shot(page, 'dashboard/graphql-api/disable-introspection', { highlight: disableCard, inset: true });

  // 2. Set per API Limits and Quota -> Query depth
  const perApiHeading = page.getByText('Set per API Limits and Quota', { exact: true });
  await togglePolicyOption(perApiHeading);
  const perApiDepthHeading = page.getByText('Query depth', { exact: true }).filter({ visible: true }).last();
  await perApiDepthHeading.waitFor();
  const perApiDepthScope = perApiDepthHeading.locator('xpath=..');
  const perApiDepthCard = perApiDepthScope.locator('xpath=..');
  await perApiDepthScope.getByText('Unlimited query depth').click();
  await perApiDepthScope.locator('input[type="number"], input[type="text"]').last().fill('3');
  await scrollToTop(perApiHeading, 210);
  await shot(page, 'dashboard/graphql-api/api-query-depth-limit', { highlight: perApiDepthCard, inset: true });
  await togglePolicyOption(perApiHeading);

  // 3. Set per query depth limits
  const perQueryHeading = page.getByText('Set per query depth limits', { exact: true });
  await togglePolicyOption(perQueryHeading);
  const perQueryPanel = perQueryHeading.locator('xpath=ancestor::div[.//*[contains(text(),"Add another query")] or .//*[text()="Depth"]][1]');
  // Select "country" in the Query dropdown so the row is valid (no red error border)
  await perQueryPanel.getByText('Query', { exact: true }).locator('xpath=following::*[normalize-space()="-"][1]').click();
  await page.waitForTimeout(300);
  await page.locator('li, [role="option"], .tyk-combobox2__combobox-list *, .tyk-dropdown *').filter({ hasText: /^country$/ }).first().click();
  await perQueryPanel.getByText('Unlimited query depth').first().click();
  await perQueryPanel.locator('input[type="number"], input[type="text"]').last().fill('3');
  await scrollToTop(perQueryHeading, 210);
  await shot(page, 'dashboard/graphql-api/per-query-depth-limit', { highlight: perQueryPanel, inset: true });
  await togglePolicyOption(perQueryHeading);

  // 4. Field based permissions -> Block list
  const fieldPermsPanel = page.getByText('Field based permissions', { exact: true }).locator('xpath=ancestor::div[.//*[text()="Block list"] and .//*[text()="Allow list"]][1]');
  // Toggle a specific field checkbox by its exact form name (e.g. "1.fields.code")
  // and wait for React state to commit so back-to-back clicks never race.
  const checkField = async (name: string) => {
    const input = fieldPermsPanel.locator(`input[name="${name}"]`).first();
    await input.scrollIntoViewIfNeeded();
    const wrapper = input.locator('xpath=ancestor::label[1]');
    if ((await wrapper.count()) > 0) {
      await wrapper.click();
    } else {
      await input.click({ force: true });
    }
    await page.waitForTimeout(250);
    await expect(input).toBeChecked();
  };

  await togglePolicyOption(fieldPermsPanel.getByText('Block list', { exact: true }));
  await fieldPermsPanel.getByText('Fields', { exact: true }).waitFor();
  // Match docs example: Coordinates (0: latt, longt) and Continent (1: code, countries)
  await checkField('0.fields.latt');
  await checkField('0.fields.longt');
  await checkField('1.fields.code');
  await checkField('1.fields.countries');
  await page.waitForTimeout(300);
  await scrollToTop(page.getByText('Field based permissions', { exact: true }), 180);
  await shot(page, 'dashboard/graphql-api/field-permissions-blocklist');

  // 5. Field based permissions -> Allow list
  await togglePolicyOption(fieldPermsPanel.getByText('Allow list', { exact: true }));
  await fieldPermsPanel.getByText('Fields', { exact: true }).waitFor();
  // Match docs example: Continent (1: code) and Language (2: code, name)
  await checkField('1.fields.code');
  await checkField('2.fields.code');
  await checkField('2.fields.name');
  await page.waitForTimeout(300);
  await scrollToTop(page.getByText('Field based permissions', { exact: true }), 180);
  await shot(page, 'dashboard/graphql-api/field-permissions-allowlist');

  // 6. Global Limits and Quota -> Query depth (last, so we never need to collapse it)
  await page.evaluate(() => window.scrollTo(0, 0));
  const globalHeader = page.getByText('Global Limits and Quota').first();
  await globalHeader.click();
  const globalQueryDepthHeading = page.getByText('Query depth', { exact: true }).first();
  await globalQueryDepthHeading.waitFor();
  const globalDepthScope = globalQueryDepthHeading.locator('xpath=..');
  await globalDepthScope.getByText('Unlimited query depth').click();
  await globalDepthScope.locator('input[type="number"], input[type="text"]').last().fill('5');
  const globalDepthOuter = globalDepthScope.locator('xpath=..');
  await scrollToTop(globalHeader, 195);
  await shot(page, 'dashboard/graphql-api/global-query-depth-limit', { highlight: globalDepthOuter, inset: true });
});

test('Federation: create subgraph, create supergraph, API listing, global headers', async ({ page }) => {
  await page.route('**/graphql', async (route) => {
    const post = route.request().postData() ?? '';
    const response = await route.fetch();
    if (!post.includes('"operationName":"apis"')) return route.fulfill({ response });
    const json = await response.json();
    const list = json?.data?.apis?.apis;
    if (Array.isArray(list)) {
      const makeEntry = (id: string, apiId: string, name: string, mode: string, targetUrl: string, internal: boolean) => ({
        domain: null,
        domain_disabled: null,
        categories: [],
        tags: [],
        compliance_status: 'not_evaluated',
        internal,
        id,
        active: true,
        is_oas: false,
        is_streams: false,
        is_mcp: false,
        api_id: apiId,
        name,
        protocol: null,
        use_oauth2: false,
        proxy: { target_url: targetUrl, listen_path: `/${apiId}/`, __typename: null },
        created_at: '2026-12-01T09:00:00Z',
        versioning: null,
        graphql: {
          enabled: true,
          execution_mode: mode,
          schema: COUNTRIES_SCHEMA,
          supergraph: {
            subgraphs:
              mode === 'supergraph'
                ? [
                    { api_id: 'acme-users-subgraph', name: 'Acme Users Subgraph', __typename: null },
                    { api_id: 'acme-products-subgraph', name: 'Acme Products Subgraph', __typename: null },
                  ]
                : [],
            __typename: null,
          },
          __typename: null,
        },
        __typename: null,
      });

      const sub1 = makeEntry('64f1c0a2e4b0d1a2b3c4d101', 'acme-users-subgraph', 'Acme Users Subgraph', 'subgraph', 'http://users-service:4001/graphql', true);
      const sub2 = makeEntry('64f1c0a2e4b0d1a2b3c4d102', 'acme-products-subgraph', 'Acme Products Subgraph', 'subgraph', 'http://products-service:4002/graphql', true);
      const sup = makeEntry('64f1c0a2e4b0d1a2b3c4d103', 'acme-storefront-supergraph', 'Acme Storefront Supergraph', 'supergraph', '', false);

      if (post.includes('"api_type":"subgraph"')) {
        json.data.apis.apis = [sub1, sub2];
      } else {
        json.data.apis.apis = [sup, sub1, sub2];
      }
    }
    await route.fulfill({ response, json });
  });

  // 1. Create Subgraph -> Step 3 API Details
  await startAddApiWizard(page, 'Acme Users Subgraph');
  await page.getByText('Federation', { exact: true }).first().click();
  await continueWizardUntil(page, 'Acme Users Subgraph', 'Sub Graph');
  await page.getByText('Sub Graph', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Continue' }).click();
  const upstreamInput = page.locator('input[placeholder*="http"], input[value*="http"]').first();
  await upstreamInput.waitFor();
  await upstreamInput.fill('http://users-service:4001/graphql');
  await page.waitForTimeout(300);
  await shot(page, 'dashboard/graphql-api/create-subgraph-details', { highlight: upstreamInput });

  // 2. Create Supergraph -> Step 3 Select Subgraphs
  await startAddApiWizard(page, 'Acme Storefront Supergraph');
  await page.getByText('Federation', { exact: true }).first().click();
  await continueWizardUntil(page, 'Acme Storefront Supergraph', 'Super Graph');
  await page.getByText('Super Graph', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Continue' }).click();
  const subLabel = page.getByText('Subgraphs', { exact: true }).first();
  await subLabel.waitFor();
  const subCombobox = page.locator('input[placeholder="Select sub graphs"], .tyk-combobox2__text-value').first();
  await subCombobox.click();
  await page.waitForTimeout(400);
  await page.getByText('Acme Users Subgraph').first().click();
  await page.getByText('Acme Products Subgraph').first().click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const subField = subLabel.locator('xpath=ancestor::div[1]');
  await shot(page, 'dashboard/graphql-api/create-supergraph-details', { highlight: subField });

  // 3. APIs list showing Subgraphs and Supergraph
  await page.goto(env.dashboardUrl + '/apis');
  await stableApiList(page);
  await shot(page, 'dashboard/graphql-api/federation-api-listing');

  // 4. Supergraph -> Subgraphs tab -> Global Headers expanded
  await stubGraphqlApi(page, makeSupergraphDef);
  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByText('Subgraphs', { exact: true }).first().waitFor();
  await page.getByText('Subgraphs', { exact: true }).first().click();
  const ghHeader = page.getByText('Global Headers', { exact: true }).first();
  await ghHeader.waitFor();
  await ghHeader.click();
  await page.getByText('Header Key').first().waitFor();
  const ghPanel = ghHeader.locator('xpath=ancestor::div[contains(@class,"tyk-panel") or contains(@class,"accordion")][1]');
  await shot(page, 'dashboard/graphql-api/supergraph-global-headers', { highlight: ghPanel, inset: true });
});

test('Playgrounds: Internal GraphiQL, External playground, Headers, Request Logs', async ({ page }) => {
  await stubGraphqlApi(page);
  await page.route('**/api/debug', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(STUB_GQL_DEBUG_RESPONSE),
    });
  });

  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByText('Playgrounds', { exact: true }).first().waitFor();
  await page.getByText('Playgrounds', { exact: true }).first().click();
  await page.locator('.graphiql-execute-button').waitFor();

  // 1. Fill query + Variables + Execute -> graphql-playground.png
  const query = `query($countryCode: ID!) {\n  country(code: $countryCode) {\n    name\n    capital\n    emoji\n  }\n}`;
  await pasteIntoGraphiqlEditor(page, 0, query);
  await page.getByRole('button', { name: 'Variables', exact: true }).click();
  await page.waitForTimeout(300);
  await pasteIntoGraphiqlEditor(page, 1, `{\n  "countryCode": "GB"\n}`);
  await page.locator('.graphiql-execute-button').click();
  await page.waitForTimeout(1000);
  await shot(page, 'dashboard/graphql-api/graphql-playground');

  // 2. Switch to Headers drawer tab (before filtering logs!) -> playground-headers.png
  const headersTabBtn = page.getByRole('button', { name: 'Headers', exact: true });
  await headersTabBtn.click();
  await page.waitForTimeout(300);
  const headersEditor = page.locator('.graphiql-editor-tool .graphiql-editor, .graphiql-editor').nth(2);
  if (await headersEditor.isVisible().catch(() => false)) {
    await pasteIntoGraphiqlEditor(page, 2, `{\n  "Authorization": "Bearer acme-example-token"\n}`);
  } else {
    await pasteIntoGraphiqlEditor(page, 1, `{\n  "Authorization": "Bearer acme-example-token"\n}`);
  }
  await shot(page, 'dashboard/graphql-api/playground-headers', { highlight: headersTabBtn });

  // Switch back to Variables so playground-logs shows query variables cleanly above logs
  await page.getByRole('button', { name: 'Variables', exact: true }).click();
  await page.waitForTimeout(200);

  // 3. Request Logs expanded -> playground-logs.png
  const logsHeader = page.getByText('Request Logs', { exact: true }).first();
  await logsHeader.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -100));
  await page.waitForTimeout(400);
  await shot(page, 'dashboard/graphql-api/playground-logs');

  // 4. Toggle all active filter pills off -> playground-logs-filtered.png
  const logsBar = logsHeader.locator('xpath=..');
  for (const label of ['Info', 'Debug', 'Error']) {
    const btn = logsBar.getByText(label, { exact: false }).first();
    if (await btn.isVisible()) await btn.click();
  }
  await page.waitForTimeout(400);
  const logsCard = page.getByText('All logs are hidden').locator('xpath=ancestor::div[.//*[text()="Request Logs"]][1]');
  await shot(page, 'dashboard/graphql-api/playground-logs-filtered', { highlight: logsCard, inset: true });

  // 5. External playground sub-tab -> enable-external-playground.png
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByText('External', { exact: true }).first().click();
  const extHeading = page.getByText('External playground access', { exact: true }).first();
  await extHeading.waitFor();
  const extCard = extHeading.locator('xpath=ancestor::div[.//*[text()="Path"]][1]');
  await shot(page, 'dashboard/graphql-api/enable-external-playground', { highlight: extCard, inset: true });
});
