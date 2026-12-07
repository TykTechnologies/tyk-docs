import { chromium } from '@playwright/test';
import { portalEnv, portalAdmin, portalDeveloper, portalPendingDeveloper } from './portal-env';

async function jsonCall(url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: text };
  }
}

async function ensureDashboardSeed(): Promise<{ orgId: string; dashKey?: string }> {
  const list = await jsonCall(`${portalEnv.dashboardUrl}/admin/organisations`, {
    headers: { 'admin-auth': portalEnv.adminSecret },
  });
  let orgId = portalEnv.orgId || (list.body?.organisations ?? []).find((o: any) => o.owner_slug === 'example')?.id;
  if (!orgId) {
    const created = await jsonCall(`${portalEnv.dashboardUrl}/admin/organisations`, {
      method: 'POST',
      headers: { 'admin-auth': portalEnv.adminSecret },
      body: JSON.stringify({ owner_name: 'Example Org', owner_slug: 'example', cname_enabled: true }),
    });
    if (created.body?.Status !== 'OK') throw new Error('Cannot create Dashboard org: ' + JSON.stringify(created.body));
    orgId = created.body.Meta;
  }

  const userRes = await jsonCall(`${portalEnv.dashboardUrl}/admin/users`, {
    method: 'POST',
    headers: { 'admin-auth': portalEnv.adminSecret },
    body: JSON.stringify({
      org_id: orgId,
      first_name: portalAdmin.first_name,
      last_name: portalAdmin.last_name,
      email_address: portalAdmin.email,
      active: true,
      user_permissions: { IsAdmin: 'admin' },
      password: portalAdmin.password,
    }),
  });

  let dashKey: string | undefined;
  if (userRes.body?.Status === 'OK') {
    const { id, access_key } = userRes.body.Meta;
    dashKey = access_key;
    await jsonCall(`${portalEnv.dashboardUrl}/api/users/${id}/actions/reset`, {
      method: 'POST',
      headers: { Authorization: access_key },
      body: JSON.stringify({ new_password: portalAdmin.password, user_permissions: { IsAdmin: 'admin' } }),
    });
  }

  if (dashKey) {
    const apis = (await jsonCall(`${portalEnv.dashboardUrl}/api/apis?p=-1`, { headers: { Authorization: dashKey } })).body?.apis ?? [];
    const hasApi = (name: string) => apis.some((a: any) => a.api_definition?.name === name);

    const makeOas = (name: string, id: string, listenPath: string, paths: Record<string, any>) => ({
      openapi: '3.0.3',
      info: { title: name, version: '1.0.0', description: `${name} reference specification.` },
      servers: [{ url: `http://example.com${listenPath}` }],
      paths,
      components: { securitySchemes: { authToken: { type: 'apiKey', in: 'header', name: 'Authorization' } } },
      security: [{ authToken: [] }],
      'x-tyk-api-gateway': {
        info: { id, name, state: { active: true } },
        upstream: { url: 'http://httpbin.org/' },
        server: {
          listenPath: { value: listenPath, strip: true },
          authentication: { enabled: true, securitySchemes: { authToken: { enabled: true } } },
        },
      },
    });

    const ok = (summary: string) => ({ summary, responses: { '200': { description: 'OK' } } });
    const oasDocs = [
      makeOas('Acme Orders API', 'acme-orders', '/acme-orders/', {
        '/orders': { get: { operationId: 'listOrders', ...ok('List customer orders') }, post: { operationId: 'createOrder', ...ok('Create an order') } },
        '/orders/{orderId}': {
          get: {
            operationId: 'getOrder',
            ...ok('Get order details'),
            parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
          },
        },
      }),
      makeOas('Acme Petstore API', 'acme-petstore', '/acme-petstore/', {
        '/pets': { get: { operationId: 'listPets', ...ok('List pets') }, post: { operationId: 'createPet', ...ok('Register a pet') } },
        '/pets/{petId}': {
          get: {
            operationId: 'getPet',
            ...ok('Get pet by ID'),
            parameters: [{ name: 'petId', in: 'path', required: true, schema: { type: 'string' } }],
          },
        },
      }),
    ];

    for (const doc of oasDocs) {
      if (hasApi(doc.info.title)) continue;
      const res = await jsonCall(`${portalEnv.dashboardUrl}/api/apis/oas`, {
        method: 'POST',
        headers: { Authorization: dashKey },
        body: JSON.stringify(doc),
      });
      if (res.body?.Status !== 'OK') throw new Error(`Cannot create ${doc.info.title}: ` + JSON.stringify(res.body));
    }

    const policies = (await jsonCall(`${portalEnv.dashboardUrl}/api/portal/policies?p=-1`, { headers: { Authorization: dashKey } })).body?.Data ?? [];
    const hasPol = (name: string) => policies.some((p: any) => p.name === name);

    const policySpecs = [
      {
        name: 'Acme Orders Product',
        active: true,
        state: 'active',
        rate: -1,
        per: -1,
        quota_max: -1,
        quota_renewal_rate: -1,
        key_expires_in: 0,
        partitions: { quota: false, rate_limit: false, complexity: false, acl: true, per_api: false },
        access_rights: { 'acme-orders': { api_id: 'acme-orders', api_name: 'Acme Orders API', versions: ['Default'], allowed_urls: [] } },
      },
      {
        name: 'Acme Petstore Product',
        active: true,
        state: 'active',
        rate: -1,
        per: -1,
        quota_max: -1,
        quota_renewal_rate: -1,
        key_expires_in: 0,
        partitions: { quota: false, rate_limit: false, complexity: false, acl: true, per_api: false },
        access_rights: { 'acme-petstore': { api_id: 'acme-petstore', api_name: 'Acme Petstore API', versions: ['Default'], allowed_urls: [] } },
      },
      {
        name: 'Acme Standard Plan',
        active: true,
        state: 'active',
        rate: 1000,
        per: 60,
        quota_max: 10000,
        quota_renewal_rate: 3600,
        key_expires_in: 0,
        partitions: { quota: true, rate_limit: true, complexity: false, acl: false, per_api: false },
        access_rights: {},
      },
      {
        name: 'Acme Gold Plan',
        active: true,
        state: 'active',
        rate: 5000,
        per: 60,
        quota_max: -1,
        quota_renewal_rate: 3600,
        key_expires_in: 0,
        partitions: { quota: true, rate_limit: true, complexity: false, acl: false, per_api: false },
        access_rights: {},
      },
    ];

    for (const pol of policySpecs) {
      if (hasPol(pol.name)) continue;
      const res = await jsonCall(`${portalEnv.dashboardUrl}/api/portal/policies`, {
        method: 'POST',
        headers: { Authorization: dashKey },
        body: JSON.stringify(pol),
      });
      if (res.body?.Status !== 'OK') throw new Error(`Cannot create policy ${pol.name}: ` + JSON.stringify(res.body));
    }
  }

  return { orgId, dashKey };
}

