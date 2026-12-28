// Screenshots for api-management/dashboard-analytics.mdx
import { test, Page, Locator } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';

const DIR = 'dashboard/dashboard-analytics';

// Fixed starting wall-clock time so default date ranges (24/11/2026 -> 01/12/2026)
// and relative "last access" timestamps are identical on every run.
const FIXED_NOW = new Date('2026-12-01T09:00:00.000Z');
const LOGS_START_MS = new Date('2026-11-30T09:00:00.000Z').getTime();
const LOGS_END_MS = FIXED_NOW.getTime();

// 8-day series matching the default "Last week" window ending 01/12/2026.
const overviewUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 3120, success: 2800, error: 320, request_time: 38 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 3540, success: 3160, error: 380, request_time: 41 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 4060, success: 3620, error: 440, request_time: 45 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 4620, success: 4040, error: 580, request_time: 49 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 3760, success: 3410, error: 350, request_time: 39 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 3200, success: 2920, error: 280, request_time: 34 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 4840, success: 4300, error: 540, request_time: 46 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 4260, success: 3870, error: 390, request_time: 42 },
];

const petstoreUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 1620, success: 1410, error: 210, request_time: 35 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 1840, success: 1590, error: 250, request_time: 37 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 2160, success: 1860, error: 300, request_time: 42 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 2480, success: 2100, error: 380, request_time: 44 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 1930, success: 1710, error: 220, request_time: 36 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 1640, success: 1460, error: 180, request_time: 32 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 2510, success: 2170, error: 340, request_time: 41 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 2190, success: 1930, error: 260, request_time: 38 },
];

const keyUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 1230, success: 1070, error: 160, request_time: 34 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 1420, success: 1220, error: 200, request_time: 36 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 1610, success: 1370, error: 240, request_time: 39 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 1900, success: 1590, error: 310, request_time: 43 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 1460, success: 1280, error: 180, request_time: 35 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 1250, success: 1110, error: 140, request_time: 31 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 1820, success: 1550, error: 270, request_time: 40 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 1630, success: 1420, error: 210, request_time: 37 },
];

const errorsChartUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 580, success: 470, error: 110, request_time: 38 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 670, success: 530, error: 140, request_time: 41 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 790, success: 610, error: 180, request_time: 45 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 940, success: 710, error: 230, request_time: 49 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 690, success: 560, error: 130, request_time: 39 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 540, success: 450, error: 90, request_time: 34 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 880, success: 680, error: 200, request_time: 46 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 740, success: 590, error: 150, request_time: 42 },
];

const oauthUsage = [
  { id: { year: 2026, month: 11, day: 24, hour: 0 }, hits: 730, success: 630, error: 100, request_time: 29 },
  { id: { year: 2026, month: 11, day: 25, hour: 0 }, hits: 910, success: 780, error: 130, request_time: 31 },
  { id: { year: 2026, month: 11, day: 26, hour: 0 }, hits: 1060, success: 900, error: 160, request_time: 34 },
  { id: { year: 2026, month: 11, day: 27, hour: 0 }, hits: 1310, success: 1120, error: 190, request_time: 37 },
  { id: { year: 2026, month: 11, day: 28, hour: 0 }, hits: 970, success: 850, error: 120, request_time: 32 },
  { id: { year: 2026, month: 11, day: 29, hour: 0 }, hits: 790, success: 700, error: 90, request_time: 28 },
  { id: { year: 2026, month: 11, day: 30, hour: 0 }, hits: 1200, success: 1030, error: 170, request_time: 35 },
  { id: { year: 2026, month: 12, day: 1, hour: 0 }, hits: 1070, success: 930, error: 140, request_time: 33 },
];

