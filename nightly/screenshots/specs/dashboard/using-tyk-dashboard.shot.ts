// Screenshots for getting-started/using-tyk-dashboard.mdx
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { stableApiList } from '../../lib/lists';

const DIR = 'dashboard/navigation';
const FIXED_NOW = new Date('2026-12-01T09:00:00.000Z');

// Deterministic 8-day request usage series for the Overview Requests chart.
const overviewUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 1420, success: 1360, error: 60, request_time: 34 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 1680, success: 1610, error: 70, request_time: 36 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 1940, success: 1855, error: 85, request_time: 39 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 2210, success: 2115, error: 95, request_time: 41 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 1790, success: 1720, error: 70, request_time: 35 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 1560, success: 1500, error: 60, request_time: 32 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 2380, success: 2285, error: 95, request_time: 40 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 2120, success: 2040, error: 80, request_time: 37 },
];

// Deterministic Acme APIs for the Overview "APIs and Graphs" cards.
const overviewApis = [
  {
    domain: null,
    domain_disabled: true,
    categories: [],
    tags: [],
    compliance_status: 'not_evaluated',
    internal: false,
    id: '64f1c0a2e4b0d1a2b3c4d101',
    active: true,
    is_oas: true,
    is_streams: false,
    is_mcp: false,
    api_id: 'acme-orders',
    name: 'Acme Orders API',
    protocol: null,
    use_oauth2: false,
    proxy: { target_url: 'http://httpbin.org/', listen_path: '/acme-orders/', __typename: null },
    created_at: '2026-12-01T09:00:00Z',
    versioning: null,
    graphql: { enabled: false, execution_mode: null, schema: null, supergraph: { subgraphs: [], __typename: null }, __typename: null },
    __typename: null,
  },
  {
    domain: null,
    domain_disabled: null,
    categories: [],
    tags: [],
    compliance_status: 'not_evaluated',
    internal: false,
    id: '64f1c0a2e4b0d1a2b3c4d102',
    active: true,
    is_oas: null,
    is_streams: false,
    is_mcp: false,
    api_id: 'acme-petstore',
    name: 'Acme Petstore API',
    protocol: null,
    use_oauth2: false,
    proxy: { target_url: 'http://httpbin.org/', listen_path: '/acme-petstore/', __typename: null },
    created_at: '2026-12-01T09:00:00Z',
    versioning: null,
    graphql: { enabled: false, execution_mode: null, schema: null, supergraph: { subgraphs: [], __typename: null }, __typename: null },
    __typename: null,
  },
  {
    domain: null,
    domain_disabled: true,
    categories: [],
    tags: [],
    compliance_status: 'not_evaluated',
    internal: false,
    id: '64f1c0a2e4b0d1a2b3c4d103',
    active: true,
    is_oas: true,
    is_streams: false,
    is_mcp: false,
    api_id: 'acme-inventory',
    name: 'Acme Inventory API',
    protocol: null,
    use_oauth2: false,
    proxy: { target_url: 'http://httpbin.org/', listen_path: '/acme-inventory/', __typename: null },
    created_at: '2026-12-01T09:00:00Z',
    versioning: null,
    graphql: { enabled: false, execution_mode: null, schema: null, supergraph: { subgraphs: [], __typename: null }, __typename: null },
    __typename: null,
  },
];

// Synthetic non-sensitive license nodes & usage stats for the Nodes & Licenses screen.
const syntheticNodes = {
  data: {
    nodes: [
      { id: '11111111-1111-4111-8111-111111111101', hostname: 'tyk-gateway-eu-01' },
      { id: '11111111-1111-4111-8111-111111111102', hostname: 'tyk-gateway-eu-02' },
      { id: '11111111-1111-4111-8111-111111111103', hostname: 'tyk-gateway-us-01' },
    ],
    active_node_count: 3,
    nodes_available: 10,
    nodes_remaining: 7,
    // Fixed synthetic expiry: 31 Dec 2026 23:59:59 UTC (never exposes real license expiry).
    valid_until: Math.floor(new Date('2026-12-31T23:59:59Z').getTime() / 1000),
  },
  pages: 1,
};

function buildDailyApiStats() {
  const days: any[] = [];
  const start = new Date('2026-11-01T00:00:00Z');
  for (let i = 0; i <= 30; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const date = d.toISOString().slice(0, 10);
    const base = 34 + Math.round(Math.sin(i / 4) * 3) + Math.floor(i / 7);
    days.push({
      date,
      max_usage: base + 3,
      min_usage: base - 3,
      avg_usage: base,
      max_active_usage: base + 1,
      min_active_usage: base - 5,
      avg_active_usage: base - 2,
      license_entitlement: 50,
      license_entitlement_active: 50,
    });
  }
  return { status: 'Success', stats: { apis: days } };
}

function json(data: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify(data) };
}

