import { test, Page, Locator } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';

const UDG_SCHEMA = `type Query {
  user(id: Int!): User
  people: [Person]
  person(id: Int!): Person
  country(code: ID!): Country
  conferences: [Conference]
  activeProducts: [Product]
}

type User {
  id: Int!
  name: String
  phoneNumber: String
}

type Person {
  id: Int!
  name: String!
  age: Int!
  driverLicenseID: ID
  driverLicense: DriverLicense
}

scalar Date

type DriverLicense {
  id: ID!
  issuedBy: String!
  validUntil: Date!
}

type Country {
  code: ID!
  name: String!
  emoji: String
}

type Conference {
  id: ID!
  name: String!
}

type Product {
  name: String
  price: Int
  inStock: Int
}

type Subscription {
  productUpdated: Product
}
`;

// Hide Monaco editor scrollbars, minimap, overview ruler, and cursors for deterministic captures.
async function hideMonacoChrome(page: Page) {
  await page.addStyleTag({
    content: `
      .monaco-editor .scrollbar,
      .monaco-editor .decorationsOverviewRuler,
      .monaco-editor .cursors-layer,
      .monaco-editor .minimap {
        visibility: hidden !important;
      }
    `,
  });
}

// Scrolls the right-hand Configure data source panel to a vertical offset.
async function scrollConfigPanel(page: Page, top: number) {
  await page.evaluate((scrollTop) => {
    const heading = Array.from(document.querySelectorAll('h2, h3, div')).find(
      (el) => el.textContent?.trim() === 'Configure data source',
    );
    let p: HTMLElement | null = heading?.parentElement ?? null;
    while (p) {
      const style = getComputedStyle(p);
      if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(style.overflowY)) {
        p.scrollTop = scrollTop;
        return;
      }
      const inner = Array.from(p.querySelectorAll<HTMLElement>('*')).find(
        (c) => c.scrollHeight > c.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(c).overflowY),
      );
      if (inner && inner.getBoundingClientRect().left > 500) {
        inner.scrollTop = scrollTop;
        return;
      }
      p = p.parentElement;
    }
  }, top);
}

// Stubs /graphql queries that list APIs so counts and onboarding state are 100% deterministic.
async function stubGraphqlLists(page: Page) {
  await page.route('**/graphql', async (route) => {
    const raw = route.request().postData() ?? '';
    let parsed: any = null;
    try {
      parsed = JSON.parse(raw);
    } catch {}
    if (parsed?.operationName === 'apis') {
      const response = await route.fetch();
      const json = await response.json();
      if (parsed?.variables?.q?.api_type === 'udg') {
        if (json?.data?.apis?.apis) json.data.apis.apis = [];
        return route.fulfill({ response, json });
      }
      if (parsed?.variables?.q?.page === -1 && Array.isArray(json?.data?.apis?.apis)) {
        const keep = new Set(['acme-petstore', 'acme-orders']);
        json.data.apis.apis = json.data.apis.apis.filter((a: any) => keep.has(a.api_id));
        return route.fulfill({ response, json });
      }
      return route.fulfill({ response, json });
    }
    await route.continue();
  });
}

