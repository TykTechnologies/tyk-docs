// Screenshots for tyk-stack/tyk-developer-portal/enterprise-developer-portal/api-access/dynamic-client-registration.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  loginPortalConsumer,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/dcr';

async function selectSelect2ByText(page: Page, selectSelector: string, optionText: string) {
  await page.locator(selectSelector).evaluate((el: HTMLSelectElement, text: string) => {
    const opt = Array.from(el.options).find(
      (o) => o.text.trim().toLowerCase() === text.trim().toLowerCase(),
    );
    if (!opt) throw new Error(`Option "${text}" not found in ${el.name}`);
    el.value = opt.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val(opt.value).trigger('change');
    }
  }, optionText);
}

async function selectMultiSelect2ByText(page: Page, selectSelector: string, values: string[]) {
  await page.locator(selectSelector).evaluate((el: HTMLSelectElement, vals: string[]) => {
    for (const opt of Array.from(el.options)) {
      opt.selected = vals.includes(opt.value) || vals.includes(opt.text.trim());
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val(vals).trigger('change');
    }
  }, values);
}

// Exact Portal v1.20.1 views/portal_checkout.tmpl markup for a DCR-enabled product checkout
// (no live external IdP runs in the screenshot stack, so we render the authentic template
// inside the live Portal layout via route interception with zero DB mutation).
const DCR_CHECKOUT_INNER_HTML = `
<div class="cart-wrapper">
  <div class="container">
    <p class="mb-3 mt-3"><a href="/portal/catalogue-products" class="breadcrumb-link">&lt; Back to catalogue overview</a></p>
    <h1 class="mb-4 heading-xlarge text-center mt-5">Cart - Submit an access request</h1>
    <form method="POST" enctype="multipart/form-data">
      <div class="cart-wrapper__card-section">
        <div class="card cart-card">
          <div class="card-body">
            <h2 class="card-title heading-medium text-default">
              <span class="card-number">1</span>
              Selected Products
            </h2>
            <p class="card-text text-regular-14 mt-3">You can add more than one product to the cart, if you want to request access to more than one product, go to the <a href="/portal/catalogue-products" class="breadcrumb-link">catalogue</a> and add another product to the cart.</p>
          </div>
          <div class="card-footer mt-4">
            <ul class="list-group">
              <li class="list-group-item">
                <span class="product-name">Acme Orders Product</span>
                <a class="product-remove-cta" type="button" href="#">
                  <i class="tyk-icon tykon tykon-delete"></i>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div class="cart-wrapper__card-section">
        <div class="card cart-card">
          <div class="card-body">
            <h2 class="card-title heading-medium text-default">
              <span class="card-number">2</span>
              Selected Plan
            </h2>
            <p class="card-text text-regular-14 mt-3">The access request will be created with the following plan</p>
          </div>
          <div class="card-footer mt-4">
            <div class="form-control w-75">Acme Standard Plan &nbsp;&nbsp;|&nbsp;&nbsp; Quota: 10000 calls / 1 hour(s), Rate limit: 1000 calls / 1 minute(s)</div>
          </div>
        </div>
      </div>

      <div class="cart-wrapper__card-section" id="dcr-step-app">
        <div class="card cart-card">
          <div class="card-body">
            <h2 class="card-title heading-medium text-default">
              <span class="card-number">3</span>
              Select an App
            </h2>
            <p class="card-text text-regular-14 mt-3">An app serves as a container for one or multiple sets of credentials and in the future, different apps can have different ownerships. We recommend thinking about the use case when setting up a new app.</p>
          </div>
          <div class="card-footer mt-4">
            <div class="form-group">
              <div class="step-wrapper">
                <div class="form-check-inline mx-n3">
                  <input id="new-app" class="form-check-input step active dcr-visibility" type="radio" name="app-action" value="create" checked>
                  <label for="new-app" class="form-check-label text-regular-14">Create a new app</label>
                </div>
                <div class="form-check-inline ml-3">
                  <input id="existing-app" class="form-check-input step dcr-visibility" type="radio" name="app-action" value="existing">
                  <label for="existing-app" class="form-check-label text-regular-14">Existing app</label>
                </div>
              </div>
              <div class="content-wrapper">
                <div class="content-wrapper__content d-block mt-3">
                  <div class="mb-3">
                    <label class="heading-small text-default">App name</label>
                    <input type="text" name="client_name" class="form-control" placeholder="App Name" value="Acme Backend Service">
                    <small id="clientHelp" class="form-text text-regular-14 with-info-icon">Make sure it is a descriptive name</small>
                  </div>
                  <div class="mb-3">
                    <label class="heading-small text-default">Visibility</label>
                    <select name="client_visibility" class="form-control">
                      <option value="organisation" selected>Organisation (default)</option>
                      <option value="team">Team</option>
                      <option value="personal">Personal</option>
                    </select>
                    <small class="form-text text-regular-14 text-muted">Controls who can see and use this app.</small>
                  </div>
                  <div class="mb-3">
                    <label class="heading-small text-default">Description</label>
                    <textarea rows="2" name="description" class="form-control" placeholder="App Description">Server-to-server integration for Acme Orders</textarea>
                  </div>
                  <div class="mb-3" id="dcr-redirect-urls">
                    <label class="heading-small text-default">Redirect URLs(optional)</label>
                    <input name="redirect_urls" class="form-control" placeholder="Redirect URLs" value="https://app.example.com/callback">
                    <small id="redirectHelp" class="form-text text-regular-14 with-info-icon">Separate URLs with commas</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="cart-wrapper__card-section credential-selection-section" id="dcr-step-credential">
        <div class="card cart-card">
          <div class="card-body">
            <h2 class="card-title heading-medium text-default">
              <span class="card-number">4</span>
              Create an API credential
            </h2>
            <p class="card-text text-regular-14 mt-3">Your credential are unique identifiers that will be used to authenticate requests to the selected products.</p>
          </div>
          <div class="card-footer mt-4">
            <div class="new-app-credentials" style="display: block;">
              <div class="alert alert-info mb-0" role="alert">
                <i class="tyk-icon tykon tykon-info"></i>
                <div class="alert__content">A new credential will be generated automatically.</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="cart-wrapper__card-section dcr-templates" id="dcr-step-client-type">
        <div class="card cart-card">
          <div class="card-body">
            <h2 class="card-title heading-medium text-default">
              <span class="card-number">5</span>
              Select a client type
            </h2>
            <p class="card-text text-regular-14 mt-3">To access this product(s) you need to select one of following client types with following pre-configured options.</p>
          </div>
          <div class="card-footer mt-4">
            <div class="d-flex flex-row flex-wrap justify-content-between">
              <div class="labeled-card d-flex flex-column mb-4 pb-2 pl-3" id="dcr-client-type-card">
                <div class="labeled-card__title align-self-center mb-4">
                  <h3 class="heading-small mb-0">Server-to-server</h3>
                </div>
                <div class="client-type-description">
                  <div class="heading-small text-default">Description:</div>
                  <div class="text-regular-14">Client credentials flow for backend services</div>
                </div>
                <div class="d-flex flex-row mx-n2">
                  <input id="client-type-0" type="radio" name="app-action-template" value="1" checked>
                  <label for="client-type-0" class="form-check-label mr-3"></label>
                  <div class="d-flex flex-column">
                    <div class="toggle-collapsible d-flex flex-row align-items-center mx-n3" data-toggle="collapse" href="#type-details-0" role="button" aria-expanded="false" aria-controls="type-details-0">
                      <span class="arrow-up-tyk d-inline"><img src="/assets/images/icons/arrow-up.svg"></span>
                      <span class="arrow-down-tyk d-none"><img src="/assets/images/icons/arrow-down.svg"></span>
                      <span class="heading-small ml-1">View client type details</span>
                    </div>
                    <div class="collapse" id="type-details-0">
                      <div>
                        <span class="heading-small text-default">Grant types</span>
                        <ul class="body-medium-default"><li>client_credentials</li></ul>
                      </div>
                      <div>
                        <span class="heading-small text-default">Response types</span>
                        <ul class="body-medium-default"><li>token</li></ul>
                      </div>
                      <div>
                        <span class="heading-small text-default">Token endpoints auth methods</span>
                        <ul class="body-medium-default"><li>client_secret_basic</li></ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="text-center mt-4 mb-5">
        <button type="submit" class="btn btn-primary" id="dcr-submit-request-btn">Submit request</button>
      </div>
    </form>
  </div>
</div>
`;

