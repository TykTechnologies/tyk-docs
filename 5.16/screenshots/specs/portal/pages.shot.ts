// Screenshots for portal/customization/pages.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/pages';

async function scrollSidebarToPages(page: Page) {
  await page.evaluate(() => {
    const link = document.querySelector('a[href="/admin/pages"]') as HTMLElement | null;
    if (link) link.scrollIntoView({ block: 'center' });
  });
}

async function openPagesList(page: Page) {
  await page.goto(`${portalEnv.portalUrl}/admin/pages`);
  await page.waitForLoadState('networkidle');
  await page.locator('table tbody tr').first().waitFor();
  await scrollSidebarToPages(page);
  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
}

test.beforeEach(async ({ page }) => {
  await loginPortalAdmin(page);
});

test('1: Pages list in Portal Admin', async ({ page }) => {
  await openPagesList(page);
  const addBtn = page.locator('a[href="/admin/pages/new"], a:has-text("Add new Page"), button:has-text("Add new Page")').first();
  await portalShot(page, `${DIR}/pages-list`, { highlight: addBtn });
});

test('2: Add a new page using an existing template', async ({ page }) => {
  await openPagesList(page);
  const addBtn = page.locator('a[href="/admin/pages/new"], a:has-text("Add new Page"), button:has-text("Add new Page")').first();
  await addBtn.click();
  const slideout = page.locator('.qor-slideout__body');
  await slideout.locator('form').waitFor();
  await page.waitForTimeout(500);

  // Select the "Home" template via select2
  const templateSelect = slideout.locator('select[name="QorResource.Template"]');
  await templateSelect.evaluate((el: HTMLSelectElement) => {
    el.value = 'home';
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val('home').trigger('change');
    }
  });

  await slideout.locator('input[name="QorResource.PageName"]').fill('My first page');
  await slideout.locator('input[name="QorResource.Path"]').fill('/my-first-page');

  // Add a Content Block and fill it without clicking Save Changes (zero DB mutation)
  await slideout.getByRole('button', { name: 'Add Content Block' }).click();
  await page.waitForTimeout(500);

  const visibleNameInput = slideout.locator('input[name^="QorResource.ContentBlocks["][name$="].Name"]:visible').first();
  await visibleNameInput.fill('Description');
  await page.waitForTimeout(300);

  const contentArea = slideout.locator('.redactor-editor:visible, [contenteditable="true"]:visible').first();
  if (await contentArea.count()) {
    await contentArea.click();
    await contentArea.fill('I have just managed to create my first content page using an existing template.');
  }

  await slideout.evaluate((el) => { el.scrollTop = 0; });
  await page.waitForTimeout(300);
  await portalShot(page, `${DIR}/add-page`);
});

test('3: Edit an existing page', async ({ page }) => {
  await openPagesList(page);
  await page.locator('table tbody tr', { hasText: 'About Tyk Portal' }).click();
  const slideout = page.locator('.qor-slideout__body');
  await slideout.locator('form').waitFor();
  await page.waitForTimeout(600);
  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/edit-page`);
});

test('4: Edit Content Block and Markdown toggle', async ({ page }) => {
  await openPagesList(page);
  await page.locator('table tbody tr', { hasText: 'About Tyk Portal' }).click();
  const slideout = page.locator('.qor-slideout__body');
  await slideout.locator('form').waitFor();
  await page.waitForTimeout(600);

  // Expand the first Content Block ("HeaderDescription")
  await slideout.getByText('HeaderDescription').first().click();
  await page.waitForTimeout(500);

  // Scroll so the "Content Blocks" heading and full expanded block sit cleanly below the sticky action bar
  await slideout.evaluate((el) => {
    const heading = Array.from(el.querySelectorAll('h4, h5, label, .qor-form-section-title, .tyk-form-group__label'))
      .find((n) => (n.textContent ?? '').trim() === 'Content Blocks') as HTMLElement | undefined;
    if (heading) {
      const containerTop = el.getBoundingClientRect().top;
      const headingTop = heading.getBoundingClientRect().top;
      el.scrollTop += headingTop - containerTop - 92;
    } else {
      el.scrollTop = 430;
    }
  });
  await page.waitForTimeout(300);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/edit-content-block`);
});
