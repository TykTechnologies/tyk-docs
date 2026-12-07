// Screenshots for portal/customization/themes.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  loginPortalConsumer,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/themes';

async function normalizeBody(page: Page) {
  const body = page.locator('body');
  await fixPortalDates(body);
  await fixPortalIds(body);
}

async function scrollSidebarToCustomise(page: Page) {
  await page.evaluate(() => {
    const sidebar = document.querySelector('.sidebar-body') as HTMLElement | null;
    if (sidebar) sidebar.scrollTop = sidebar.scrollHeight;
  });
  await page.waitForTimeout(150);
}

async function openThemesPage(page: Page) {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/themes`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr', { hasText: 'default' }).first().waitFor({ state: 'visible' });
  await scrollSidebarToCustomise(page);
  await normalizeBody(page);
}

test('admin edit home page content blocks', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/pages`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr', { hasText: 'Build the future' }).first().waitFor({ state: 'visible' });
  await scrollSidebarToCustomise(page);

  await page.locator('tbody tr', { hasText: 'Build the future' }).first().locator('td').first().click();
  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  await slideout.getByText('HeaderDescription').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  // Expand the HeaderDescription content block so Name, #CodeReference, and Content are visible.
  await slideout.getByText('HeaderDescription').first().click();
  await slideout.locator('input[value*="HeaderDescription.Content"]').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  // Scroll the slideout body so "Content Blocks" and the entire expanded HeaderDescription block
  // (Name, #CodeReference, Display Markdown version, and Content editor) fit cleanly without clipping.
  await slideout.evaluate((el) => {
    const body = el.querySelector('.qor-slideout__body') as HTMLElement | null;
    const heading = Array.from(el.querySelectorAll('h4, h5, label, .qor-form-section-title, .tyk-form-group__label'))
      .find((n) => (n.textContent ?? '').trim() === 'Content Blocks') as HTMLElement | undefined;
    if (body && heading) {
      const actionsBar = el.querySelector('.qor-form__actions') as HTMLElement | null;
      const barH = actionsBar ? actionsBar.getBoundingClientRect().height : 70;
      const bodyRect = body.getBoundingClientRect();
      const headingRect = heading.getBoundingClientRect();
      body.scrollTop += headingRect.top - bodyRect.top - barH - 16;
    }
  });
  await page.waitForTimeout(200);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/page-content-blocks`);
});

test('live portal home page content blocks', async ({ page }) => {
  await loginPortalConsumer(page);
  await page.goto(`${portalEnv.portalUrl}/`);
  await page.waitForLoadState('networkidle');
  await page.locator('h1', { hasText: 'Build the future' }).waitFor({ state: 'visible' });
  await normalizeBody(page);

  await portalShot(page, `${DIR}/portal-home-content-blocks`);
});

test('admin themes list with actions menu', async ({ page }) => {
  await openThemesPage(page);

  // Open the row actions dropdown for the default theme.
  const defaultRow = page.locator('tbody tr', { hasText: 'default' }).first();
  await defaultRow.locator('button.qor-button--actions').click();
  const downloadItem = defaultRow.locator('.mdl-menu__item', { hasText: 'Download' }).first();
  await downloadItem.waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  await portalShot(page, `${DIR}/themes-list`, {
    highlight: downloadItem,
    inset: true,
  });
});

test('admin add new theme slideout', async ({ page }) => {
  await openThemesPage(page);

  await page.locator('a[data-url="/admin/themes/new"], a[href="/admin/themes/new"]').first().click();
  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  const fileInput = slideout.locator('input[type="file"]');
  await fileInput.waitFor({ state: 'attached' });
  await page.waitForTimeout(300);

  // Attach a sample archive filename in-memory without submitting (zero DB mutation).
  await fileInput.setInputFiles({
    name: 'TestTheme.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('PK\x05\x06' + '\x00'.repeat(18)),
  });
  await page.waitForTimeout(300);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/themes-add-new`, {
    highlight: slideout.locator('button.qor-button--save').first(),
  });
});

test('live portal theme preview with quit preview button', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/portal/catalogue-products?preview-theme=default`);
  await page.waitForLoadState('networkidle');
  const quitBtn = page.locator('#deactivate-preview-btn');
  await quitBtn.waitFor({ state: 'visible' });
  await normalizeBody(page);

  await portalShot(page, `${DIR}/theme-preview`, {
    highlight: quitBtn,
  });
});

test('admin edit theme slideout', async ({ page }) => {
  await openThemesPage(page);

  await page.locator('tbody tr', { hasText: 'default' }).first().locator('td').first().click();
  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  const chooseFileBtn = slideout.locator('label.qor-button__icon-add').first();
  await chooseFileBtn.waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/themes-edit`, {
    highlight: chooseFileBtn,
  });
});