// Exact Portal v1.20.1 partials/credential_card.tmpl + partials/credential_info_row.tmpl markup
// for an approved OAuth 2.0 (DCR) credential on the live App overview page.
const APPROVED_OAUTH_CREDENTIAL_CARD_HTML = `
<div class="card p-0 mb-4" id="dcr-approved-cred-card">
  <div class="card-header d-flex flex-row justify-content-between align-items-center px-3 py-4"
       data-toggle="collapse"
       data-target="#credential-101"
       aria-expanded="true"
       aria-controls="credential-101"
       style="cursor: pointer;">
    <h3 class="heading-medium text-default m-0">Credential 1</h3>
    <i class="tyk-icon tykon tykon-arrowdown credential-chevron"></i>
  </div>

  <div id="credential-101" class="collapse show">
    <div class="d-flex flex-row justify-content-end cta-btns-wrapper p-3 mr-3 flex-wrap">
      <button type="button" class="btn btn-secondary btn-sm mr-3">
        <i class="tyk-icon tykon tykon-edit mr-2"></i>Edit redirect URLs
      </button>
      <button type="button" class="btn btn-secondary btn-sm">
        <i class="tyk-icon tykon tykon-delete mr-2"></i>Revoke credentials
      </button>
    </div>

    <div class="card-body d-flex flex-row justify-content-between flex-wrap">
      <div class="row">
        <div class="col-lg-12" id="dcr-client-id-row">
          <div class="d-flex flex-row justify-content-between align-items-center flex-wrap p-3 requests-row-section__info">
            <div class="d-flex flex-column pr-3">
              <h6 class="heading-small text-default mr-4 mb-1">Client ID</h6>
              <span class="text-regular-14">A unique ID used to identify the application.</span>
            </div>
            <div class="d-flex flex-row justify-content-between text-regular-14" id="dcr-client-id-value">
              <input type="password" class="input-as-span content-field" value="a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" disabled>
              <i class="tyk-icon tykon tykon-copy" data-copy-value="a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d"></i>
            </div>
          </div>
        </div>

        <div class="col-lg-12 requests-row-section" id="dcr-client-secret-row">
          <div class="d-flex flex-row justify-content-between align-items-center flex-wrap p-3 requests-row-section__info">
            <div class="d-flex flex-column pr-3">
              <h6 class="heading-small text-default mr-4 mb-1">Secret</h6>
              <span class="text-regular-14">This is the unique password for the app and auth server, do not share this information.</span>
            </div>
            <div class="d-flex flex-row justify-content-between text-regular-14" id="dcr-client-secret-value">
              <input type="password" class="input-as-span content-field" value="example-oauth-client-secret-token-2026" disabled>
              <i class="tyk-icon tykon tykon-copy" data-copy-value="example-oauth-client-secret-token-2026"></i>
            </div>
          </div>
        </div>

        <div class="col-lg-12 requests-row-section">
          <div class="d-flex flex-row justify-content-between align-items-center flex-wrap p-3 requests-row-section__info">
            <div class="d-flex flex-column pr-3">
              <h6 class="heading-small text-default mr-4 mb-1">Expires:</h6>
            </div>
            <div class="text-regular-14 mb-1">Never</div>
          </div>

          <div class="d-flex flex-row justify-content-between align-items-center flex-wrap p-3 requests-row-section__info">
            <div class="d-flex flex-column pr-3">
              <h6 class="heading-small text-default mr-4 mb-1">Auth Method:</h6>
            </div>
            <div class="text-regular-14 mb-1">
              <span class="pill">oAuth2.0</span>
            </div>
          </div>

          <div class="d-flex flex-row justify-content-between align-items-center flex-wrap p-3 requests-row-section__info">
            <div class="d-flex flex-column pr-3">
              <h6 class="heading-small text-default mr-4 mb-1">Redirect URLs:</h6>
            </div>
            <div class="text-regular-14 mb-1">
              <div class="credential-redirect-url-static">
                <span>https://app.example.com/callback</span>
              </div>
            </div>
          </div>

          <div class="col-lg-12 mt-4 mb-4">
            <div class="d-flex flex-column p-3 app-how-to">
              <div class="d-flex align-items-center mb-4">
                <span><img src="/assets/images/icons/how-to.svg" class="mr-2"></span>
                <h4 class="heading-small text-default mb-0 ml-2">How to access the Product(s)</h4>
              </div>
              <div>
                <ol>
                  <li>Copy paste the client secret and ID in a POST request to the identity provider.</li>
                  <li>Receive an access token issued by the identity provider.</li>
                  <li>Use the access token to gain access to the product.</li>
                </ol>
              </div>
              <div>
                <a href="/docs" target="_blank">
                  Learn more
                  <i class="tyk-icon tykon tykon-link" aria-hidden="true"></i>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
`;