// Daily error breakdown for Activity Overview stacked bar chart.
const overviewErrorsByDay = [
  { id: { year: 2026, month: 11, day: 24, hour: 0, code: 400 }, hits: 14, error: 14 },
  { id: { year: 2026, month: 11, day: 24, hour: 0, code: 401 }, hits: 10, error: 10 },
  { id: { year: 2026, month: 11, day: 24, hour: 0, code: 404 }, hits: 16, error: 16 },
  { id: { year: 2026, month: 11, day: 24, hour: 0, code: 500 }, hits: 4, error: 4 },
  { id: { year: 2026, month: 11, day: 25, hour: 0, code: 400 }, hits: 18, error: 18 },
  { id: { year: 2026, month: 11, day: 25, hour: 0, code: 401 }, hits: 12, error: 12 },
  { id: { year: 2026, month: 11, day: 25, hour: 0, code: 404 }, hits: 22, error: 22 },
  { id: { year: 2026, month: 11, day: 25, hour: 0, code: 500 }, hits: 6, error: 6 },
  { id: { year: 2026, month: 11, day: 26, hour: 0, code: 400 }, hits: 16, error: 16 },
  { id: { year: 2026, month: 11, day: 26, hour: 0, code: 401 }, hits: 15, error: 15 },
  { id: { year: 2026, month: 11, day: 26, hour: 0, code: 404 }, hits: 25, error: 25 },
  { id: { year: 2026, month: 11, day: 26, hour: 0, code: 500 }, hits: 6, error: 6 },
  { id: { year: 2026, month: 11, day: 27, hour: 0, code: 400 }, hits: 24, error: 24 },
  { id: { year: 2026, month: 11, day: 27, hour: 0, code: 401 }, hits: 19, error: 19 },
  { id: { year: 2026, month: 11, day: 27, hour: 0, code: 404 }, hits: 32, error: 32 },
  { id: { year: 2026, month: 11, day: 27, hour: 0, code: 500 }, hits: 10, error: 10 },
  { id: { year: 2026, month: 11, day: 28, hour: 0, code: 400 }, hits: 12, error: 12 },
  { id: { year: 2026, month: 11, day: 28, hour: 0, code: 401 }, hits: 11, error: 11 },
  { id: { year: 2026, month: 11, day: 28, hour: 0, code: 404 }, hits: 21, error: 21 },
  { id: { year: 2026, month: 11, day: 28, hour: 0, code: 500 }, hits: 4, error: 4 },
  { id: { year: 2026, month: 11, day: 29, hour: 0, code: 400 }, hits: 10, error: 10 },
  { id: { year: 2026, month: 11, day: 29, hour: 0, code: 401 }, hits: 8, error: 8 },
  { id: { year: 2026, month: 11, day: 29, hour: 0, code: 404 }, hits: 15, error: 15 },
  { id: { year: 2026, month: 11, day: 29, hour: 0, code: 500 }, hits: 3, error: 3 },
  { id: { year: 2026, month: 11, day: 30, hour: 0, code: 400 }, hits: 22, error: 22 },
  { id: { year: 2026, month: 11, day: 30, hour: 0, code: 401 }, hits: 18, error: 18 },
  { id: { year: 2026, month: 11, day: 30, hour: 0, code: 404 }, hits: 34, error: 34 },
  { id: { year: 2026, month: 11, day: 30, hour: 0, code: 500 }, hits: 8, error: 8 },
  { id: { year: 2026, month: 12, day: 1, hour: 0, code: 400 }, hits: 15, error: 15 },
  { id: { year: 2026, month: 12, day: 1, hour: 0, code: 401 }, hits: 11, error: 11 },
  { id: { year: 2026, month: 12, day: 1, hour: 0, code: 404 }, hits: 21, error: 21 },
  { id: { year: 2026, month: 12, day: 1, hour: 0, code: 500 }, hits: 5, error: 5 },
];

// Aggregated error categories for donut charts & Errors by category table.
const errorsByCategory = [
  { id: { code: 404 }, hits: 186, error: 186 },
  { id: { code: 400 }, hits: 131, error: 131 },
  { id: { code: 401 }, hits: 104, error: 104 },
  { id: { code: 403 }, hits: 58, error: 58 },
  { id: { code: 500 }, hits: 46, error: 46 },
];

