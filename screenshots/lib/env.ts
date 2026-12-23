// Connection settings for the Tyk stack that screenshots are taken from.
// Defaults match stack/docker-compose.yml. For a local kyt environment, set:
//   TYK_DASHBOARD_URL=https://localhost:3000 TYK_DASHBOARD_ADMIN_SECRET=12345
//   TYK_ORG_ID=<your kyt org ID>
export const env = {
  dashboardUrl: process.env.TYK_DASHBOARD_URL ?? 'http://localhost:3100',
  adminSecret: process.env.TYK_DASHBOARD_ADMIN_SECRET ?? 'docs-screenshots-admin',
  // Empty: the seed step creates an organisation and sets this.
  orgId: process.env.TYK_ORG_ID ?? '',
  // Product version shown in the screenshots. Recorded in the manifest.
  productVersion: process.env.TYK_PRODUCT_VERSION ?? 'local',
};

// The user that the screenshot scripts log in as. Its name appears in the
// Dashboard header, so it is the same on every run.
export const docsUser = {
  first_name: 'Priya',
  last_name: 'Shah',
  email_address: 'priya.shah@example.com',
  password: 'Docs-shots-2026!',
};

// Fixed values that replace IDs which change on every fresh stack.
export const placeholders = {
  userId: '64f1c0a2e4b0d1a2b3c4d5e6',
  orgId: '64f1c0a2e4b0d1a2b3c4d000',
};