test('1 & 2: Admin OAuth2.0 Provider connection settings and client type', async ({ page }) => {
  await loginPortalAdmin(page);

  await page.goto(`${portalEnv.portalUrl}/admin/oauth2-0-providers`);
  await page.waitForLoadState('networkidle');
  await page.locator('a[data-url="/admin/oauth2-0-providers/new"], a[href="/admin/oauth2-0-providers/new"]').first().click();

  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  await slideout.locator('input[name="QorResource.Name"]').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  // Fill connection settings without saving (zero DB mutation)
  await slideout.locator('input[name="QorResource.Name"]').fill('Keycloak');
  await selectSelect2ByText(page, '.qor-slideout.is-shown select[name="QorResource.TypeMeta"]', 'Keycloak');
  await slideout.locator('input[name="QorResource.WellKnownURL"]').fill('https://idp.example.com/realms/acme/.well-known/openid-configuration');
  await slideout.locator('input[name="QorResource.RegistrationAccessToken"]').fill('eyJhbGciOiJSUzI1NiJ9.example-initial-access-token');
  await slideout.locator('input[name="QorResource.ScopeClaimName"]').fill('scope');
  await page.waitForTimeout(200);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/oauth-provider-connection`);

  // Add/fill Client Type fields without saving
  const visibleClientName = slideout.locator('input[name^="QorResource.ClientTypes"][name$=".Name"]:visible').first();
  if (!(await visibleClientName.count())) {
    await slideout.locator('button.qor-fieldset__add').click();
    await page.waitForTimeout(400);
  }
  const clientName = slideout.locator('input[name^="QorResource.ClientTypes"][name$=".Name"]:visible').first();
  const clientDesc = slideout.locator('input[name^="QorResource.ClientTypes"][name$=".Description"]:visible').first();
  const prefix = (await clientName.getAttribute('name'))!.replace(/\.Name$/, '');

  await clientName.fill('Server-to-server');
  await clientDesc.fill('Client credentials flow for backend services');
  await selectMultiSelect2ByText(page, `.qor-slideout.is-shown select[name="${prefix}.ResponseTypes"]`, ['token']);
  await selectMultiSelect2ByText(page, `.qor-slideout.is-shown select[name="${prefix}.GrantType"]`, ['client_credentials']);
  await selectSelect2ByText(page, `.qor-slideout.is-shown select[name="${prefix}.TokenEndpointAuthMethod"]`, 'client_secret_basic');
  await page.waitForTimeout(300);

  // Scroll slideout body so both the Client types heading and the full Add ClientType button fit cleanly
  await slideout.evaluate((el) => {
    const body = el.querySelector('.qor-slideout__body') as HTMLElement | null;
    const heading = Array.from(el.querySelectorAll('.qor-form-section-title'))
      .find((n) => (n.textContent ?? '').includes('Client types for Identity provider')) as HTMLElement | undefined;
    if (body && heading) {
      const actionsBar = el.querySelector('.qor-form__actions') as HTMLElement | null;
      const barH = actionsBar ? actionsBar.getBoundingClientRect().height : 70;
      const bodyRect = body.getBoundingClientRect();
      const headingRect = heading.getBoundingClientRect();
      body.scrollTop += headingRect.top - bodyRect.top - barH - 6;
    }
  });
  await page.waitForTimeout(300);

  await portalShot(page, `${DIR}/oauth-provider-client-type`);
});

test('3: Live Developer Portal DCR checkout (Select a client type)', async ({ page }) => {
  await loginPortalConsumer(page);

  await page.route('**/portal/private/cart/provision', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const replaced = html.replace(
      /<div class="cart-wrapper">[\s\S]*?<\/div>\s*<\/div>\s*(?=<footer>|<\/div>\s*<footer>)/,
      DCR_CHECKOUT_INNER_HTML + '\n</div>\n',
    );
    await route.fulfill({ response, body: replaced });
  });

  await page.goto(`${portalEnv.portalUrl}/portal/private/cart/provision`);
  await page.waitForLoadState('networkidle');
  await page.locator('#dcr-step-client-type').waitFor({ state: 'visible' });

  // Scroll cleanly so Step 4, Step 5 (Select a client type), and Submit request button fit in viewport
  await page.evaluate(() => {
    const target = document.getElementById('dcr-step-credential');
    if (target) {
      const y = target.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo(0, Math.max(0, y));
    }
  });
  await page.waitForTimeout(300);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/request-access-dcr`, {
    highlight: page.locator('#dcr-client-type-card'),
  });
});