const petstoreErrorsByCategory = [
  { id: { code: 404 }, hits: 112, error: 112 },
  { id: { code: 400 }, hits: 64, error: 64 },
  { id: { code: 401 }, hits: 42, error: 42 },
  { id: { code: 500 }, hits: 18, error: 18 },
];

const keyErrorsByCategory = [
  { id: { code: 404 }, hits: 84, error: 84 },
  { id: { code: 400 }, hits: 46, error: 46 },
  { id: { code: 403 }, hits: 28, error: 28 },
];

const popularEndpoints = [
  { id: { path: '/pets', api_id: 'acme-petstore' }, hits: 6840, success: 6782, error: 58, last_hit: '2026-12-01T08:55:00Z' },
  { id: { path: '/orders', api_id: 'acme-orders' }, hits: 5420, success: 5346, error: 74, last_hit: '2026-12-01T08:48:00Z' },
  { id: { path: '/pets/{id}', api_id: 'acme-petstore' }, hits: 4190, success: 4088, error: 102, last_hit: '2026-12-01T08:42:00Z' },
  { id: { path: '/orders/{orderId}', api_id: 'acme-orders' }, hits: 3210, success: 3156, error: 54, last_hit: '2026-12-01T08:15:00Z' },
  { id: { path: '/inventory/stock', api_id: 'acme-inventory' }, hits: 1940, success: 1924, error: 16, last_hit: '2026-12-01T07:30:00Z' },
];

const petstoreEndpoints = [
  { id: { path: '/pets', api_id: 'acme-petstore' }, hits: 6840, success: 6782, error: 58, last_hit: '2026-12-01T08:55:00Z' },
  { id: { path: '/pets/{id}', api_id: 'acme-petstore' }, hits: 4190, success: 4088, error: 102, last_hit: '2026-12-01T08:42:00Z' },
  { id: { path: '/pets/findByStatus', api_id: 'acme-petstore' }, hits: 2310, success: 2262, error: 48, last_hit: '2026-12-01T08:10:00Z' },
  { id: { path: '/pets/{id}/tags', api_id: 'acme-petstore' }, hits: 1100, success: 1072, error: 28, last_hit: '2026-12-01T06:45:00Z' },
];

const apiActivityRows = [
  { id: { api_id: 'acme-petstore', api_name: 'Acme Petstore API' }, hits: 14440, success: 14204, error: 236, last_hit: '2026-12-01T08:55:00Z' },
  { id: { api_id: 'acme-orders', api_name: 'Acme Orders API' }, hits: 9820, success: 9692, error: 128, last_hit: '2026-12-01T08:48:00Z' },
  { id: { api_id: 'acme-inventory', api_name: 'Acme Inventory API' }, hits: 4280, success: 4264, error: 16, last_hit: '2026-12-01T07:30:00Z' },
];

const keyActivityRows = [
  { id: { key: 'bb3decdf70fa450f', alias: 'acme-mobile-app' }, hits: 10760, success: 10602, error: 158, last_hit: '2026-12-01T08:55:00Z' },
  { id: { key: '4a91e8c310bd7f22', alias: 'partner-billing-sync' }, hits: 6840, success: 6794, error: 46, last_hit: '2026-12-01T08:30:00Z' },
  { id: { key: '8e2c19ab44d01f7a', alias: 'internal-ops-cli' }, hits: 2410, success: 2398, error: 12, last_hit: '2026-12-01T07:15:00Z' },
  { id: { key: '00000000', alias: '' }, hits: 412, success: 286, error: 126, last_hit: '2026-12-01T08:12:00Z' },
];

