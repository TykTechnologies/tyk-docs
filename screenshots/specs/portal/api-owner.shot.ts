// Screenshots for portal/api-owner.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/api-owner';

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

test('auto-approve API consumers setting under Settings > General', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/general`);
  await page.waitForLoadState('networkidle');
  await scrollSidebarTo(page, '/admin/general');

  const checkboxLabel = page
    .locator('label', { hasText: 'Auto-approve API consumers registering to the portal' })
    .first();
  await checkboxLabel.waitFor({ state: 'visible' });

  // Scroll the main pane so the API Consumer access card starts cleanly at the top
  await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('.qor-form-section-title, label, h2, h3'));
    const target = headings.find((el) => (el.textContent ?? '').trim() === 'API Consumer access');
    const card = target?.closest('.qor-form-section, .qor-fieldset, fieldset, section') ?? target?.parentElement;
    if (card) {
      const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
      if (main && main.scrollHeight > main.clientHeight + 20) {
        const cardTop = card.getBoundingClientRect().top;
        const mainTop = main.getBoundingClientRect().top;
        main.scrollTop += cardTop - mainTop - 24;
      } else {
        card.scrollIntoView({ block: 'start' });
        window.scrollBy(0, -80);
      }
    }
  });

  // Frame the checkbox row with subtle padding so the highlight outline is crisp and unclipped
  const row = page
    .locator('.qor-form-section-rows', {
      has: page.locator('label', { hasText: 'Auto-approve API consumers registering to the portal' }),
    })
    .first();

  await row.evaluate((el) => {
    (el as HTMLElement).style.padding = '4px 8px';
    (el as HTMLElement).style.margin = '0 -8px';
  });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/auto-approve-users`, {
    highlight: row,
  });
});