// Stubs a rich Universal Data Graph API definition on the seeded classic API route (zero mutations).
async function stubUdgDesigner(page: Page) {
  await stubGraphqlLists(page);
  await page.route('**/api/apis/acme-petstore', async (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    const response = await route.fetch();
    const json = await response.json();
    const def = json.api_definition;
    def.api_id = 'acme-udg-demo';
    def.name = 'Acme Universal Data Graph';
    def.slug = 'acme-udg-demo';
    def.proxy.listen_path = '/acme-udg-demo/';
    def.proxy.target_url = '';
    def.version_data = {
      not_versioned: true,
      default_version: 'Default',
      versions: { Default: { name: 'Default', use_extended_paths: false, extended_paths: {} } },
    };
    def.graphql = {
      enabled: true,
      execution_mode: 'executionEngine',
      version: '2',
      schema: UDG_SCHEMA,
      last_schema_update: '2026-12-01T07:00:00Z',
      type_field_configurations: [],
      playground: { enabled: true, path: '/playground' },
      engine: {
        field_configs: [
          { type_name: 'Query', field_name: 'user', disable_default_mapping: true, path: [] },
          { type_name: 'Query', field_name: 'person', disable_default_mapping: false, path: ['user_name'] },
          { type_name: 'Query', field_name: 'conferences', disable_default_mapping: false, path: ['conferences'] },
          { type_name: 'Person', field_name: 'driverLicense', disable_default_mapping: true, path: [] },
          { type_name: 'Country', field_name: 'emoji', disable_default_mapping: false, path: ['country', 'emoji'] },
          { type_name: 'Subscription', field_name: 'productUpdated', disable_default_mapping: false, path: ['productUpdated'] },
        ],
        data_sources: [
          {
            kind: 'REST',
            name: 'userService',
            internal: false,
            root_fields: [{ type: 'Query', fields: ['user'] }],
            config: {
              url: 'https://example.com/user/',
              method: 'GET',
              headers: {
                Authorization: '{{.request.headers.someheader}}',
              },
            },
          },
          {
            kind: 'REST',
            name: 'personService',
            internal: false,
            root_fields: [{ type: 'Query', fields: ['person'] }],
            config: {
              url: 'https://example.com/users/{{.arguments.id}}',
              method: 'GET',
              headers: {},
            },
          },
          {
            kind: 'REST',
            name: 'driverLicenseService',
            internal: false,
            root_fields: [{ type: 'Person', fields: ['driverLicense'] }],
            config: {
              url: 'https://driver-license-api.dev/driver-licenses/',
              method: 'GET',
              headers: {},
            },
          },
          {
            kind: 'GraphQL',
            name: 'conferencesGraphQL',
            internal: false,
            root_fields: [{ type: 'Query', fields: ['conferences'] }],
            config: {
              url: 'https://api.example.com/graphql',
              method: 'POST',
              headers: {},
            },
          },
          {
            kind: 'GraphQL',
            name: 'countriesGraphQL',
            internal: false,
            root_fields: [{ type: 'Country', fields: ['emoji'] }],
            config: {
              url: 'https://countries.trevorblades.com/',
              method: 'POST',
              headers: {},
              operation: 'query ($countryCode: ID!) {\n  country(code: $countryCode) {\n    emoji\n  }\n}',
              variables: { countryCode: '{{.object.code}}' },
            },
          },
          {
            kind: 'Kafka',
            name: 'kafka-consumer-group',
            internal: false,
            root_fields: [{ type: 'Subscription', fields: ['productUpdated'] }],
            config: {
              broker_addresses: ['localhost:9092'],
              topics: ['product-updates'],
              group_id: 'product-updates-group',
              client_id: 'tyk-kafka-integration',
            },
          },
        ],
        global_headers: null,
      },
      proxy: { features: { use_immutable_headers: true }, auth_headers: {} },
      subgraph: { sdl: '' },
      supergraph: { subgraphs: null, merged_sdl: '', global_headers: null },
      introspection: { disabled: false },
    };
    await route.fulfill({ response, json });
  });
}

async function openUdgSchema(page: Page) {
  await page.goto(env.dashboardUrl + '/apis/designer/acme-petstore');
  await page.getByText('Schema', { exact: true }).first().click();
  await page.locator('.data-sources').waitFor();
  await hideMonacoChrome(page);
}

function fieldItem(page: Page, name: string): Locator {
  return page.locator('.data-sources [data-testid="field_name"]').filter({ hasText: new RegExp(`^${name}$`) }).first();
}