// Graph names <= 10 chars so ECharts axis labels render cleanly without ellipsis.
const graphActivityRows = [
  {
    id: {
      api_id: 'acme-storefront-graph',
      api_name: 'Storefront',
      queries: { getProducts: 3420, getOrder: 2180, listCategories: 1540 },
    },
    hits: 7140,
    success: 7062,
    error: 78,
    latency: 44.25,
    last_hit: '2026-12-01T08:52:00Z',
  },
  {
    id: {
      api_id: 'acme-catalog-udg',
      api_name: 'Catalog',
      queries: { searchItems: 2640, getPrice: 1820, getStock: 1120 },
    },
    hits: 5580,
    success: 5536,
    error: 44,
    latency: 36.8,
    last_hit: '2026-12-01T08:40:00Z',
  },
  {
    id: {
      api_id: 'acme-customer-graph',
      api_name: 'Customers',
      queries: { getProfile: 1940, listAddresses: 960 },
    },
    hits: 2900,
    success: 2878,
    error: 22,
    latency: 28.4,
    last_hit: '2026-12-01T08:05:00Z',
  },
];

const geoRows = [
  { id: { iso_country: 'US' }, hits: 11420, success: 11268, error: 152, last_hit: '2026-12-01T08:56:00Z' },
  { id: { iso_country: 'GB' }, hits: 6840, success: 6742, error: 98, last_hit: '2026-12-01T08:51:00Z' },
  { id: { iso_country: 'DE' }, hits: 3920, success: 3876, error: 44, last_hit: '2026-12-01T08:38:00Z' },
  { id: { iso_country: 'JP' }, hits: 2150, success: 2124, error: 26, last_hit: '2026-12-01T08:15:00Z' },
  { id: { iso_country: 'AU' }, hits: 1480, success: 1465, error: 15, last_hit: '2026-12-01T07:40:00Z' },
];

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

const sampleLogs = [
  {
    Method: 'GET',
    Path: '/pets/{id}',
    RawPath: '/pets/42',
    ResponseCode: 200,
    TimeStamp: '2026-12-01T08:54:12.418Z',
    UserAgent: 'AcmeMobile/2.4.1',
    Host: 'httpbin.org',
    IPAddress: '198.51.100.24',
    APIID: 'acme-petstore',
    APIName: 'Acme Petstore API',
    APIKey: 'bb3decdf70fa450f',
    OauthID: '',
    RequestTime: 36,
    Geo: { Country: { ISOCode: 'GB' } },
    Tags: ['key-bb3decdf70fa450f', 'api-acme-petstore', 'env-production'],
    RawRequest: b64('GET /pets/42 HTTP/1.1\r\nHost: api.example.com\r\nUser-Agent: AcmeMobile/2.4.1\r\nAccept: application/json\r\n'),
    RawResponse: b64('HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{"id":42,"name":"Milo","status":"available"}'),
  },
  {
    Method: 'POST',
    Path: '/orders',
    RawPath: '/orders',
    ResponseCode: 201,
    TimeStamp: '2026-12-01T08:51:04.102Z',
    UserAgent: 'AcmeCheckout/1.8.0',
    Host: 'httpbin.org',
    IPAddress: '203.0.113.42',
    APIID: 'acme-orders',
    APIName: 'Acme Orders API',
    APIKey: '4a91e8c310bd7f22',
    OauthID: '',
    RequestTime: 54,
    Geo: { Country: { ISOCode: 'US' } },
    Tags: ['key-4a91e8c310bd7f22', 'api-acme-orders', 'env-production'],
    RawRequest: b64('POST /orders HTTP/1.1\r\nHost: api.example.com\r\nContent-Type: application/json\r\n\r\n{"petId":42,"quantity":1}'),
    RawResponse: b64('HTTP/1.1 201 Created\r\nContent-Type: application/json\r\n\r\n{"orderId":"ord-9041","status":"placed"}'),
  },
  {
    Method: 'GET',
    Path: '/pets/{id}',
    RawPath: '/pets/999',
    ResponseCode: 404,
    TimeStamp: '2026-12-01T08:47:39.885Z',
    UserAgent: 'curl/8.7.1',
    Host: 'httpbin.org',
    IPAddress: '198.51.100.88',
    APIID: 'acme-petstore',
    APIName: 'Acme Petstore API',
    APIKey: '00000000',
    OauthID: '',
    RequestTime: 19,
    Geo: { Country: { ISOCode: 'DE' } },
    Tags: ['key-00000000', 'api-acme-petstore'],
    RawRequest: b64('GET /pets/999 HTTP/1.1\r\nHost: api.example.com\r\nUser-Agent: curl/8.7.1\r\n'),
    RawResponse: b64('HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\n\r\n{"error":"Pet not found"}'),
  },
  {
    Method: 'GET',
    Path: '/orders/{orderId}',
    RawPath: '/orders/ord-9041',
    ResponseCode: 200,
    TimeStamp: '2026-12-01T08:42:11.004Z',
    UserAgent: 'AcmeMobile/2.4.1',
    Host: 'httpbin.org',
    IPAddress: '203.0.113.19',
    APIID: 'acme-orders',
    APIName: 'Acme Orders API',
    APIKey: 'bb3decdf70fa450f',
    OauthID: '',
    RequestTime: 28,
    Geo: { Country: { ISOCode: 'US' } },
    Tags: ['key-bb3decdf70fa450f', 'api-acme-orders'],
    RawRequest: b64('GET /orders/ord-9041 HTTP/1.1\r\nHost: api.example.com\r\n'),
    RawResponse: b64('HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{"orderId":"ord-9041","status":"placed"}'),
  },
];