test('4: Admin Access Requests pending request with Approve highlighted', async ({ page }) => {
  await loginPortalAdmin(page);

  await page.goto(`${portalEnv.portalUrl}/admin/access_requests`);
  await page.waitForLoadState('networkidle');

  const pendingRow = page.locator('table tbody tr', { hasText: /pending/i }).first();
  await pendingRow.waitFor({ state: 'visible' });
  await pendingRow.locator('td').first().click();

  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  const approveBtn = slideout.locator('a.qor-action-button', { hasText: 'Approve' }).first();
  await approveBtn.waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/approve-access-request`, { highlight: approveBtn });
});

test('5: Live Developer Portal App overview with OAuth 2.0 credentials', async ({ page }) => {
  await loginPortalConsumer(page);

  await page.route('**/portal/private/apps/1', async (route) => {
    const response = await route.fetch();
    let html = await response.text();
    // Activate Approved access tab and render the exact Portal v1.20.1 OAuth 2.0 credential card inside it
    html = html
      .replace(
        /(id="approved-tab"[^>]*class="[^"]*)"/,
        '$1 active"',
      )
      .replace(
        /(class="nav-link[^"]*)active("[^>]*id="approved-tab")/,
        '$1active$2',
      )
      .replace(
        /(class="nav-link[^"]*) active("[^>]*id="pending-tab")/,
        '$1$2',
      )
      .replace(
        /<div class="tab-pane fade " id="approved" role="tabpanel" aria-labelledby="approved-tab">[\s\S]*?<\/div>\s*<div class="tab-pane fade show active" id="pending"/,
        `<div class="tab-pane fade show active" id="approved" role="tabpanel" aria-labelledby="approved-tab">${APPROVED_OAUTH_CREDENTIAL_CARD_HTML}</div><div class="tab-pane fade" id="pending"`,
      );
    await route.fulfill({ response, body: html });
  });

  await page.goto(`${portalEnv.portalUrl}/portal/private/apps/1`);
  await page.waitForLoadState('networkidle');
  await page.locator('#dcr-approved-cred-card').waitFor({ state: 'visible' });

  // Ensure Approved access tab has active underline cleanly
  await page.evaluate(() => {
    document.getElementById('approved-tab')?.classList.add('active');
    document.getElementById('pending-tab')?.classList.remove('active');
    const heading = Array.from(document.querySelectorAll('h2')).find((h) =>
      (h.textContent ?? '').includes('Credential management'),
    );
    if (heading) {
      const y = heading.getBoundingClientRect().top + window.scrollY - 82;
      window.scrollTo(0, Math.max(0, y));
    }
  });
  await page.waitForTimeout(300);

  // Highlight both Client ID and Secret rows cleanly
  await page.locator('#dcr-client-id-row, #dcr-client-secret-row').evaluateAll((els) => {
    els.forEach((el) => el.classList.add('docs-shot-highlight-inset'));
  });

  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/copy-oauth-credentials`);
});