// Collapses every sidebar accordion except those listed in `expanded`.
async function setSidebarSections(page: Page, expanded: string[] = []) {
  const items = page.locator('.sidebar-content > .menu-item');
  const count = await items.count();
  for (let i = 0; i < count; i++) {
    const item = items.nth(i);
    const header = item.locator('> .menu-header');
    const arrow = header.locator('.arrow i');
    if ((await arrow.count()) === 0) continue;
    const label = ((await header.locator('.text').textContent()) ?? '').trim();
    const cls = (await arrow.getAttribute('class')) ?? '';
    const isExpanded = cls.includes('fa-chevron-up');
    const wantExpanded = expanded.includes(label);
    if (isExpanded !== wantExpanded) {
      await header.click();
    }
  }
  await page.waitForTimeout(200);
}

// Enable OpenPolicy flag in HTML shell so System management displays OPA Rules alongside Nodes & licenses.
async function enableOpaInShell(page: Page) {
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (req.method() === 'GET' && req.resourceType() === 'document' && req.url().startsWith(env.dashboardUrl)) {
      const response = await route.fetch();
      const ct = response.headers()['content-type'] ?? '';
      if (ct.includes('text/html')) {
        const html = (await response.text()).replace(
          /var OpenPolicy = \{[^}]*\};/,
          'var OpenPolicy = {"enabled":true,"debug":false,"enable_api":true};',
        );
        const headers = { ...response.headers() };
        delete headers['content-length'];
        return route.fulfill({ status: response.status(), headers, body: html });
      }
      return route.fulfill({ response });
    }
    return route.continue();
  });
}

async function waitForCharts(page: Page) {
  await page.locator('.tyk-loading').waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(2000);
}

test.beforeEach(async ({ page }) => {
  await login(page);
  await page.clock.install({ time: FIXED_NOW });
});

test('Dashboard Overview with sidebar categories, APIs and Graphs, and Requests chart', async ({ page }) => {
  await page.route('**/graphql', (route) => {
    const body = route.request().postData() ?? '';
    if (body.includes('"operationName":"apis"')) {
      return route.fulfill(
        json({
          data: {
            apis: {
              apis: overviewApis,
              total_pages: 1,
              stats: { total_apis: overviewApis.length, compliant: 0, non_compliant: 0, unassessed: overviewApis.length, __typename: null },
              __typename: null,
            },
          },
        }),
      );
    }
    return route.continue();
  });
  await page.route(/\/api\/usage\/\d+\/\d+\/\d+\/\d+\/\d+\/\d+/, (route) =>
    route.fulfill(json({ data: overviewUsage, pages: 1 })),
  );

  await page.goto(env.dashboardUrl + '/');
  await page.getByText('Acme Orders API').waitFor();
  await page.locator('canvas').first().waitFor();
  await setSidebarSections(page, []);
  await waitForCharts(page);
  // Hide the dismissible "Wondering what to do next?" onboarding banner if shown
  // so fresh and reused stacks match and the full Requests chart fits in the viewport.
  await page.evaluate(() => {
    for (const msg of Array.from(document.querySelectorAll('.tyk-message'))) {
      if ((msg.textContent ?? '').includes('Wondering what to do next?')) {
        let target = msg as HTMLElement;
        while (
          target.parentElement &&
          target.parentElement.children.length === 1 &&
          target.parentElement.tagName !== 'BODY'
        ) {
          target = target.parentElement;
        }
        target.style.display = 'none';
      }
    }
  });
  await shot(page, `${DIR}/dashboard-overview`);
});

test('Overview: Get started with your first API options', async ({ page }) => {
  await page.route('**/graphql', (route) => {
    const body = route.request().postData() ?? '';
    if (body.includes('"operationName":"apis"')) {
      return route.fulfill(
        json({
          data: {
            apis: {
              apis: [],
              total_pages: 0,
              stats: { total_apis: 0, compliant: 0, non_compliant: 0, unassessed: 0, __typename: null },
              __typename: null,
            },
          },
        }),
      );
    }
    return route.continue();
  });

  await page.goto(env.dashboardUrl + '/');
  await page.getByText('Get started with your first API').waitFor();
  await setSidebarSections(page, []);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/overview-get-started`);
});

test('API Management: Created APIs list', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis');
  await stableApiList(page);
  await setSidebarSections(page, ['API Management']);
  await shot(page, `${DIR}/api-management-apis`, {
    highlight: page.locator('a.sidebar-nav-link[href="/apis"]'),
    inset: true,
  });
});

test('System management: Nodes & licenses', async ({ page }) => {
  await enableOpaInShell(page);
  await page.route('**/api/system/nodes**', (route) => route.fulfill(json(syntheticNodes)));
  await page.route('**/api/system/stats**', (route) => route.fulfill(json(buildDailyApiStats())));
  await page.route(/\/api\/usage\/\d+\/\d+\/\d+\/\d+\/\d+\/\d+/, (route) =>
    route.fulfill(json({ data: overviewUsage, pages: 1 })),
  );

  await page.goto(env.dashboardUrl + '/system-nodes');
  await page.getByText('License Statistics').waitFor();
  await page.getByText('tyk-gateway-eu-01').waitFor();
  await page.locator('canvas').first().waitFor();
  await setSidebarSections(page, ['System management']);
  await waitForCharts(page);
  await shot(page, `${DIR}/system-management-license`, {
    highlight: page.locator('a.sidebar-nav-link[href="/system-nodes"]'),
    inset: true,
  });
});
