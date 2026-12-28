// Screenshots for api-management/troubleshooting-debugging.mdx
import { test } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { openClassicApi, hideMonacoScrollbars } from '../../lib/middleware-designer';
import { hideEditorScrollbars } from '../../lib/designer';

const stubProfile = {
  ID: 'acme-sso-profile',
  OrgID: '64f1c0a2e4b0d1a2b3c4d000',
  ActionType: 'GenerateOrLoginUserProfile',
  MatchedPolicyID: '',
  Type: 'redirect',
  ProviderName: 'SocialProvider',
  CustomEmailField: '',
  CustomUserIDField: '',
  ProviderConfig: {
    CallbackBaseURL: 'http://tib.example.com:3010',
    FailureRedirect: 'https://dashboard.example.com/?fail=true',
    UseProviders: [
      {
        Key: 'OAUTH-KEY',
        Name: 'github',
        Secret: 'OAUTH-SECRET',
      },
    ],
  },
  IdentityHandlerConfig: {
    DashboardCredential: '',
  },
  ProviderConstraints: {
    Domain: '',
    Group: '',
  },
  ReturnURL: 'https://dashboard.example.com/',
  DefaultUserGroupID: '',
  CustomUserGroupField: '',
  UserGroupMapping: {},
  UserGroupSeparator: '',
  SSOOnlyForRegisteredUsers: false,
};

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('Identity Management profile Raw Editor showing empty DashboardCredential', async ({ page }) => {
  await page.route('**/api/tib/profiles/acme-sso-profile', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ Status: 'ok', ID: stubProfile.ID, Data: stubProfile }),
    });
  });

  await page.goto(`${env.dashboardUrl}/tib/profiles/acme-sso-profile`);
  await page.getByText('Raw Editor', { exact: false }).first().waitFor({ timeout: 10000 });
  await page.getByText('Raw Editor', { exact: false }).first().click();

  const credLine = page.locator('.monaco-editor .view-line').filter({ hasText: 'DashboardCredential' }).first();
  await credLine.waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);

  await hideMonacoScrollbars(page);
  await hideEditorScrollbars(page);
  await page.addStyleTag({
    content: '.monaco-editor .minimap, .monaco-editor .current-line { visibility: hidden !important; }',
  });
  await page.waitForTimeout(200);

  await shot(page, 'dashboard/users/troubleshooting-identity-profile-raw', {
    highlight: page.locator('.monaco-editor .view-line').filter({ hasText: 'DashboardCredential' }).first().locator(':scope > span').first(),
  });
});

test('rename or move request headers in Global Version Settings', async ({ page }) => {
  await openClassicApi(page, 'acme-petstore', 'Endpoint Designer');
  await page.getByText('GLOBAL VERSION SETTINGS').click();
  await page.getByText('Request Headers', { exact: true }).first().click();

  const panel = page
    .locator('.tyk-panel')
    .filter({ has: page.getByText('GLOBAL VERSION SETTINGS') })
    .filter({ has: page.getByText('Delete this header') })
    .last();

  const fields = panel.locator('input.form-control:visible');
  await fields.nth(0).fill('X-Custom-Header');
  await panel.getByRole('button', { name: 'Add' }).filter({ visible: true }).nth(0).click();
  await fields.nth(1).fill('X-New-Custom-Header');
  await fields.nth(2).fill('$tyk_context.headers_X_Custom_Header');
  await panel.getByRole('button', { name: 'Add' }).filter({ visible: true }).nth(1).click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.evaluate(() => window.scrollTo(0, 0));

  await shot(page, 'dashboard/middleware/troubleshooting-rename-headers');
});
