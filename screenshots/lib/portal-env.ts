export const portalEnv = {
  portalUrl: (process.env.TYK_PORTAL_URL ?? 'http://localhost:3101').replace(/\/$/, ''),
  dashboardUrl: (process.env.TYK_DASHBOARD_URL ?? 'http://localhost:3100').replace(/\/$/, ''),
  adminSecret: process.env.TYK_DASHBOARD_ADMIN_SECRET ?? 'docs-screenshots-admin',
  orgId: process.env.TYK_ORG_ID ?? '',
};

export const portalAdmin = {
  first_name: 'Priya',
  last_name: 'Shah',
  email: 'priya.shah@example.com',
  password: 'Docs-screenshots-2026!',
};

export const portalDeveloper = {
  first_name: 'Alex',
  last_name: 'Morgan',
  email: 'alex.morgan@example.com',
  password: 'Sample-user-2026!',
};

export const portalPendingDeveloper = {
  first_name: 'Sam',
  last_name: 'Okafor',
  email: 'sam.okafor@example.com',
  password: 'Sample-user-2026!',
};
