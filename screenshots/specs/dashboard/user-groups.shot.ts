// Screenshots for platform-management/user-groups.mdx
import { test, Page } from '@playwright/test';
import { env, placeholders } from '../../lib/env';
import { login, shot, replaceText } from '../../lib/shot';
import { GLOBEX_PREFIX, globexUserGroups } from '../../lib/seed';

const DIR = 'dashboard/user-groups';

// Shows only the groups that lib/seed.ts creates, sorted by name.
async function openUserGroups(page: Page) {
  await page.goto(env.dashboardUrl + '/user-groups');
  await page.locator('.tyk-table tbody tr', { hasText: globexUserGroups[0].name }).waitFor();
  await page.locator('.tyk-table tbody tr').evaluateAll((trs, prefix) => {
    const name = (tr: Element) => (tr as HTMLElement).innerText.trim();
    for (const tr of trs) if (!name(tr).startsWith(prefix)) (tr as HTMLElement).style.display = 'none';
    const tbody = trs[0].parentElement!;
    [...trs].sort((a, b) => name(a).localeCompare(name(b))).forEach((tr) => tbody.appendChild(tr));
  }, GLOBEX_PREFIX);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('step 1: User groups link in the sidebar', async ({ page }) => {
  await openUserGroups(page);
  await shot(page, `${DIR}/user-groups-nav`, {
    highlight: page.locator('a.sidebar-nav-link[href="/user-groups"]'),
    inset: true,
  });
});

test('step 3: user group name and description', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/user-groups/add');
  await page.getByRole('textbox').nth(0).fill('Globex Support');
  await page.getByRole('textbox').nth(1).fill('Read keys and analytics to help API consumers');
  await shot(page, `${DIR}/user-group-details`);
});

test('step 4: user group permissions', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/user-groups/add');
  const table = page.locator('table', { has: page.getByText('Analytics', { exact: true }) });
  await table.waitFor();
  const row = (name: string) => table.locator('tr', { has: page.getByText(name, { exact: true }) });
  // Radios in each row are in the order Deny, Read, Write.
  await row('Analytics').locator('input[type=radio]').nth(1).click();
  await row('Keys / Tokens').locator('input[type=radio]').nth(1).click();
  await table.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -120));
  await shot(page, `${DIR}/user-group-permissions`, { highlight: table, inset: true });
});

test('step 6: select a user group for a user', async ({ page }) => {
  await page.goto(env.dashboardUrl + '/users');
  const row = page.locator('.tyk-table tbody tr', { hasText: 'maria.lopez@example.com' });
  await row.getByText('Actions').click();
  await page.getByText('Edit', { exact: true }).first().click();
  await page.getByText('Tyk Dashboard API Access Credentials').waitFor();
  const body = page.locator('body');
  await replaceText(body, env.orgId, placeholders.orgId);
  await replaceText(body, /\b(?!64f1c0a2)[0-9a-f]{24}\b/, placeholders.userId);
  const group = page.getByText('User Group', { exact: true }).locator('xpath=..');
  await group.getByText('none', { exact: true }).click();
  await page.getByText(globexUserGroups[0].name, { exact: true }).last().click();
  await group.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  // The user is not saved, so the stack stays the same between runs.
  await shot(page, `${DIR}/user-select-group`, { highlight: group });
});
