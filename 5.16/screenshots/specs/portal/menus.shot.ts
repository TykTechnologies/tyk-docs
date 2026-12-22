// Screenshots for portal/customization/menus.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  loginPortalConsumer,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/menus';

async function normalizeBody(page: Page) {
  const body = page.locator('body');
  await fixPortalDates(body);
  await fixPortalIds(body);
}

async function openMenusPage(page: Page) {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/menus`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr', { hasText: 'Primary' }).first().waitFor({ state: 'visible' });
  // Scroll the sidebar so Customise > Menus (and Menu Items) are clearly visible.
  await page.locator('a[href="/admin/menus"]').first().scrollIntoViewIfNeeded();
  await normalizeBody(page);
}

test('live portal top navigation menu', async ({ page }) => {
  await loginPortalConsumer(page);
  await page.goto(`${portalEnv.portalUrl}/`);
  await page.waitForLoadState('networkidle');
  await page.locator('.navbar-menu-items').waitFor({ state: 'visible' });
  await normalizeBody(page);

  // Shrink .navbar-menu-items flex-grow so the highlight wraps tightly around the menu items
  // without moving any navbar elements (parent .navbar-nav uses justify-content-between).
  await page.locator('.navbar-menu-items').evaluate((el) => {
    (el as HTMLElement).style.flex = '0 0 auto';
    (el as HTMLElement).style.padding = '0 8px';
  });

  await portalShot(page, `${DIR}/top-nav-menu`, {
    highlight: page.locator('.navbar-menu-items'),
  });
});

test('admin menus list', async ({ page }) => {
  await openMenusPage(page);
  await portalShot(page, `${DIR}/menus-list`, {
    highlight: page.locator('tbody tr', { hasText: 'Primary' }).first(),
  });
});

test('admin edit menu slideout overview', async ({ page }) => {
  await openMenusPage(page);
  await page.locator('tbody tr', { hasText: 'Primary' }).first().click();
  const slideout = page.locator('.qor-slideout');
  await slideout.waitFor({ state: 'visible' });
  await slideout.getByText('Add Menu Item').waitFor({ state: 'visible' });
  await page.waitForTimeout(400);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/edit-menu`);
});

test('admin edit menu item inline with children', async ({ page }) => {
  await openMenusPage(page);
  await page.locator('tbody tr', { hasText: 'Primary' }).first().click();
  const slideout = page.locator('.qor-slideout');
  await slideout.waitFor({ state: 'visible' });
  await page.waitForTimeout(400);

  // Expand the Catalogues menu item accordion.
  await slideout.getByText('Catalogues', { exact: true }).first().click();
  await slideout.locator('input[value="/portal/catalogue-products"]').waitFor({ state: 'visible' });

  // Select "Blog" as a child menu item in-memory (do NOT click Save Changes).
  const firstFieldset = slideout.locator('fieldset.qor-fieldset').first();
  await firstFieldset.locator('.select2-selection').first().click();
  await page.locator('.select2-results__option', { hasText: /^Blog$/ }).first().click();
  // Close dropdown by clicking the slideout title area so the selected chip is cleanly visible.
  await slideout.locator('.qor-slideout__title').click();
  await page.waitForTimeout(300);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/edit-menu-expanded`);
});

test('admin menu items view and edit menu item slideout', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/menu_items`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr', { hasText: 'Catalogues' }).first().waitFor({ state: 'visible' });
  await page.locator('a[href="/admin/menu_items"]').first().scrollIntoViewIfNeeded();

  await page.locator('tbody tr', { hasText: 'Catalogues' }).first().click();
  const slideout = page.locator('.qor-slideout');
  await slideout.waitFor({ state: 'visible' });
  await slideout.locator('input[value="/portal/catalogue-products"]').waitFor({ state: 'visible' });
  await page.waitForTimeout(400);

  // Open the Children selector dropdown without saving so available child options are visible.
  await slideout.locator('.select2-selection').first().click();
  await page.locator('.select2-results__option', { hasText: /^About Us$/ }).first().waitFor({ state: 'visible' });
  await page.waitForTimeout(200);
  await normalizeBody(page);

  await portalShot(page, `${DIR}/edit-menu-item`);
});