function json(data: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify(data) };
}

async function installAnalyticsRoutes(page: Page) {
  // Activity Overview + API Details usage time-series
  await page.route(/\/api\/usage\/\d+\/\d+\/\d+\/\d+\/\d+\/\d+/, (route) => {
    const url = route.request().url();
    const isPetstore = url.includes('api_id=acme-petstore');
    return route.fulfill(json({ data: isPetstore ? petstoreUsage : overviewUsage, pages: 1 }));
  });

  // Activity by API table
  await page.route(/\/api\/usage\/apis\//, (route) => route.fulfill(json({ data: apiActivityRows, pages: 1 })));

  // Activity by Graph charts + table
  await page.route(/\/api\/usage\/graphs\//, (route) => route.fulfill(json({ data: graphActivityRows, pages: 1 })));

  // Errors count time-series (Activity by errors)
  await page.route(/\/api\/errors\/count\//, (route) => route.fulfill(json({ data: errorsChartUsage, pages: 1 })));

  // Errors by category (Overview daily stacked bar, API details pie, Errors table)
  await page.route(/\/api\/errors\/category\//, (route) => {
    const url = route.request().url();
    if (url.includes('res=day')) {
      return route.fulfill(json({ data: overviewErrorsByDay, pages: 1 }));
    }
    if (url.includes('api_id=acme-petstore')) {
      return route.fulfill(json({ data: petstoreErrorsByCategory, pages: 1 }));
    }
    return route.fulfill(json({ data: errorsByCategory, pages: 1 }));
  });

  // Popular endpoints (Activity Overview GET, Activity by Endpoint GET, API Details POST)
  await page.route(/\/api\/activity\/endpoints\//, (route) => {
    const req = route.request();
    const isPostPetstore = req.method() === 'POST' && (req.postData() ?? '').includes('acme-petstore');
    const isQueryPetstore = req.url().includes('api_id=acme-petstore');
    return route.fulfill(json({ data: isPostPetstore || isQueryPetstore ? petstoreEndpoints : popularEndpoints, pages: 1 }));
  });

  // Activity by Key errors breakdown (register before generic keys route)
  await page.route(/\/api\/activity\/keys\/errors\//, (route) =>
    route.fulfill(json({ data: keyErrorsByCategory, pages: 1 })),
  );

  // Activity by Key drill-down time-series (/api/activity/keys/<keyId>/<sD>/...)
  await page.route(/\/api\/activity\/keys\/[a-f0-9]+\/\d+\//, (route) =>
    route.fulfill(json({ data: keyUsage, pages: 1 })),
  );

  // Activity by Key table (/api/activity/keys/<sD>/...)
  await page.route(/\/api\/activity\/keys\/\d+\//, (route) =>
    route.fulfill(json({ data: keyActivityRows, pages: 1 })),
  );

  // Geographic Distribution
  await page.route(/\/api\/activity\/country\//, (route) => route.fulfill(json({ data: geoRows, pages: 1 })));

  // Log Browser
  await page.route(/\/api\/logs\//, (route) => route.fulfill(json({ data: sampleLogs, pages: 1 })));

  // OAuth Client analytics & app details
  await page.route(/\/api\/activity\/oauthid\//, (route) => route.fulfill(json({ data: oauthUsage, pages: 1 })));
  await page.route(/\/api\/apis\/oauth\/acme-petstore\/0caadc33b98f40ec5df412d2cc306b34/, (route) =>
    route.fulfill(
      json({
        client_id: '0caadc33b98f40ec5df412d2cc306b34',
        secret: 'YTg3NzliYWEtNDhlOS00OTZjLTZjNzctMGY2ZGQwMjA3MmE4',
        redirect_uri: 'https://app.example.com/oauth/callback',
        policy_id: 'acme-petstore-policy',
      }),
    ),
  );
  await page.route(/\/api\/portal\/policies\/acme-petstore-policy/, (route) =>
    route.fulfill(json({ _id: 'acme-petstore-policy', name: 'Acme Petstore Standard' })),
  );
}

// Scroll the left sidebar so the Monitoring group and active nav link are visible.
async function scrollSidebarTo(page: Page, href: string) {
  await page.locator(`a.sidebar-nav-link[href="${href}"]`).evaluate((el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  });
}

// Scroll the main content container (not window) to a specific vertical offset.
async function scrollContentTo(page: Page, top: number) {
  await page.evaluate((y) => {
    const content = document.querySelector('.page-details-wrapper, .activity-overview, main');
    let el: HTMLElement | null = (content as HTMLElement) ?? document.body;
    while (el && el !== document.documentElement) {
      const style = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 20 && /(auto|scroll)/.test(style.overflowY)) {
        el.scrollTop = y;
        return;
      }
      el = el.parentElement;
    }
    window.scrollTo(0, y);
  }, top);
}

// Scroll the main content container so a heading sits cleanly below any sticky header.
async function scrollToHeading(heading: Locator, topOffset = 120) {
  await heading.evaluate((el, pad) => {
    let p: HTMLElement | null = el.parentElement;
    while (p && p !== document.documentElement) {
      const style = getComputedStyle(p);
      if (p.scrollHeight > p.clientHeight + 20 && /(auto|scroll)/.test(style.overflowY)) {
        const rect = el.getBoundingClientRect();
        const pRect = p.getBoundingClientRect();
        p.scrollTop += rect.top - pRect.top - pad;
        return;
      }
      p = p.parentElement;
    }
    el.scrollIntoView({ block: 'start' });
  }, topOffset);
}

// Wait for loaders to disappear and ECharts canvas animations (~1s) to settle completely.
async function waitForCharts(page: Page) {
  await page.locator('.tyk-loading').waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(2000);
}

test.beforeEach(async ({ page }) => {
  await login(page);
  // Start the clock at FIXED_NOW while allowing real-time ticking so ECharts
  // canvas animations advance smoothly to 100% completion.
  await page.clock.install({ time: FIXED_NOW });
  await installAnalyticsRoutes(page);
});

test('Activity overview: Requests chart and Error Breakdown / Most Popular Endpoints', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/activity-overview');
  await page.locator('canvas').first().waitFor();
  await scrollSidebarTo(page, '/activity-overview');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-overview`);

  await scrollToHeading(page.getByRole('heading', { name: 'Error Breakdown' }), 140);
  await page.waitForTimeout(400);
  await shot(page, `${DIR}/activity-overview-breakdown`);
});

test('Activity logs: Log Browser with expanded request details', async ({ page }) => {
  await page.goto(`${env.dashboardUrl}/logs?startDate=${LOGS_START_MS}&endDate=${LOGS_END_MS}&p=1`);
  await page.getByText('STATUS CODE:').first().waitFor();
  await scrollSidebarTo(page, '/logs');
  // Dashboard's flatpickr range input displays the same time on both ends; show the 1-hour window cleanly.
  await page.locator('input[placeholder*="to"], .flatpickr-input').first().evaluate((el) => {
    (el as HTMLInputElement).value = '01/12/2026 08:00 to 01/12/2026 09:00';
  }).catch(() => {});
  await page.waitForTimeout(400);
  // Expand the 2nd row so a collapsed row is visible above the expanded metadata and payloads.
  await page.locator('.tyk-panel__header').nth(1).click();
  await page.getByText('Request Metadata').first().waitFor();
  await page.waitForTimeout(400);
  await shot(page, `${DIR}/log-browser`);
});

test('Activity by API: table and single-API drill-down', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/activity-api');
  await page.getByText('Acme Petstore API').first().waitFor();
  await scrollSidebarTo(page, '/activity-api');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-api`);

  await page.goto(env.dashboardUrl + '/activity-api/acme-petstore?api_name=Acme%20Petstore%20API');
  await page.locator('canvas').first().waitFor();
  await scrollSidebarTo(page, '/activity-api');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-api-details`);

  await scrollToHeading(page.getByRole('heading', { name: /Error breakdown/i }), 110);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/activity-by-api-breakdown`);
});