async function ensurePortalBootstrapped(): Promise<string> {
  const res = await jsonCall(`${portalEnv.portalUrl}/portal-api/bootstrap`, {
    method: 'POST',
    body: JSON.stringify({
      username: portalAdmin.email,
      password: portalAdmin.password,
      first_name: portalAdmin.first_name,
      last_name: portalAdmin.last_name,
    }),
  });

  if (res.status === 200 && res.body?.data?.api_token) {
    // Wait for Portal to transition from bootstrap server to main server.
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        const check = await fetch(`${portalEnv.portalUrl}/admin/providers`, { redirect: 'manual' });
        if (check.status === 302 || check.status === 200) break;
      } catch {
        // Server briefly closes :3001 while switching from bootstrap to main mux.
      }
    }
    return res.body.data.api_token;
  }

  // Already bootstrapped: log in via browser and read the Admin Profile JWT token.
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ ignoreHTTPSErrors: true });
    await page.goto(`${portalEnv.portalUrl}/auth/password/login`);
    await page.fill('input[name="login"]', portalAdmin.email);
    await page.fill('input[name="password"]', portalAdmin.password);
    await Promise.all([page.waitForURL(/\/admin/), page.click('input[type="submit"]')]);
    await page.goto(`${portalEnv.portalUrl}/admin/admin_profile`);
    const html = await page.content();
    const token = html.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)?.[0];
    if (!token) throw new Error('Could not extract Portal admin API token from /admin/admin_profile');
    return token;
  } finally {
    await browser.close();
  }
}

