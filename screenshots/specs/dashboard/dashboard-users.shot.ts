// Screenshots for platform-management/dashboard-users.mdx
import { test, Page } from '@playwright/test';
import { env, docsUser, placeholders } from '../../lib/env';
import { login, shot, replaceText } from '../../lib/shot';

const DIR = 'dashboard/users';

// A fixed, readable fake ID for each user, so the table is the same on every run.
function fakeId(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ('64f1c0a2' + h.toString(16).padStart(8, '0') + '00000000').slice(0, 24);
}

async function openUsers(page: Page) {
  await page.goto(env.dashboardUrl + '/users');
  await page.locator('.tyk-table tbody tr').first().waitFor();
  const rows = page.locator('.tyk-table tbody tr');
  // Keep only the seeded example users. The stack's bootstrap admin differs
  // between environments.
  // Keep only the seeded example users, sorted by email. The bootstrap admin
  // and the row order differ between environments.
  await rows.evaluateAll((trs) => {
    const email = (tr: Element) => (tr as HTMLElement).innerText.match(/[a-z.]+@example\.com/)?.[0] ?? '';
    for (const tr of trs) if (!email(tr)) (tr as HTMLElement).style.display = 'none';
    const tbody = trs[0].parentElement!;
    [...trs].sort((a, b) => email(a).localeCompare(email(b))).forEach((tr) => tbody.appendChild(tr));
  });
  await redactUserIds(page);
}

async function redactUserIds(page: Page) {
  for (const tr of await page.locator('.tyk-table tbody tr').all()) {
    // innerText separates cells, so the match holds only the email.
    const email = (await tr.innerText()).match(/[a-z.]+@example\.com/)?.[0];
    if (email) await replaceText(tr, /\b[0-9a-f]{24}\b/, fakeId(email));
  }
}

async function openOwnProfile(page: Page) {
  await openUsers(page);
  const row = page.locator('.tyk-table tbody tr', { hasText: docsUser.email_address });
  await row.getByText('Actions').click();
  await page.getByText('Edit', { exact: true }).first().click();
  await page.getByText('Tyk Dashboard API Access Credentials').waitFor();
  const body = page.locator('body');
  // Replace the org ID first: the user ID pattern matches it too.
  await replaceText(body, env.orgId, placeholders.orgId);
  await replaceText(body, /\b(?!64f1c0a2)[0-9a-f]{24}\b/, placeholders.userId);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('step 1: Users link in the sidebar', async ({ page }) => {
  await openUsers(page);
  await shot(page, `${DIR}/users-nav`, { highlight: page.locator('a.sidebar-nav-link[href="/users"]'), inset: true });
});

test('step 2: Add User button', async ({ page }) => {
  await openUsers(page);
  await shot(page, `${DIR}/users-add-button`, { highlight: page.getByRole('button', { name: 'Add User' }) });
});

test('step 3: user basic details', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/users/add');
  await page.fill('input[name="first_name"]', 'Jordan');
  await page.fill('input[name="last_name"]', 'Lee');
  await page.fill('input[name="email_address"]', 'jordan.lee@example.com');
  await page.fill('input[name="password"]', 'Example-pass-2026!');
  await shot(page, `${DIR}/user-basic-details`);
});

test('step 4: user permissions', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/users/add');
  const table = page.locator('table', { has: page.locator('input[name="user_permissions.apis"]') });
  await table.waitFor();
  // Radios in each row are in the order Deny, Read, Write.
  await page.locator('input[name="user_permissions.apis"]').nth(2).click();
  await page.locator('input[name="user_permissions.analytics"]').nth(1).click();
  const admin = page.getByText('Account is admin');
  await admin.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot(page, `${DIR}/user-permissions`, { highlight: admin.locator('xpath=..') });
});

test('step 5: Save button', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/users/add');
  await page.fill('input[name="first_name"]', 'Jordan');
  await page.fill('input[name="last_name"]', 'Lee');
  await page.fill('input[name="email_address"]', 'jordan.lee@example.com');
  // The user is not saved, so the stack stays the same between runs.
  await shot(page, `${DIR}/user-save`, { highlight: page.getByRole('button', { name: 'Save' }) });
});

test('API access credentials', async ({ page }) => {
  await openOwnProfile(page);
  await shot(page, `${DIR}/user-credentials`, {
    highlight: page.getByText('Tyk Dashboard API Access Credentials').locator('xpath=..'),
  });
});

test('login page: forgot password', async ({ browser }) => {
  // A new context, so that the user is not logged in.
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(env.dashboardUrl + '/');
  await page.locator('input[name="username"]').waitFor();
  await shot(page, `${DIR}/dashboard-login`, { highlight: page.getByText('Forgot password?') });
  await ctx.close();
});

test('Reset Password button', async ({ page }) => {
  await openOwnProfile(page);
  await shot(page, `${DIR}/user-reset-password`, { highlight: page.getByRole('button', { name: 'Reset Password' }) });
});

test('search users', async ({ page }) => {
  await openUsers(page);
  const search = page.locator('input[placeholder="Search by user email"]');
  await search.fill('maria.lopez@example.com');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.locator('.tyk-table tbody tr', { hasText: 'maria.lopez@example.com' }).waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.tyk-table tbody tr').length === 1);
  await redactUserIds(page);
  await shot(page, `${DIR}/user-search`, { highlight: search });
});

