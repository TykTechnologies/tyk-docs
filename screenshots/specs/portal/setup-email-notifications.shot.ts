// Screenshots for product-stack/tyk-enterprise-developer-portal/getting-started/setup-email-notifications.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/setup-email';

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

async function scrollSectionToTop(page: Page, sectionTitle: string, offset = 24) {
  await page.evaluate(
    ({ title, topOffset }) => {
      const headings = Array.from(document.querySelectorAll('.qor-form-section-title, h2, h3'));
      const target = headings.find((el) => (el.textContent ?? '').trim() === title);
      if (target) {
        const card = target.closest('.qor-form-section') ?? target;
        const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
        if (main && main.scrollHeight > main.clientHeight + 20) {
          const cardTop = card.getBoundingClientRect().top;
          const mainTop = main.getBoundingClientRect().top;
          main.scrollTop += cardTop - mainTop - topOffset;
        } else {
          card.scrollIntoView({ block: 'start' });
          window.scrollBy(0, -(56 + topOffset));
        }
      }
    },
    { title: sectionTitle, topOffset: offset },
  );
}

async function openGeneralSettings(page: Page) {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/general`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.EmailAdmin"]').waitFor({ state: 'visible' });
  await scrollSidebarTo(page, '/admin/general');
}

test('admin email notification settings under Settings > General', async ({ page }) => {
  await openGeneralSettings(page);

  // Populate example value in browser only (do NOT click Save).
  await page.fill('input[name="QorResource.EmailAdmin"]', 'admin@example.com');
  await scrollSectionToTop(page, 'Portal admin notification address', 24);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  const card = page
    .locator('.qor-form-section', {
      has: page.locator('.qor-form-section-title', { hasText: /^\s*Portal admin notification address\s*$/ }),
    })
    .first();

  await portalShot(page, `${DIR}/admin-email-settings`, {
    highlight: card,
  });
});

test('default from email and email subject settings under Settings > General', async ({ page }) => {
  await openGeneralSettings(page);

  // Populate example values in browser only (do NOT click Save).
  await page.fill('input[name="QorResource.EmailDefaultFrom"]', 'noreply@example.com');
  await page.fill('input[name="QorResource.EmailResetSubject"]', 'Reset your password');
  await page.fill('input[name="QorResource.EmailApproveSubject"]', 'Access request approved');
  await page.fill('input[name="QorResource.EmailRejectSubject"]', 'Access request rejected');
  await page.fill('input[name="QorResource.EmailSignupSubject"]', 'New developer registration request');
  await page.fill('input[name="QorResource.EmailInviteSubject"]', 'Invitation to join as Portal Admin');
  await page.fill('input[name="QorResource.EmailActivateSubject"]', 'Your account is activated');
  await page.fill('input[name="QorResource.EmailDeactivateSubject"]', 'Your account is deactivated');
  await page.fill('input[name="QorResource.EmailInviteConsumerSubject"]', 'Invitation to join the developer portal');

  await scrollSectionToTop(page, 'Email subjects', 36);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  // Highlight the required Default Email From input; subject fields sit directly below it in the same card.
  await portalShot(page, `${DIR}/email-subjects-settings`, {
    highlight: page.locator('input[name="QorResource.EmailDefaultFrom"]'),
  });
});

test('SMTP server settings under Settings > General', async ({ page }) => {
  await openGeneralSettings(page);

  // Populate example values in browser only (do NOT click Save).
  await page.fill('input[name="QorResource.EmailSMTPHost"]', 'smtp.example.com');
  await page.fill('input[name="QorResource.EmailSMTPPort"]', '587');
  await page.fill('input[name="QorResource.EmailSMTPUser"]', 'portal-mailer');
  await page.fill('input[name="QorResource.EmailSMTPPass"]', 'example-smtp-password');

  await scrollSectionToTop(page, 'SMTP', 24);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  const card = page
    .locator('.qor-form-section', {
      has: page.locator('.qor-form-section-title', { hasText: /^\s*SMTP\s*$/ }),
    })
    .first();

  await portalShot(page, `${DIR}/smtp-settings`, {
    highlight: card,
  });
});