test('Activity by Key: table and single-key drill-down', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/activity-key');
  await page.getByText('acme-mobile-app').first().waitFor();
  await scrollSidebarTo(page, '/activity-key');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-key`);

  await page.goto(env.dashboardUrl + '/activity-key/bb3decdf70fa450f');
  await page.locator('canvas').first().waitFor();
  await scrollSidebarTo(page, '/activity-key');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-key-details`);

  await scrollToHeading(page.getByRole('heading', { name: /Errors by category/i }), 110);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/activity-by-key-errors`);
});

test('Activity by endpoint: Endpoint popularity table', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/endpoint-popularity');
  await page.getByText('/pets/{id}').first().waitFor();
  await scrollSidebarTo(page, '/endpoint-popularity');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-endpoint`);
});

test('Activity by Graph: Graph Analytics charts and table', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/activity-graph');
  await page.locator('canvas').first().waitFor();
  await scrollSidebarTo(page, '/activity-graph');
  await waitForCharts(page);
  await shot(page, `${DIR}/activity-by-graph`);
});

test('Activity by location: Geographic Distribution map and table', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/geo');
  await page.locator('canvas').first().waitFor();
  await page.getByText('GB').first().waitFor();
  await scrollSidebarTo(page, '/geo');
  await waitForCharts(page);
  await scrollContentTo(page, 130);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/activity-by-location`);
});

test('Activity by errors: Average errors over time and Errors by category', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/error-listing');
  await page.locator('canvas').first().waitFor();
  await page.getByText(/Not found \(404\)/i).first().waitFor();
  await scrollSidebarTo(page, '/error-listing');
  await waitForCharts(page);
  await scrollContentTo(page, 300);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/activity-by-errors`);
});

test('Activity by OAuth Client: View OAuth App Details and Analytics', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/apis/acme-petstore/oauth/0caadc33b98f40ec5df412d2cc306b34');
  await page.locator('canvas').first().waitFor();
  await page.getByText('0caadc33b98f40ec5df412d2cc306b34').first().waitFor();
  await waitForCharts(page);
  await scrollContentTo(page, 295);
  await page.waitForTimeout(300);
  await shot(page, `${DIR}/oauth-client-analytics`);
});
