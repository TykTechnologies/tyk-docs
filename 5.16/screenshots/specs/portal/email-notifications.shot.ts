// Screenshots for portal/customization/email-notifications.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/email';

async function scrollSidebarTo(page: Page, href: string) {
  await page.evaluate((targetHref) => {
    const scroller = document.querySelector('.sidebar-body') as HTMLElement | null;
    const link = document.querySelector(`a[href="${targetHref}"]`) as HTMLElement | null;
    if (scroller && link) {
      const linkTop = link.getBoundingClientRect().top;
      const scrollerTop = scroller.getBoundingClientRect().top;
      scroller.scrollTop += linkTop - scrollerTop - scroller.clientHeight / 2;
    }
  }, href);
}

test.beforeEach(async ({ page }) => {
  await loginPortalAdmin(page);
});

test('email notification and subject settings under Settings > General', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/general`);
  await page.waitForLoadState('networkidle');
  await scrollSidebarTo(page, '/admin/general');

  // Scroll the main pane so Portal notification starts cleanly at the top with Email subjects below.
  await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('.qor-form-section-title, label, h2, h3'));
    const target = headings.find((el) => (el.textContent ?? '').trim() === 'Portal notification');
    if (target) {
      const card = target.closest('.qor-form-section, .qor-fieldset, fieldset, section, div') ?? target;
      const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
      if (main && main.scrollHeight > main.clientHeight + 20) {
        const cardTop = card.getBoundingClientRect().top;
        const mainTop = main.getBoundingClientRect().top;
        main.scrollTop += cardTop - mainTop - 20;
      } else {
        card.scrollIntoView({ block: 'start' });
        window.scrollBy(0, -76);
      }
    }
  });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/email-settings`, {
    highlight: page.locator('a[href="/admin/general"]').first(),
    inset: true,
  });
});

test('download a theme from Customise > Themes', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/themes`);
  await page.waitForLoadState('networkidle');
  await page.locator('table tbody tr').first().waitFor();
  await scrollSidebarTo(page, '/admin/themes');

  const row = page.locator('table tbody tr', { hasText: 'default' }).first();
  await row.locator('button.qor-button--actions').click();
  const downloadItem = row.locator('li[qor-icon-name="download"]');
  await downloadItem.waitFor({ state: 'visible' });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/download-theme`, {
    highlight: downloadItem,
    inset: true,
  });
});

test('upload a modified theme archive in Edit Themes', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/themes`);
  await page.waitForLoadState('networkidle');
  await page.locator('table tbody tr').first().waitFor();
  await scrollSidebarTo(page, '/admin/themes');

  await page.locator('table tbody tr td').first().click();
  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  await slideout.locator('label', { hasText: 'Choose file...' }).waitFor({ state: 'visible' });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);

  // Attach a dummy zip locally without clicking Save Changes (zero Portal mutations).
  const fileInput = slideout.locator('input[name="QorResource.ThemeFile"]');
  await fileInput.waitFor({ state: 'attached' });
  await fileInput.setInputFiles({
    name: 'Archive.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('PK\x05\x06' + '\x00'.repeat(18)),
  });
  await slideout.getByText('Archive.zip').waitFor({ state: 'visible' });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/upload-theme`, {
    highlight: slideout.locator('.qor-field', { hasText: 'Theme File' }).first(),
  });
});
