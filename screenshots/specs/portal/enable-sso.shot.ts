// Screenshots for tyk-stack/tyk-developer-portal/enterprise-developer-portal/managing-access/enable-sso.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/sso';
const PROFILE_NAME = 'Keycloak Developers';

async function cleanupSsoProfile(page: Page) {
  await page.goto(`${portalEnv.portalUrl}/admin/sso_profiles`);
  await page.waitForLoadState('networkidle');
  const pks: string[] = await page.locator('tbody tr').evaluateAll((trs: any[], name: string) =>
    trs
      .filter((tr) => (tr.textContent || '').includes(name))
      .map((tr) => tr.getAttribute('data-primary-key'))
      .filter(Boolean),
    PROFILE_NAME,
  );
  for (const pk of pks) {
    await page.request.delete(`${portalEnv.portalUrl}/admin/sso_profiles/${pk}`);
  }
}

async function scrollSidebar(page: Page) {
  await page.evaluate(() => {
    const s = document.querySelector('.sidebar-body') as HTMLElement | null;
    if (s) s.scrollTop = s.scrollHeight;
  });
}

async function next(page: Page) {
  await page.locator('button:visible', { hasText: /Continue/i }).first().click();
  await page.waitForTimeout(500);
}

async function normalize(page: Page) {
  const body = page.locator('body');
  await fixPortalDates(body);
  await fixPortalIds(body);
}

test('SSO profile wizard, raw editor and login URL', async ({ page }) => {
  await loginPortalAdmin(page);
  await cleanupSsoProfile(page);

  try {
    await page.goto(`${portalEnv.portalUrl}/admin/sso_profiles/new`);
    await page.waitForLoadState('networkidle');
    await scrollSidebar(page);

    // Step 1: profile action
    await page.fill('input[name="QorResource.Name"]', PROFILE_NAME);
    await page.locator('select[name="QorResource.Type"]').evaluate((el: HTMLSelectElement) => {
      el.value = 'GenerateOrLoginDeveloperProfile';
      if ((window as any).jQuery) (window as any).jQuery(el).val(el.value).trigger('change');
      else el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.fill('input[name="QorResource.FailureRedirect"]', 'https://portal.example.com/?fail=true');
    await portalShot(page, `${DIR}/wizard-profile-action`);
    await next(page);

    // Step 2: provider type
    await page.locator('input[name="QorResource.ProviderType"]').first().click({ force: true });
    await page.waitForTimeout(200);
    await portalShot(page, `${DIR}/wizard-provider-type`);
    await next(page);

    // Step 3: profile configuration
    await page.fill('input[name="QorResource.ClientID"]', 'portal-dev');
    await page.fill('input[name="QorResource.Secret"]', 'example-client-secret-value');
    await page.fill('input[name="QorResource.DiscoverURL"]', 'https://idp.example.com/.well-known/openid-configuration');
    await portalShot(page, `${DIR}/wizard-profile-config`);
    await next(page);

    // Step 4: group mapping
    await page.fill('input[name="QorResource.CustomUserGroupField"]', 'groups');
    await page.getByText('Select a team').first().click();
    await page.getByRole('option', { name: 'Acme Corp All users' }).or(page.locator('li:visible', { hasText: 'Acme Corp All users' })).first().click();
    await page.waitForTimeout(300);
    await portalShot(page, `${DIR}/wizard-group-mapping`);

    // Save so that the edit view (raw editor, login URL) can be captured.
    await Promise.all([
      page.waitForLoadState('networkidle'),
      page.locator('button:visible', { hasText: /Continue/i }).first().click(),
    ]);
    await page.waitForTimeout(600);

    await page.goto(`${portalEnv.portalUrl}/admin/sso_profiles`);
    await page.waitForLoadState('networkidle');
    await page.locator('tbody tr', { hasText: PROFILE_NAME }).first().locator('td').first().click();
    await page.waitForLoadState('networkidle');
    await scrollSidebar(page);
    await normalize(page);

    const resetScroll = () => page.evaluate(() => {
      window.scrollTo(0, 0);
      document.querySelectorAll('main, .qor-page, .qor-page__body, .main-content, body, html').forEach((e) => ((e as HTMLElement).scrollTop = 0));
    });
    await resetScroll();
    const prov = page.locator('.qor-form-section', { hasText: /Provider configuration/i }).first();
    await portalShot(page, `${DIR}/profile-login-url`, { highlight: prov.count() ? prov : undefined });

    await page.locator('button.editor-toggle-button', { hasText: /Raw editor/i }).click();
    await page.waitForTimeout(500);
    // Replace the random profile CID inside the code editor so the image is deterministic.
    await page.waitForSelector('.ace_editor');
    await page.evaluate(() => {
      const editor = (window as any).ace.edit(document.querySelector('.ace_editor'));
      const text: string = editor.getValue();
      if (!/"CID":/.test(text)) throw new Error('CID not found in raw editor');
      editor.session.setValue(text.replace(/("CID":\s*")[^"]+(")/, '$1' + '3N0FB4qxZSxckxpE3C0NLmut3Eo' + '$2'));
    });
    await page.waitForTimeout(300);
    await resetScroll();
    await normalize(page);
    await portalShot(page, `${DIR}/raw-editor`);
  } finally {
    await cleanupSsoProfile(page);
  }
});