export async function seedPortal() {
  const { orgId, dashKey } = await ensureDashboardSeed();
  const token = await ensurePortalBootstrapped();

  const papi = (path: string, method = 'GET', body?: unknown) =>
    jsonCall(`${portalEnv.portalUrl}/portal-api${path}`, {
      method,
      headers: { Authorization: token },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  // 1. Ensure Tyk Dashboard provider & synchronize products + plans.
  const providers = (await papi('/providers')).body;
  let provider = Array.isArray(providers) ? providers.find((p: any) => p.Name === 'Tyk Dashboard') : null;
  if (!provider && dashKey) {
    const meta = JSON.stringify({
      URL: 'http://dashboard:3000',
      Secret: dashKey,
      OrgID: orgId,
      Gateway: 'http://gateway:8080',
      InsecureSkipVerify: true,
    });
    const created = await papi('/providers', 'POST', {
      Name: 'Tyk Dashboard',
      Type: 'tyk-pro',
      Configuration: { MetaData: meta },
    });
    provider = created.body;
  }
  if (provider?.ID) {
    await papi(`/providers/${provider.ID}/synchronize`, 'PUT');
  }

  // 2. Publish synced Products and Plans into Public Catalogue (ID 1).
  const products = (await papi('/products')).body ?? [];
  const plans = (await papi('/plans')).body ?? [];
  const productIds = Array.isArray(products) ? products.map((p: any) => p.ID).filter(Boolean) : [];
  const planIds = Array.isArray(plans) ? plans.map((p: any) => p.ID).filter(Boolean) : [];

  if (productIds.length || planIds.length) {
    const cats = (await papi('/catalogues')).body ?? [];
    const pubCat = Array.isArray(cats) ? cats.find((c: any) => c.Name === 'Public Catalogue') ?? cats[0] : null;
    if (pubCat?.ID) {
      await papi(`/catalogues/${pubCat.ID}`, 'PUT', {
        Name: pubCat.Name,
        NameWithSlug: pubCat.NameWithSlug,
        VisibilityStatus: pubCat.VisibilityStatus,
        Products: productIds,
        Plans: planIds,
      });
    }
  }

  // 3. Ensure sample Organisation (Acme Corp) and Teams (Platform Team, Mobile Team).
  const orgs = (await papi('/organisations')).body ?? [];
  let acmeOrg = Array.isArray(orgs) ? orgs.find((o: any) => o.Name === 'Acme Corp') : null;
  if (!acmeOrg) {
    acmeOrg = (await papi('/organisations', 'POST', { Name: 'Acme Corp' })).body;
  }
  let platformTeamId: number | undefined;
  if (acmeOrg?.ID) {
    const teams = (await papi(`/organisations/${acmeOrg.ID}/teams`)).body ?? [];
    const ensureTeam = async (name: string) => {
      const existing = Array.isArray(teams) ? teams.find((t: any) => t.Name === name) : null;
      if (existing) return existing;
      return (await papi(`/organisations/${acmeOrg.ID}/teams`, 'POST', { Name: name })).body;
    };
    const platformTeam = await ensureTeam('Platform Team');
    await ensureTeam('Mobile Team');
    platformTeamId = platformTeam?.ID;
  }

  // 4. Ensure sample Developer users (one active, one pending approval).
  const users = (await papi('/users')).body ?? [];
  const ensureDevUser = async (u: typeof portalDeveloper, active: boolean, role: string) => {
    const existing = Array.isArray(users) ? users.find((x: any) => x.Email === u.email) : null;
    if (existing) return existing;
    const payload: any = {
      First: u.first_name,
      Last: u.last_name,
      Email: u.email,
      Password: u.password,
      Active: active,
      Role: role,
      Provider: 'password',
      OrganisationID: acmeOrg?.ID ?? 1,
      ResetPassword: false,
    };
    if (platformTeamId) payload.Teams = [platformTeamId];
    return (await papi('/users', 'POST', payload)).body;
  };
  const activeDev = await ensureDevUser(portalDeveloper, true, 'consumer-team-member');
  await ensureDevUser(portalPendingDeveloper, false, 'consumer-team-member');

  // 5. Ensure sample Application + 1 Approved Access Request + 1 Pending Access Request.
  const apps = (await papi('/apps')).body ?? [];
  let mobileApp = Array.isArray(apps) ? apps.find((a: any) => a.Name === 'Acme Mobile App') : null;
  if (!mobileApp && activeDev?.ID) {
    mobileApp = (
      await papi('/apps', 'POST', {
        Name: 'Acme Mobile App',
        Description: 'Production mobile client for Acme APIs',
        UserID: activeDev.ID,
      })
    ).body;
  }

  const ordersProd = Array.isArray(products) ? products.find((p: any) => p.Name === 'Acme Orders Product') : null;
  const petstoreProd = Array.isArray(products) ? products.find((p: any) => p.Name === 'Acme Petstore Product') : null;
  const stdPlan = Array.isArray(plans) ? plans.find((p: any) => p.Name === 'Acme Standard Plan') : null;
  const goldPlan = Array.isArray(plans) ? plans.find((p: any) => p.Name === 'Acme Gold Plan') : null;

  if (mobileApp?.ID && ordersProd?.ID && stdPlan?.ID) {
    const listReqs = async () => {
      const r = (await papi('/access_requests')).body;
      return Array.isArray(r) ? r : [];
    };
    const hasReqFor = (reqs: any[], prodName: string) =>
      reqs.some((r: any) => r.Client === 'Acme Mobile App' && String(r.Products ?? '').includes(prodName));

    let reqs = await listReqs();
    if (!hasReqFor(reqs, 'Acme Orders Product')) {
      await papi(`/apps/${mobileApp.ID}/provision`, 'PUT', {
        ProductIDs: [ordersProd.ID],
        PlanID: stdPlan.ID,
        CatalogueID: 1,
      });
      reqs = await listReqs();
      const created = reqs.find((r: any) => r.Client === 'Acme Mobile App' && String(r.Products ?? '').includes('Acme Orders Product'));
      if (created?.ID && created.Status === 'pending') {
        await papi(`/access_requests/${created.ID}/approve`, 'PUT');
      }
    }
    if (petstoreProd?.ID && goldPlan?.ID && !hasReqFor(reqs, 'Acme Petstore Product')) {
      await papi(`/apps/${mobileApp.ID}/provision`, 'PUT', {
        ProductIDs: [petstoreProd.ID],
        PlanID: goldPlan.ID,
        CatalogueID: 1,
      });
    }
  }
}
