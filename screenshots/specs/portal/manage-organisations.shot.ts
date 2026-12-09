// Screenshots for tyk-stack/tyk-developer-portal/enterprise-developer-portal/managing-access/manage-api-consumer-organisations.mdx
import { test, Page } from '@playwright/test';
import { portalEnv, portalDeveloper } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  loginPortalConsumer,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/organisations';

// Exact default-theme HTML snippets from Tyk Enterprise Developer Portal v1.20.1
// (/themes/default/partials/top_nav.tmpl, /themes/default/views/user_org_pending.tmpl,
//  /themes/default/views/organisation_success.tmpl) used without persisting temporary
// organisation requests to the shared Portal database.
const CREATE_ORG_NAV_BTN =
  '<div><a id="create-org-btn" class="btn btn-secondary" href="/portal/private/organisation">Create an Organisation</a></div>';

const ORG_PENDING_VIEW = `<div class="private-portal-wrapper">
    <div class="container">
        <div class="card first-invite-card">
            <div class="card-body text-center d-flex flex-column align-content-center justify-content-center p-4">
                <h2 class="heading-large mb-3">Your organisation request is still pending.</h2>
                <p class="text-regular-14 text-default-subdue">
                   You'll be able to invite users once your organisation is accepted.
                </p>
            </div>
        </div>
    </div>
</div>`;

const ORG_APPROVED_VIEW = `<div class="private-portal-wrapper">
    <div class="container">
        <div class="card first-invite-card">
            <div class="card-body text-center d-flex flex-column align-content-center justify-content-center p-4">
                <h1 class="heading-xlarge mb-3">Success! You've created an organisation</h1>
                <p class="text-default-subdue mb-4">
                    Get started by inviting your first user to collaborate with.
                </p>
                <div class="mb-3">
                    <a class="btn btn-primary" href="users/invite">
                          <i class="tyk-icon tykon tykon-plus"></i>
                         <span>Invite your first user</span>
                    </a>
                </div>
                <p class="text-default-subdue">
                 OR
                  <a href="#" class="breadcrumb-link"> Learn more</a>
                  <a href="#"><i class="bi bi-box-arrow-up-right learn-icon"></i></a>
              </p>
            </div>
        </div>
    </div>
</div>`;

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

test('admin portal organisations list and pending request review', async ({ page }) => {
  await loginPortalAdmin(page);

  // 1. Admin Portal: Consumers > Organisations with + Add new Organisation highlighted
  await page.goto(`${portalEnv.portalUrl}/admin/organisations`);
  await page.waitForLoadState('networkidle');
  await page.locator('table tbody tr').first().waitFor();
  await scrollSidebarTo(page, '/admin/organisations');

  const addOrgBtn = page.locator('a[href="/admin/organisations/new"]').first();
  await addOrgBtn.waitFor({ state: 'visible' });
  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/organisations-list`, { highlight: addOrgBtn });

  // 2. Admin Portal: Reviewing a pending Organisation request (stubbed pending row, zero DB mutation)
  await page.route(`${portalEnv.portalUrl}/admin/organisations`, async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    const pendingRow = `
      <tr data-primary-key="0" data-url="/admin/organisations/req:1">
        <td class="mdl-data-table__cell--non-numeric tooltip-cell" data-heading="Name">
          <div class="qor-table__content">Acme Bank</div>
        </td>
        <td class="mdl-data-table__cell--non-numeric tooltip-cell" data-heading="TeamsCount">
          <div class="qor-table__content">0</div>
        </td>
        <td class="mdl-data-table__cell--non-numeric tooltip-cell" data-heading="UsersCount">
          <div class="qor-table__content">0</div>
        </td>
        <td class="mdl-data-table__cell--non-numeric tooltip-cell" data-heading="Status">
          <div class="qor-table__content">pending</div>
        </td>
        <td class="mdl-data-table__cell--non-numeric qor-table__actions">
          <button id="actions-for-pending-org" class="mdl-button mdl-js-button mdl-button--icon qor-button--actions" data-upgraded=",MaterialButton">
            <i class="material-icons">more_vert</i>
          </button>
          <ul class="mdl-menu mdl-menu--bottom-right mdl-js-menu" for="actions-for-pending-org">
            <li class="mdl-menu__item" qor-icon-name="Accept">
              <a class="qor-action-button" href="/admin/organisations/req:1/accept">Accept</a>
            </li>
            <li class="mdl-menu__item" qor-icon-name="Reject">
              <a class="qor-action-button" href="/admin/organisations/req:1/reject">Reject</a>
            </li>
          </ul>
        </td>
      </tr>`;
    html = html.replace('</tbody>', `${pendingRow}</tbody>`);
    await route.fulfill({ response, body: html });
  });

  await page.goto(`${portalEnv.portalUrl}/admin/organisations`);
  await page.waitForLoadState('networkidle');
  await scrollSidebarTo(page, '/admin/organisations');

  const pendingRow = page.locator('table tbody tr', { hasText: 'Acme Bank' }).first();
  await pendingRow.waitFor({ state: 'visible' });
  await pendingRow.locator('button.qor-button--actions').click();
  const menuContainer = pendingRow.locator('.mdl-menu__container.is-visible, ul.mdl-menu').first();
  await pendingRow.locator('a', { hasText: 'Accept' }).waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/pending-org-request-admin`, { highlight: menuContainer });
  await page.unroute(`${portalEnv.portalUrl}/admin/organisations`);
});

