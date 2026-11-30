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

export async function seedDashboard() {
  await ensureOrg();
  await ensureUser({ ...docsUser, admin: true });
  for (const u of sampleUsers) await ensureUser(u);
}
