// Screenshots for the MCP Gateway pages in ai-management/mcp-gateway/
import { test, expect, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot, stabilise, replaceText } from '../../lib/shot';
import { scrollToTop, typeInto } from '../../lib/designer';
import { mcp, ensureMcpProxies, deleteMcpProxies } from '../../lib/seed';

const DIR = 'dashboard/mcp';

test.beforeAll(ensureMcpProxies);
test.afterAll(deleteMcpProxies);

test.beforeEach(async ({ page }) => {
  await login(page);
  await page.goto(`${env.dashboardUrl}/mcps`);
  await page.getByText(mcp.mock.name, { exact: true }).waitFor();
});

// Waits for the final layout, so that every run gives the same pixels.
async function settle(page: Page) {
  await stabilise(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
}

async function openChoice(page: Page) {
  await page.getByText('Add MCP Proxy', { exact: true }).click();
  await page.getByText('Choose how you want to create your MCP proxy').waitFor();
  await settle(page);
}

// The card of one choice: the smallest box that holds the label and an icon.
const card = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator('xpath=ancestor-or-self::*[.//*[name()="svg"] or .//img][1]');

test('MCP proxy list', async ({ page }) => {
  await settle(page);
  await shot(page, `${DIR}/proxy-list`, { highlight: page.getByRole('button', { name: 'Add MCP Proxy' }) });
});

test('Create MCP Proxy: all choices', async ({ page }) => {
  await openChoice(page);
  await shot(page, `${DIR}/create-proxy-choice`);
});

test('Create MCP Proxy: Remote MCP server', async ({ page }) => {
  await openChoice(page);
  await shot(page, `${DIR}/create-proxy-remote-server`, { highlight: card(page, 'Remote MCP server') });
});

test('Create MCP Proxy: MCP Aggregator', async ({ page }) => {
  await openChoice(page);
  await shot(page, `${DIR}/create-proxy-aggregator`, { highlight: card(page, 'MCP Aggregator') });
});

// Fills the wizard up to step 2. Nothing is saved.
test('Aggregator wizard: Select MCP proxies', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openChoice(page);
  await page.getByText('MCP Aggregator', { exact: true }).click();
  await typeInto(page.getByPlaceholder('My MCP server'), 'company-tools');
  // The wizard can reject the first click on Next, although the name is filled in.
  await expect(async () => {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByPlaceholder('Search by MCP Proxy name')).toBeVisible({ timeout: 1500 });
  }).toPass();
  for (const { name } of [mcp.orders, mcp.github]) await page.getByLabel(`Select ${name}`).check();
  await expect(page.getByText('Selected MCP proxies (2)')).toBeVisible();
  await settle(page);
  // Highlight the list and each alias. shot() takes one element, so mark the aliases here.
  for (const { name } of [mcp.orders, mcp.github]) {
    await page.locator(`input[value="${name}"]`).evaluate((el) => el.classList.add('docs-shot-highlight'));
  }
  await shot(page, `${DIR}/aggregator-select-proxies`, { highlight: page.locator('.select-mcp-proxies__table') });
});

test('Aggregator: tool on the allow list', async ({ page }) => {
  await page.getByText(mcp.aggregator.name, { exact: true }).click();
  await page.getByText('Primitives', { exact: true }).click();
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save MCP Proxy' }).waitFor();
  await settle(page);
  const allowList = page.locator('.presentational-middleware').filter({ hasText: 'Allow list' });
  await shot(page, `${DIR}/aggregator-tool-allow-list`, { highlight: allowList });
});

// Opens a tool on the Tool mapping tab in edit mode. Nothing is saved.
async function openTool(page: Page, tool: string) {
  await page.getByText(mcp.mock.name, { exact: true }).click();
  await page.getByText('Tool mapping', { exact: true }).click();
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save MCP Proxy' }).waitFor();
  await page.getByText(tool, { exact: true }).click();
  await page.getByText('What agents see', { exact: true }).waitFor();
  await replaceText(page.locator('body'), /last seen .* ago/, 'last seen less than a minute ago');
}

test('Tool mapping: name and description', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openTool(page, 'create_user');
  await typeInto(page.locator('input[name="remoteToolName"]'), 'register_user');
  await typeInto(page.locator('textarea[name="remoteToolDescription"]'), "Register a new user account. Requires the user's name and email address.");
  await expect(page.locator('.remote-tool-detail__title')).toHaveText('register_user');
  await settle(page);
  // Highlight both fields. shot() takes one element, so mark the first field here.
  const field = (name: string) => page.locator('.remote-tool-detail__field').filter({ has: page.locator(`[name="${name}"]`) });
  await field('remoteToolName').evaluate((el) => el.classList.add('docs-shot-highlight'));
  await shot(page, `${DIR}/tool-override-name`, { highlight: field('remoteToolDescription') });
});

test('Tool mapping: annotations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openTool(page, 'delete_user');
  const hint = page.locator('.remote-tool-hint').filter({ hasText: 'destructiveHint' });
  await hint.getByRole('button', { name: 'Yes' }).click();
  await expect(hint.getByText('Changed by you')).toBeVisible();
  await settle(page);
  await scrollToTop(page.getByText('Tool annotations', { exact: true }).last(), 300);
  await page.waitForTimeout(500);
  await shot(page, `${DIR}/tool-override-annotations`, { highlight: hint, inset: true });
});