async function selectMethod(page: Page, method: string) {
  await page.getByText('Select method type for your data source', { exact: true }).click();
  await page.waitForTimeout(200);
  await page.getByText(method, { exact: true }).last().click();
  await page.waitForTimeout(200);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('UDG examples and creation screens', async ({ page }) => {
  await stubGraphqlLists(page);

  // 1. Empty Data graphs screen highlighting "Try example"
  await page.goto(env.dashboardUrl + '/data-graphs');
  await page.getByText('Create a Data Graph', { exact: true }).waitFor();
  const tryExampleCard = page.getByText('Try example', { exact: true }).locator('..');
  await shot(page, 'dashboard/data-graphs/data-graphs-empty', { highlight: tryExampleCard });

  // 2. Add new data graph screen highlighting "Use example data graph"
  await page.goto(env.dashboardUrl + '/data-graphs/new');
  await page.getByText('Add new data graph', { exact: true }).waitFor();
  const useExampleOption = page.getByText('Use example data graph', { exact: true }).locator('..');
  await shot(page, 'dashboard/data-graphs/data-graphs-new', { highlight: useExampleOption });
});

test('UDG schema concepts: parameter dropdown, field mapping, object placeholder', async ({ page }) => {
  await stubUdgDesigner(page);
  await openUdgSchema(page);

  // 3. Parameter dropdown on Query > user
  await fieldItem(page, 'user').click();
  await page.locator('textarea.url-builder').waitFor();
  await page.locator('textarea.url-builder').click();
  await page.keyboard.press('End');
  await page.keyboard.type('{');
  const dropdown = page.locator('.string-builder-dropdown');
  await dropdown.waitFor();
  await shot(page, 'dashboard/data-graphs/parameter-dropdown', { highlight: dropdown });

  await page.keyboard.press('Escape');

  // 4. Field mapping UI on Query > person (Use default field mapping unchecked, Path = user_name)
  await fieldItem(page, 'person').click();
  await page.locator('input[placeholder="Enter path"]').waitFor();
  await scrollConfigPanel(page, 260);
  await page.waitForTimeout(200);
  await shot(page, 'dashboard/data-graphs/field-mapping', {
    highlight: page.locator('input[placeholder="Enter path"]'),
  });

  // 5. Object placeholder dropdown on Person > driverLicense
  const dlField = fieldItem(page, 'driverLicense');
  await dlField.scrollIntoViewIfNeeded();
  await dlField.click();
  await page.locator('textarea.url-builder').waitFor();
  await page.locator('textarea.url-builder').click();
  await page.keyboard.press('End');
  await page.keyboard.type('{');
  const dlDropdown = page.locator('.string-builder-dropdown');
  await dlDropdown.waitFor();
  const dlOption = dlDropdown.locator('li').filter({ hasText: 'driverLicenseID' }).first();
  await shot(page, 'dashboard/data-graphs/object-placeholder', { highlight: dlOption, inset: true });
});

test('UDG data sources: GraphQL, Kafka, REST, and Header Management', async ({ page }) => {
  await stubUdgDesigner(page);
  await openUdgSchema(page);

  // 6. GraphQL field mapping on Query > conferences
  await fieldItem(page, 'conferences').click();
  await page.locator('input[placeholder="Enter path"]').waitFor();
  await scrollConfigPanel(page, 260);
  await page.waitForTimeout(200);
  await shot(page, 'dashboard/data-graphs/graphql-field-mapping', {
    highlight: page.locator('input[placeholder="Enter path"]'),
  });

  // 7. GraphQL operation + variables on Country > emoji
  const emojiField = fieldItem(page, 'emoji');
  await emojiField.scrollIntoViewIfNeeded();
  await emojiField.click();
  await page.getByText('Add GraphQL operation', { exact: true }).waitFor();
  await hideMonacoChrome(page);
  await scrollConfigPanel(page, 250);
  await page.waitForTimeout(300);
  await shot(page, 'dashboard/data-graphs/graphql-operation');

  // 8. Kafka data source config + list on Subscription > productUpdated
  const prodUpdated = fieldItem(page, 'productUpdated');
  await prodUpdated.scrollIntoViewIfNeeded();
  await prodUpdated.click();
  await page.getByText('Broker addresses', { exact: true }).first().waitFor();
  await shot(page, 'dashboard/data-graphs/kafka-datasource');

  // 9. Select data source type on Query > activeProducts
  const activeProducts = fieldItem(page, 'activeProducts');
  await activeProducts.scrollIntoViewIfNeeded();
  await activeProducts.click();
  await page.getByText('Select data source type', { exact: true }).waitFor();
  await shot(page, 'dashboard/data-graphs/select-data-source-type');

  // 10. External REST data source form
  const configPane = page.getByText('Configure data source').locator('..').locator('..');
  await configPane.getByText('REST', { exact: true }).click();
  await page.locator('textarea.url-builder').waitFor();
  await page.locator('textarea.url-builder').fill('https://api.example.com/products');
  await selectMethod(page, 'GET');
  await shot(page, 'dashboard/data-graphs/external-rest-datasource');

  // 11. Internal Tyk REST data source form on Query > people
  const peopleField = fieldItem(page, 'people');
  await peopleField.scrollIntoViewIfNeeded();
  await peopleField.click();
  await page.getByText('REST | Tyk', { exact: true }).click();
  await page.getByText('Select API', { exact: true }).click();
  await page.getByText('Acme Petstore API', { exact: false }).first().click();
  await page.locator('textarea.url-builder').waitFor();
  await page.locator('textarea.url-builder').fill('/pets');
  await selectMethod(page, 'GET');
  await scrollConfigPanel(page, 80);
  await page.waitForTimeout(200);
  await shot(page, 'dashboard/data-graphs/tyk-rest-datasource');
});

test('UDG Header Management: forwarding request headers', async ({ page }) => {
  await stubUdgDesigner(page);
  await openUdgSchema(page);

  // 12. Header Management tab: filter and expand userService to show forwarded header syntax
  await page.getByText('Header Management', { exact: true }).first().click();
  await page.getByText('Data Source Headers', { exact: true }).waitFor();
  const search = page.locator('input[placeholder="Search by Data Source name"]');
  await search.fill('userService');
  await page.waitForTimeout(300);
  await page.getByText('Expand to view more details', { exact: false }).first().click();
  await page.waitForTimeout(500);
  const headerVal = page.locator('input[value*="someheader"]').first();
  if (await headerVal.count()) {
    await headerVal.scrollIntoViewIfNeeded();
    await shot(page, 'dashboard/data-graphs/header-forwarding', { highlight: headerVal });
  } else {
    const cell = page.getByText('{{.request.headers.someheader}}', { exact: false }).first();
    await cell.scrollIntoViewIfNeeded();
    await shot(page, 'dashboard/data-graphs/header-forwarding', { highlight: cell });
  }
});
