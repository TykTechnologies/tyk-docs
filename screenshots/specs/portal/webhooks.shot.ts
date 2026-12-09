// Screenshots for portal/customization/webhooks.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/webhooks';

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

async function openNewWebhookForm(page: Page) {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/webhooks/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.NameEdit"]').waitFor({ state: 'visible' });
  await scrollSidebarTo(page, '/admin/webhooks');
}

async function fillWebhookChannel(page: Page) {
  // Fill example values in browser UI only (do NOT click Save Changes).
  await page.fill('input[name="QorResource.NameEdit"]', 'New developer registration events');
  await page.fill('input[name="QorResource.URLEdit"]', 'https://webhooks.example.com/portal-events');
  await page.fill('input[name="QorResource.Timeout"]', '30');

  // Click "Add Headers (optional)" to insert a visible header fieldset (the first fieldset is a hidden QOR template).
  await page.locator('button.qor-fieldset__add').click();
  const visibleHeaderName = page.locator('input[name$="].Name"]:visible').last();
  await visibleHeaderName.waitFor({ state: 'visible' });
  await visibleHeaderName.fill('x-api-key');
  await page.locator('input[name$="].Value"]:visible').last().fill('example-api-key');
}

test('configure webhook channel section', async ({ page }) => {
  await openNewWebhookForm(page);

  // Stub the Test connection ping endpoint so no external network request is made and results are deterministic.
  await page.route('**/admin/webhooks/ping', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok' }),
    });
  });

  await fillWebhookChannel(page);

  await page.locator('button', { hasText: /Test connection/i }).first().click();
  await page.locator('.qor-alert--success.qor-alert__active').waitFor({ state: 'visible' });

  const channelCard = page
    .locator('.qor-form-section.qor-form-section__border', {
      has: page.locator('.qor-form-section-title', { hasText: /1\.\s*WEBHOOK CHANNEL/i }),
    })
    .first();

  // Center the 1. WEBHOOK CHANNEL card vertically below the top bar so all 4 highlight borders fit without clipping.
  await channelCard.evaluate((card) => {
    const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
    const header = document.querySelector('header, .qor-layout__header, .tyk-header') as HTMLElement | null;
    const navBottom = header ? header.getBoundingClientRect().bottom : 60;
    const rect = card.getBoundingClientRect();
    const availH = window.innerHeight - navBottom;
    const desiredTop = navBottom + Math.max(10, Math.floor((availH - rect.height) / 2));
    const delta = rect.top - desiredTop;
    if (main && main.scrollHeight > main.clientHeight + 20) {
      main.scrollTop += delta;
    } else {
      window.scrollBy(0, delta);
    }
  });
  await page.waitForTimeout(200);
  await scrollSidebarTo(page, '/admin/webhooks');

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/configure-webhook-channel`, {
    highlight: channelCard,
  });
});

test('select webhook events section', async ({ page }) => {
  await openNewWebhookForm(page);
  await fillWebhookChannel(page);

  // Select "New user registration" event in browser UI only (do NOT click Save Changes).
  await page.locator('input[type="checkbox"][name="QorResource.OnUserRegistration"]').check();

  const eventsCard = page
    .locator('.qor-form-section.qor-form-section__border', {
      has: page.locator('.qor-form-section-title', { hasText: /2\.\s*WEBHOOK EVENTS/i }),
    })
    .first();

  // Scroll cleanly so "Headers (optional)" above and the entire "2. WEBHOOK EVENTS" card are framed with no clipped borders.
  await eventsCard.evaluate((card) => {
    const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
    const rect = card.getBoundingClientRect();
    const desiredBottom = window.innerHeight - 16;
    const delta = rect.bottom - desiredBottom;
    if (main && main.scrollHeight > main.clientHeight + 20) {
      main.scrollTop += delta;
    } else {
      window.scrollBy(0, delta);
    }
  });
  await page.waitForTimeout(200);
  await scrollSidebarTo(page, '/admin/webhooks');

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  await portalShot(page, `${DIR}/select-webhook-events`, {
    highlight: eventsCard,
  });
});
