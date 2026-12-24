import * as fs from 'fs';
import * as path from 'path';
import { X509Certificate } from 'crypto';
import { request } from '@playwright/test';
import { env, docsUser } from './env';

type User = {
  first_name: string;
  last_name: string;
  email_address: string;
  password?: string;
  admin?: boolean;
};

async function call(path: string, init: RequestInit) {
  const res = await fetch(env.dashboardUrl + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  return res.json() as Promise<any>;
}

// Creates a Dashboard user. Safe to run again: an existing user is left as is.
export async function ensureUser(u: User) {
  const body = {
    org_id: env.orgId,
    first_name: u.first_name,
    last_name: u.last_name,
    email_address: u.email_address,
    active: true,
    user_permissions: u.admin ? { IsAdmin: 'admin' } : { analytics: 'read', apis: 'read' },
    password: u.password ?? 'Sample-user-2026!',
  };
  const created = await call('/admin/users', {
    method: 'POST',
    headers: { 'admin-auth': env.adminSecret },
    body: JSON.stringify(body),
  });
  if (created.Status === 'OK') {
    // The Admin API does not set the password on create, so set it now.
    const { id, access_key } = created.Meta;
    const reset = await call(`/api/users/${id}/actions/reset`, {
      method: 'POST',
      headers: { Authorization: access_key },
      body: JSON.stringify({ new_password: body.password, user_permissions: body.user_permissions }),
    });
    if (reset.Status !== 'OK') throw new Error(`Password reset failed for ${u.email_address}: ${reset.Message}`);
    return;
  }
  if (/already exists/i.test(created.Message ?? '')) return;
  throw new Error(`Cannot create ${u.email_address}: ${JSON.stringify(created)}`);
}

export const sampleUsers: User[] = [
  { first_name: 'Alex', last_name: 'Morgan', email_address: 'alex.morgan@example.com' },
  { first_name: 'Sam', last_name: 'Okafor', email_address: 'sam.okafor@example.com' },
  { first_name: 'Maria', last_name: 'Lopez', email_address: 'maria.lopez@example.com' },
];

// On a fresh stack there is no organisation yet. Create one when TYK_ORG_ID is not set.
async function ensureOrg() {
  if (env.orgId) return;
  const list = await call('/admin/organisations', { method: 'GET', headers: { 'admin-auth': env.adminSecret } });
  const existing = (list.organisations ?? []).find((o: any) => o.owner_slug === 'example');
  if (existing) {
    env.orgId = existing.id;
    process.env.TYK_ORG_ID = existing.id;
    return;
  }
  const res = await call('/admin/organisations', {
    method: 'POST',
    headers: { 'admin-auth': env.adminSecret },
    body: JSON.stringify({ owner_name: 'Example Org', owner_slug: 'example', cname_enabled: true }),
  });
  if (res.Status !== 'OK') throw new Error(`Cannot create organisation: ${JSON.stringify(res)}`);
  env.orgId = res.Meta;
  // Tests run in worker processes, which read the ID from the environment.
  process.env.TYK_ORG_ID = res.Meta;
}

// Logs in as the docs user with the login form and returns the user's
// Tyk Dashboard API access key. The Admin API cannot look up an existing user.
async function docsUserKey(): Promise<string> {
  const ctx = await request.newContext({ baseURL: env.dashboardUrl, ignoreHTTPSErrors: true });
  const html = await (await ctx.get('/')).text();
  const raw = html.match(/name="csrf_token" value="([^"]*)"/)?.[1] ?? '';
  const csrf = raw.replace(/&#43;/g, '+').replace(/&#x2B;/gi, '+').replace(/&#61;/g, '=').replace(/&amp;/g, '&');
  await ctx.post('/login', {
    form: { username: docsUser.email_address, password: docsUser.password, csrf_token: csrf },
    headers: { Origin: env.dashboardUrl, Referer: env.dashboardUrl + '/' },
    maxRedirects: 0,
  });
  const me = await (await ctx.get('/api/users/me')).json();
  await ctx.dispose();
  if (!me.access_key) throw new Error('Cannot read the access key of ' + docsUser.email_address);
  return me.access_key;
}

const httpbin = 'http://httpbin.org/';

// A Tyk Classic API with two versions. The Endpoint Designer lists the paths below.
const petstorePaths = (extra: { path: string; method: string }[] = []) => ({
  name: '',
  use_extended_paths: true,
  extended_paths: {
    track_endpoints: [
      { path: '/pets', method: 'GET' },
      { path: '/pets', method: 'POST' },
      { path: '/pets/{id}', method: 'GET' },
      ...extra,
    ],
  },
});
const petstoreClassic = {
  name: 'Acme Petstore API',
  slug: 'acme-petstore',
  api_id: 'acme-petstore',
  org_id: '',
  use_keyless: false,
  use_standard_auth: true,
  auth: { auth_header_name: 'Authorization' },
  auth_configs: { authToken: { auth_header_name: 'Authorization' } },
  active: true,
  proxy: { listen_path: '/acme-petstore/', target_url: httpbin, strip_listen_path: true },
  definition: { location: 'header', key: 'x-api-version' },
  version_data: {
    not_versioned: false,
    default_version: 'v1',
    versions: {
      v1: { ...petstorePaths(), name: 'v1' },
      v2: { ...petstorePaths([{ path: '/pets/{id}', method: 'DELETE' }]), name: 'v2' },
    },
  },
};

// Tyk OAS APIs. The orders API has endpoints, the inventory API has none.
function oasApi(name: string, id: string, listenPath: string, paths: Record<string, any>, secured: boolean) {
  return {
    openapi: '3.0.3',
    info: { title: name, version: '1.0.0' },
    servers: [{ url: 'http://example.com' + listenPath }],
    paths,
    ...(secured
      ? {
          components: { securitySchemes: { authToken: { type: 'apiKey', in: 'header', name: 'Authorization' } } },
          security: [{ authToken: [] }],
        }
      : {}),
    'x-tyk-api-gateway': {
      info: { id, name, state: { active: true } },
      upstream: { url: httpbin },
      server: {
        listenPath: { value: listenPath, strip: true },
        ...(secured ? { authentication: { enabled: true, securitySchemes: { authToken: { enabled: true } } } } : {}),
      },
    },
  };
}

const ok = (summary: string) => ({ summary, responses: { '200': { description: 'OK' } } });
const ordersOas = oasApi(
  'Acme Orders API',
  'acme-orders',
  '/acme-orders/',
  {
    '/orders': { get: { operationId: 'listOrders', ...ok('List orders') }, post: { operationId: 'createOrder', ...ok('Create an order') } },
    '/orders/{orderId}': {
      get: {
        operationId: 'getOrder',
        ...ok('Get an order'),
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
      },
    },
  },
  true,
);
const inventoryOas = oasApi('Acme Inventory API', 'acme-inventory', '/acme-inventory/', {}, false);

// Every API and Policy that this file seeds starts with this prefix. Specs that
// show a list hide the rows of other seeds with it.
export const SEED_PREFIX = 'Acme ';
export const seedNames = {
  classicApi: 'Acme Petstore API',
  oasApi: 'Acme Orders API',
  emptyOasApi: 'Acme Inventory API',
  policies: ['Acme Orders Gold', 'Acme Petstore Standard'],
};

async function api(key: string, path: string, method = 'GET', body?: unknown) {
  return call('/api' + path, { method, headers: { Authorization: key }, body: body ? JSON.stringify(body) : undefined });
}

// The seeded APIs have fixed API IDs: acme-petstore, acme-orders and acme-inventory.
export async function ensureApis(key: string) {
  const list = async () => ((await api(key, '/apis?p=-1')).apis ?? []) as any[];
  const apis = await list();
  const has = (n: string) => apis.some((a) => a.api_definition?.name === n);
  if (!has(petstoreClassic.name)) {
    const res = await api(key, '/apis', 'POST', { api_definition: { ...petstoreClassic, org_id: env.orgId } });
    if (res.Status !== 'OK') throw new Error('Cannot create the Tyk Classic API: ' + JSON.stringify(res));
  }
  for (const doc of [ordersOas, inventoryOas]) {
    if (has(doc.info.title)) continue;
    const res = await api(key, '/apis/oas', 'POST', doc);
    if (res.Status !== 'OK') throw new Error(`Cannot create ${doc.info.title}: ` + JSON.stringify(res));
  }
}

async function ensurePolicy(key: string, name: string, apiName: string, apiId: string, rate: number) {
  const list = (await api(key, '/portal/policies?p=-1')).Data ?? [];
  if (list.some((p: any) => p.name === name)) return;
  const res = await api(key, '/portal/policies', 'POST', {
    name,
    active: true,
    state: 'active',
    rate,
    per: 60,
    quota_max: -1,
    quota_renewal_rate: 3600,
    key_expires_in: 0,
    access_rights: { [apiId]: { api_id: apiId, api_name: apiName, versions: apiId === 'acme-petstore' ? ['v1'] : ['Default'], allowed_urls: [] } },
  });
  if (res.Status !== 'OK') throw new Error(`Cannot create policy ${name}: ` + JSON.stringify(res));
}

// Second batch of seeds, used by the middleware, plugin and SOAP specs. Every
// API that this batch seeds starts with GLOBEX_PREFIX and has a fixed API ID.
export const GLOBEX_PREFIX = 'Globex ';
export const globex = {
  oasApi: { name: 'Globex Echo API', id: 'globex-echo', endpoint: { method: 'GET', path: '/anything' } },
  classicApi: { name: 'Globex Echo Classic API', id: 'globex-echo-classic' },
};

const globexOas = oasApi(
  globex.oasApi.name,
  globex.oasApi.id,
  '/globex-echo/',
  { '/anything': { get: { operationId: 'anythingget', ...ok('Echo the request') } } },
  false,
);

const globexClassic = {
  name: globex.classicApi.name,
  slug: 'globex-echo-classic',
  api_id: globex.classicApi.id,
  org_id: '',
  use_keyless: true,
  active: true,
  proxy: { listen_path: '/globex-echo-classic/', target_url: httpbin, strip_listen_path: true },
  version_data: {
    not_versioned: true,
    default_version: 'Default',
    versions: { Default: { name: 'Default', use_extended_paths: true, extended_paths: {} } },
  },
};

export async function ensureGlobexApis(key: string) {
  const apis = ((await api(key, '/apis?p=-1')).apis ?? []) as any[];
  const has = (n: string) => apis.some((a) => a.api_definition?.name === n);
  if (!has(globexClassic.name)) {
    const res = await api(key, '/apis', 'POST', { api_definition: { ...globexClassic, org_id: env.orgId } });
    if (res.Status !== 'OK') throw new Error(`Cannot create ${globexClassic.name}: ` + JSON.stringify(res));
  }
  if (!has(globexOas.info.title)) {
    const res = await api(key, '/apis/oas', 'POST', globexOas);
    if (res.Status !== 'OK') throw new Error(`Cannot create ${globexOas.info.title}: ` + JSON.stringify(res));
  }
}

// A public certificate (fixed validity dates, no private key) and three APIs that
// reference it, for the certificate details spec. Hooli names start with HOOLI_PREFIX.
export const HOOLI_PREFIX = 'Hooli ';
export const hooliCert = { file: path.join(__dirname, '..', 'fixtures', 'hooli-payments-cert.pem') };

// Uploads the certificate and returns its ID: the organisation ID followed by the
// SHA-256 fingerprint. Safe to run again: an existing certificate is left as is.
export async function ensureHooliCert(key: string): Promise<string> {
  const pem = fs.readFileSync(hooliCert.file);
  const id = env.orgId + new X509Certificate(pem).fingerprint256.replace(/:/g, '').toLowerCase();
  const form = new FormData();
  form.append('file', new Blob([pem]), 'hooli-payments-cert.pem');
  const res = (await (await fetch(env.dashboardUrl + '/api/certs', { method: 'POST', headers: { Authorization: key }, body: form })).json()) as any;
  if (res.id !== id && !/already exists/i.test(res.Message ?? '')) throw new Error('Cannot upload the certificate: ' + JSON.stringify(res));
  return id;
}

// Payments: client mTLS on, upstream mTLS switched off, segment tag us-east. Legacy: deactivated.
function hooliOas(name: string, id: string, certId: string, active: boolean, upstreamMtls: boolean, tags: string[]) {
  const doc = oasApi(name, id, `/${id}/`, {}, false);
  const x = doc['x-tyk-api-gateway'] as any;
  x.info.state.active = active;
  x.server.clientCertificates = { enabled: true, allowlist: [certId] };
  if (tags.length) x.server.gatewayTags = { enabled: true, tags };
  if (upstreamMtls) {
    x.upstream.mutualTLS = { enabled: false, domainToCertificateMapping: [{ domain: '*', certificate: certId }] };
  }
  return doc;
}

export const hooli = {
  payments: 'Hooli Payments API #payments',
  orders: 'Hooli Orders API #orders',
  legacy: 'Hooli Legacy Payments API #payments',
};

export async function ensureHooliApis(key: string, certId: string) {
  const apis = ((await api(key, '/apis?p=-1')).apis ?? []) as any[];
  const has = (n: string) => apis.some((a) => a.api_definition?.name === n);
  const oas = [
    hooliOas(hooli.payments, 'hooli-payments', certId, true, true, ['us-east']),
    hooliOas(hooli.legacy, 'hooli-legacy-payments', certId, false, false, []),
  ];
  for (const doc of oas) {
    if (has(doc.info.title)) continue;
    const res = await api(key, '/apis/oas', 'POST', doc);
    if (res.Status !== 'OK') throw new Error(`Cannot create ${doc.info.title}: ` + JSON.stringify(res));
  }
  if (!has(hooli.orders)) {
    const classic = {
      name: hooli.orders,
      slug: 'hooli-orders',
      api_id: 'hooli-orders',
      org_id: env.orgId,
      use_keyless: false,
      use_standard_auth: false,
      use_mutual_tls_auth: true,
      client_certificates: [certId],
      tags: ['eu-west'],
      active: true,
      proxy: { listen_path: '/hooli-orders/', target_url: httpbin, strip_listen_path: true },
      version_data: {
        not_versioned: true,
        default_version: 'Default',
        versions: { Default: { name: 'Default', use_extended_paths: true, extended_paths: {} } },
      },
    };
    const res = await api(key, '/apis', 'POST', { api_definition: classic });
    if (res.Status !== 'OK') throw new Error(`Cannot create ${hooli.orders}: ` + JSON.stringify(res));
  }
}

// User groups for the user groups spec. Specs that show the list hide groups
// whose name does not start with GLOBEX_PREFIX.
export const globexUserGroups = [
  { name: 'Globex API Editors', description: 'Create and edit APIs and policies', user_permissions: { apis: 'write', policies: 'write', analytics: 'read' } },
  { name: 'Globex Analysts', description: 'Read analytics and logs', user_permissions: { analytics: 'read', log: 'read' } },
];

export async function ensureGlobexUserGroups(key: string) {
  const groups = ((await api(key, '/usergroups?p=-1')).groups ?? []) as any[];
  for (const g of globexUserGroups) {
    if (groups.some((x) => x.name === g.name)) continue;
    const res = await api(key, '/usergroups', 'POST', { ...g, active: true });
    if (res.Status !== 'OK') throw new Error(`Cannot create user group ${g.name}: ` + JSON.stringify(res));
  }
}

// A Tyk Classic API like the one that the Dashboard makes from the
// NumberConversion WSDL, for advanced-configuration/transform-traffic/soap-rest.mdx.
// It has the same name, paths and plugins, but httpbin.org as the upstream.
const numberConversionPaths = ['NumberConversion/NumberToWords', 'NumberConversion/NumberToDollars'];
const numberConversionClassic = {
  name: 'NumberConversion',
  slug: 'numberconversion',
  api_id: 'globex-numberconversion',
  org_id: '',
  use_keyless: true,
  active: true,
  proxy: { listen_path: '/NumberConversion/', target_url: httpbin, strip_listen_path: true },
  version_data: {
    not_versioned: false,
    default_version: '1.0.0',
    versions: {
      '1.0.0': {
        name: '1.0.0',
        use_extended_paths: true,
        extended_paths: {
          url_rewrites: numberConversionPaths.map((path) => ({
            path,
            method: 'POST',
            match_pattern: path,
            rewrite_to: httpbin + 'anything',
          })),
          track_endpoints: numberConversionPaths.map((path) => ({ path, method: 'POST' })),
        },
      },
    },
  },
};
export const numberConversion = { name: numberConversionClassic.name, id: numberConversionClassic.api_id };

export async function ensureNumberConversionApi(key: string) {
  const apis = ((await api(key, '/apis?p=-1')).apis ?? []) as any[];
  if (apis.some((a) => a.api_definition?.api_id === numberConversionClassic.api_id)) return;
  const res = await api(key, '/apis', 'POST', { api_definition: { ...numberConversionClassic, org_id: env.orgId } });
  if (res.Status !== 'OK') throw new Error('Cannot create the NumberConversion API: ' + JSON.stringify(res));
}

// A Tyk OAS API that uses JWT Auth with claim validation, for the JWT spec.
// It has no Policy fields, so the blocking rules decide access (claims-only mode).
export const hooliJwtApi = { name: 'Hooli JWT API', id: 'hooli-jwt' };

const hooliJwtOas = {
  openapi: '3.0.3',
  info: { title: hooliJwtApi.name, version: '1.0.0' },
  servers: [{ url: 'http://example.com/hooli-jwt/' }],
  paths: { '/anything': { get: { operationId: 'anythingget', ...ok('Echo the request') } } },
  components: { securitySchemes: { jwt: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  security: [{ jwt: [] }],
  'x-tyk-api-gateway': {
    info: { id: hooliJwtApi.id, name: hooliJwtApi.name, state: { active: true } },
    upstream: { url: httpbin },
    server: {
      listenPath: { value: '/hooli-jwt/', strip: true },
      authentication: {
        enabled: true,
        securitySchemes: {
          jwt: {
            enabled: true,
            header: { enabled: true, name: 'Authorization' },
            signingMethod: 'hmac',
            source: Buffer.from('docs-screenshots-secret').toString('base64'),
            allowedIssuers: ['https://idp.example.com'],
            allowedAudiences: ['payments-api'],
            customClaimValidation: {
              tenant_id: { type: 'exact_match', allowedValues: ['acme'] },
              scopes: { type: 'contains', allowedValues: ['read:orders'] },
              'account.tier': { type: 'exact_match', allowedValues: [2, 3] },
              customer_id: { type: 'required' },
              email_verified: { type: 'exact_match', allowedValues: [true], nonBlocking: true },
            },
          },
        },
      },
    },
  },
};

export async function ensureHooliJwtApi(key: string) {
  const apis = ((await api(key, '/apis?p=-1')).apis ?? []) as any[];
  if (apis.some((a) => a.api_definition?.name === hooliJwtOas.info.title)) return;
  const res = await api(key, '/apis/oas', 'POST', hooliJwtOas);
  if (res.Status !== 'OK') throw new Error(`Cannot create ${hooliJwtOas.info.title}: ` + JSON.stringify(res));
}

// MCP proxies for the MCP Gateway specs, with the names that the MCP pages use.
// The upstream of the remote proxies is the mock-mcp service in stack/docker-compose.yml.
// The specs create and delete them, because the Policy screens list MCP proxies
// together with the APIs that other specs show.
export const mcp = {
  mock: { name: 'Mock MCP Server', id: 'mock-mcp-server' },
  github: { name: 'github', id: 'github-mcp' },
  orders: { name: 'orders', id: 'orders-mcp' },
  aggregator: { name: 'company-tools', id: 'company-tools-mcp' },
};

function mcpProxy(p: { name: string; id: string }, description: string, upstream: string, middleware = {}, extra = {}) {
  const listenPath = `/${p.name.toLowerCase().replace(/ /g, '-')}/`;
  const doc = oasApi(p.name, p.id, listenPath, {}, false) as any;
  doc.info.description = description;
  doc['x-tyk-api-gateway'].upstream.url = upstream;
  doc['x-tyk-api-gateway'].middleware = middleware;
  return { ...doc, ...extra };
}

export async function ensureMcpProxies() {
  const key = await docsUserKey();
  const remote = 'http://mcp.example.com:7878/mcp';
  const existing = ((await api(key, '/mcps?p=-1')).mcps ?? []) as any[];
  const docs = [
    mcpProxy(mcp.mock, 'Mock server with 15 sample tools', remote),
    mcpProxy(mcp.github, 'Remote MCP server for repository tools', remote),
    mcpProxy(mcp.orders, 'Order tools generated from the Acme Orders API', 'tyk://acme-orders/mcp', {}, {
      'x-tyk-mcp-server': {
        primitives: [
          { source: { operationId: 'listOrders' }, name: 'list_orders', allow: true },
          { source: { operationId: 'createOrder' }, name: 'create_order', allow: true },
          { source: { operationId: 'getOrder' }, name: 'get_order', allow: true },
        ],
      },
    }),
    // Last, because Tyk checks that the aggregated proxies exist.
    mcpProxy(mcp.aggregator, 'Tools from the orders and github proxies', 'tyk://mcp-aggregator', { mcpTools: { orders__list_orders: { allow: { enabled: true } } } }, {
      'x-tyk-mcp-aggregator': {
        upstreams: [
          { apiId: mcp.orders.id, alias: 'orders' },
          { apiId: mcp.github.id, alias: 'github' },
        ],
      },
    }),
  ];
  for (const doc of docs) {
    if (existing.some((m) => m.info?.title === doc.info.title)) continue;
    const res = await api(key, '/mcps', 'POST', doc);
    if (res.Status !== 'OK') throw new Error(`Cannot create the MCP proxy ${doc.info.title}: ` + JSON.stringify(res));
  }
}

export async function deleteMcpProxies() {
  const key = await docsUserKey();
  // The aggregator first: Tyk does not delete a proxy that an aggregator uses.
  for (const { id } of [mcp.aggregator, mcp.orders, mcp.github, mcp.mock]) {
    const res = await api(key, `/mcps/${id}`, 'DELETE');
    if (res.Status !== 'OK') throw new Error(`Cannot delete the MCP proxy ${id}: ` + JSON.stringify(res));
  }
}

export async function seedDashboard() {
  await ensureOrg();
  await ensureUser({ ...docsUser, admin: true });
  for (const u of sampleUsers) await ensureUser(u);
  const key = await docsUserKey();
  await ensureApis(key);
  await ensurePolicy(key, 'Acme Petstore Standard', seedNames.classicApi, 'acme-petstore', 1000);
  await ensurePolicy(key, 'Acme Orders Gold', seedNames.oasApi, 'acme-orders', 5000);
  await ensureGlobexApis(key);
  await ensureGlobexUserGroups(key);
  await ensureNumberConversionApi(key);
  await ensureHooliApis(key, await ensureHooliCert(key));
  await ensureHooliJwtApi(key);
}