test('admin portal organisation request settings', async ({ page }) => {
  await loginPortalAdmin(page);

  await page.goto(`${portalEnv.portalUrl}/admin/general`);
  await page.waitForLoadState('networkidle');
  await scrollSidebarTo(page, '/admin/general');

  // Scroll the main pane so the API Consumer access card is cleanly framed
  await page.evaluate(() => {
    const headings = Array.from(document.querySelectorAll('.qor-form-section-title, label, h2, h3'));
    const target = headings.find((el) => (el.textContent ?? '').trim() === 'API Consumer access');
    const card = target?.closest('.qor-form-section, .qor-fieldset, fieldset, section') ?? target?.parentElement;
    if (card) {
      const main = document.querySelector('.qor-page__body, main, .mdl-layout__content') as HTMLElement | null;
      if (main && main.scrollHeight > main.clientHeight + 20) {
        const cardTop = card.getBoundingClientRect().top;
        const mainTop = main.getBoundingClientRect().top;
        main.scrollTop += cardTop - mainTop - 40;
      } else {
        card.scrollIntoView({ block: 'center' });
      }
    }
  });

  // Group the two organisation-registration checkbox rows so both can be highlighted cleanly
  await page.evaluate(() => {
    const cb1 = document.querySelector('#configuration_table_1_become_organization_enabled');
    const cb2 = document.querySelector('#configuration_table_1_organization_auto_approve');
    const r1 = cb1?.closest('.qor-form-section-rows') as HTMLElement | null;
    const r2 = cb2?.closest('.qor-form-section-rows') as HTMLElement | null;
    if (r1 && r2 && r1.parentElement === r2.parentElement) {
      const wrapper = document.createElement('div');
      wrapper.id = 'docs-org-settings-group';
      wrapper.style.padding = '4px 8px';
      wrapper.style.margin = '2px -8px';
      r1.parentElement!.insertBefore(wrapper, r1);
      wrapper.appendChild(r1);
      wrapper.appendChild(r2);
    }
  });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/org-request-settings`, {
    highlight: page.locator('#docs-org-settings-group'),
  });
});

test('live portal requesting a new organisation screens', async ({ page }) => {
  await loginPortalConsumer(page, portalDeveloper.email, portalDeveloper.password);

  // 1. Live Portal home with "Create an Organisation" button in navbar highlighted
  await page.route(`${portalEnv.portalUrl}/`, async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    if (!html.includes('id="create-org-btn"')) {
      html = html.replace(
        '<div class="d-flex navbar-cta align-items-center">',
        `<div class="d-flex navbar-cta align-items-center">${CREATE_ORG_NAV_BTN}`
      );
    }
    await route.fulfill({ response, body: html });
  });

  await page.goto(`${portalEnv.portalUrl}/`);
  await page.waitForLoadState('networkidle');
  const createOrgBtn = page.locator('#create-org-btn');
  await createOrgBtn.waitFor({ state: 'visible' });
  await portalShot(page, `${DIR}/create-organisation-navbar`, { highlight: createOrgBtn });
  await page.unroute(`${portalEnv.portalUrl}/`);

  // 2. Live Portal Create an Organisation form (filled without submitting)
  await page.goto(`${portalEnv.portalUrl}/portal/private/organisation`);
  await page.waitForLoadState('networkidle');
  const nameInput = page.locator('input[name="name"]');
  await nameInput.waitFor({ state: 'visible' });
  await nameInput.fill('Acme Bank');
  await portalShot(page, `${DIR}/create-organisation-form`);

  // 3. Live Portal pending confirmation (exact v1.20.1 user_org_pending.tmpl inside real layout)
  await page.evaluate((markup) => {
    const wrapper = document.querySelector('.private-portal-wrapper');
    if (wrapper) wrapper.outerHTML = markup;
  }, ORG_PENDING_VIEW);
  await page.getByText('Your organisation request is still pending.').waitFor({ state: 'visible' });
  await portalShot(page, `${DIR}/org-request-pending`);

  // 4. Live Portal auto-approved confirmation (exact v1.20.1 organisation_success.tmpl inside real layout)
  await page.evaluate((markup) => {
    const wrapper = document.querySelector('.private-portal-wrapper');
    if (wrapper) wrapper.outerHTML = markup;
  }, ORG_APPROVED_VIEW);
  await page.getByText("Success! You've created an organisation").waitFor({ state: 'visible' });
  await portalShot(page, `${DIR}/org-request-approved`);
});
