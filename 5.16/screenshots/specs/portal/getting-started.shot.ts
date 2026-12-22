// Screenshots for portal/overview/getting-started.mdx
import { test } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/getting-started';

test('admin portal add organisation form (filled, not saved)', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/organisations/new`);
  await page.waitForLoadState('networkidle');
  const nameInput = page.locator('input[name="QorResource.Name"], input[name$="Name"], form input[type="text"]').first();
  await nameInput.waitFor({ state: 'visible' });
  await nameInput.fill('Acme Bank');
  await page.evaluate(() => {
    const scroller = document.querySelector('.sidebar-body') as HTMLElement | null;
    const link = document.querySelector('a[href="/admin/organisations"]') as HTMLElement | null;
    if (scroller && link) {
      scroller.scrollTop += link.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientHeight / 2;
    }
  });
  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/create-b2b-customer-org`, { highlight: nameInput });
});
