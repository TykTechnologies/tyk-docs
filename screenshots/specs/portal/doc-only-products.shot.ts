// Screenshots for portal/api-products/documentation-only-products.mdx
import { test, expect, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  loginPortalConsumer,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';

const DIR = 'portal/doc-only';
const TEMP_PRODUCT_NAME = '[DOCS] Payments Preview API';
const TEMP_DISPLAY_NAME = 'Payments Preview API';

const SAMPLE_OPENAPI_YAML = `openapi: 3.0.3
info:
  title: Payments Preview API
  version: 2.0.0-beta.1
  description: |
    Pre-release specification for the Payments API v2. Use this documentation to plan
    client integrations, review request/response schemas, and validate webhook payloads
    before general availability.
  contact:
    name: Platform API Team
    email: api-team@example.com
  license:
    name: Apache 2.0
    url: https://www.apache.org/licenses/LICENSE-2.0.html
servers:
  - url: https://api.example.com/payments/v2
    description: Planned production endpoint
tags:
  - name: Payment Intents
    description: Create and inspect payment intents
  - name: Refunds
    description: Issue full or partial refunds
paths:
  /payment-intents:
    get:
      tags:
        - Payment Intents
      summary: List payment intents
      operationId: listPaymentIntents
      parameters:
        - name: status
          in: query
          description: Filter intents by lifecycle status
          schema:
            type: string
            enum: [requires_confirmation, succeeded, cancelled]
        - name: limit
          in: query
          description: Maximum number of records to return
          schema:
            type: integer
            default: 20
      responses:
        '200':
          description: Paginated list of payment intents
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/PaymentIntent'
    post:
      tags:
        - Payment Intents
      summary: Create a payment intent
      operationId: createPaymentIntent
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreatePaymentIntentRequest'
      responses:
        '201':
          description: Payment intent created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PaymentIntent'
  /payment-intents/{intentId}:
    get:
      tags:
        - Payment Intents
      summary: Retrieve a payment intent
      operationId: getPaymentIntent
      parameters:
        - name: intentId
          in: path
          required: true
          schema:
            type: string
            example: pi_01HZY8Q9K2M3N4P5
      responses:
        '200':
          description: Payment intent details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PaymentIntent'
  /refunds:
    post:
      tags:
        - Refunds
      summary: Create a refund
      operationId: createRefund
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RefundRequest'
      responses:
        '201':
          description: Refund created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Refund'
components:
  schemas:
    CreatePaymentIntentRequest:
      type: object
      required: [amount, currency]
      properties:
        amount:
          type: integer
          description: Amount in minor currency units (e.g. cents)
          example: 4900
        currency:
          type: string
          example: USD
        customerId:
          type: string
          example: cus_acme_1042
    PaymentIntent:
      type: object
      properties:
        id:
          type: string
          example: pi_01HZY8Q9K2M3N4P5
        amount:
          type: integer
          example: 4900
        currency:
          type: string
          example: USD
        status:
          type: string
          enum: [requires_confirmation, succeeded, cancelled]
          example: succeeded
    RefundRequest:
      type: object
      required: [paymentIntentId, amount]
      properties:
        paymentIntentId:
          type: string
          example: pi_01HZY8Q9K2M3N4P5
        amount:
          type: integer
          example: 4900
        reason:
          type: string
          example: customer_request
    Refund:
      type: object
      properties:
        id:
          type: string
          example: re_01HZY9A1B2C3D4E5
        paymentIntentId:
          type: string
          example: pi_01HZY8Q9K2M3N4P5
        amount:
          type: integer
          example: 4900
        status:
          type: string
          example: succeeded
`;

async function getAdminApiToken(page: Page): Promise<string> {
  await page.goto(`${portalEnv.portalUrl}/admin/admin_profile`);
  await page.waitForLoadState('networkidle');
  const html = await page.content();
  const token = html.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)?.[0];
  if (!token) throw new Error('Could not extract Portal Admin API token from /admin/admin_profile');
  return token;
}

async function cleanupTempProducts(token: string) {
  const listRes = await fetch(`${portalEnv.portalUrl}/portal-api/products`, {
    headers: { Authorization: token },
  });
  if (!listRes.ok) {
    throw new Error(`Failed to list products for cleanup: ${listRes.status}`);
  }
  const products = await listRes.json();
  if (!Array.isArray(products)) return;
  for (const prod of products) {
    if (prod.Name === TEMP_PRODUCT_NAME || prod.DisplayName === TEMP_DISPLAY_NAME) {
      const delRes = await fetch(`${portalEnv.portalUrl}/portal-api/products/${prod.ID}`, {
        method: 'DELETE',
        headers: { Authorization: token },
      });
      if (!delRes.ok) {
        const txt = await delRes.text();
        throw new Error(`Failed to delete temporary product ${prod.ID}: ${delRes.status} ${txt}`);
      }
    }
  }
}

async function selectMultiSelect2ByText(page: Page, selectSelector: string, optionText: string) {
  const select = page.locator(selectSelector).first();
  const matched = await select.evaluate((el: HTMLSelectElement, text: string) => {
    const opt = Array.from(el.options).find(
      (o) =>
        o.text.trim().toLowerCase() === text.trim().toLowerCase() ||
        o.text.trim().toLowerCase().includes(text.trim().toLowerCase()),
    );
    if (!opt) return false;
    opt.selected = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      const current = ((window as any).jQuery(el).val() as string[] | null) ?? [];
      const next = Array.from(new Set([...current, opt.value]));
      (window as any).jQuery(el).val(next).trigger('change');
    }
    return true;
  }, optionText);
  if (matched) return;

  // Remote AJAX Select2: click the adjacent Select2 container, pick the option, then close via jQuery.
  const container = select.locator('xpath=following-sibling::span[contains(@class,"select2")]').first();
  await container.scrollIntoViewIfNeeded();
  await container.click();
  const option = page.locator('.select2-results__option', { hasText: optionText }).first();
  await option.waitFor({ state: 'visible' });
  await option.click();
  await select.evaluate((el) => {
    if ((window as any).jQuery) {
      try {
        (window as any).jQuery(el).select2('close');
      } catch {}
    }
  });
}

async function unfocusEditors(page: Page) {
  await page.mouse.click(400, 100);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.querySelectorAll('.redactor-focus, .is-focused').forEach((el) => {
      el.classList.remove('redactor-focus', 'is-focused');
    });
  });
}

test('documentation-only products screenshots', async ({ page, browser }) => {
  await loginPortalAdmin(page);
  const token = await getAdminApiToken(page);

  // Idempotent pre-cleanup in case a prior interrupted run left the temp product behind.
  await cleanupTempProducts(token);

  try {
    // 1. Open Products > Add Product
    await page.goto(`${portalEnv.portalUrl}/admin/products/new`);
    await page.waitForLoadState('networkidle');
    await page.locator('input[name="QorResource.Name"]').waitFor();

    // Fill Details tab
    await page.locator('input[name="QorResource.Name"]').fill(TEMP_PRODUCT_NAME);
    await page.locator('input[name="QorResource.DisplayName"]').fill(TEMP_DISPLAY_NAME);

    // Fill catalogue page description & product details page description (Redactor editors)
    const editors = page.locator('.redactor-editor:visible, [contenteditable="true"]:visible');
    const editorCount = await editors.count();
    if (editorCount >= 1) {
      await editors.nth(0).click();
      await editors.nth(0).fill('Pre-release Payments API v2 documentation for partner integration planning.');
    }
    if (editorCount >= 2) {
      await editors.nth(1).click();
      await editors.nth(1).fill(
        'This is a documentation-only Product for the upcoming Payments API v2. Review endpoints, request schemas, and webhook payloads ahead of launch. Live credentials are not issued for this Product.',
      );
    }

    await selectMultiSelect2ByText(page, 'select[name="QorResource.Catalogues"]', 'Public Catalogue');
    await unfocusEditors(page);

    // 2. Services tab: skip API selection (documentation-only) and capture
    await page.locator('button.qor-tabs__tab', { hasText: 'Services' }).click();
    await page.waitForTimeout(500);
    await fixPortalIds(page.locator('body'));
    await unfocusEditors(page);
    await page.evaluate(() => {
      const container = document.querySelector('.mdl-layout__content') as HTMLElement | null;
      if (container) container.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(300);

    // Capture Services tab showing empty selection + inline doc-only guidance
    await portalShot(page, `${DIR}/services-tab`);

    // 3. Documentation tab: add OpenAPI specification
    await page.locator('button.qor-tabs__tab', { hasText: 'Documentation' }).click();
    await page.waitForTimeout(500);

    const addSpecBtn = page.getByRole('button', { name: /Add Service Specification/i });
    await addSpecBtn.waitFor();
    await addSpecBtn.click();
    await page.waitForTimeout(500);

    // Select OpenAPI Specification radio
    const oasRadio = page.locator('input[type="radio"][value="oas"]:visible').first();
    await oasRadio.check({ force: true });
    await page.waitForTimeout(500);

    // Fill Specification Alias and optional Service Description
    const aliasInput = page.locator('input[name$=".SpecAlias"]:visible').first();
    await aliasInput.waitFor();
    await aliasInput.fill('payments_preview_api');

    const specDescInput = page.locator('input[name$=".Description"]:visible').first();
    if (await specDescInput.count()) {
      await specDescInput.fill('Pre-release REST specification for payment intents and refunds.');
    }

    // Select file upload option if radio exists, and upload YAML spec
    const oasFileRadio = page.locator('input[type="radio"][name$=".OASType"][value="file"]:visible').first();
    if (await oasFileRadio.count()) {
      await oasFileRadio.check({ force: true });
      await page.waitForTimeout(300);
    }

    const fileInput = page.locator('input[type="file"][name$=".OASDocument"]').first();
    await fileInput.setInputFiles({
      name: 'payments-preview-api.yaml',
      mimeType: 'application/x-yaml',
      buffer: Buffer.from(SAMPLE_OPENAPI_YAML, 'utf8'),
    });
    await page.waitForTimeout(500);
    await unfocusEditors(page);
    await page.evaluate(() => {
      const container = document.querySelector('.mdl-layout__content') as HTMLElement | null;
      if (container) container.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(300);

    // Capture Documentation tab
    await portalShot(page, `${DIR}/documentation-tab`);

    // 4. Add a Getting Started guide so the Live Portal shows Overview, Service explorer, and Get started tabs
    await page.locator('button.qor-tabs__tab', { hasText: 'guides' }).click();
    await page.waitForTimeout(500);
    const createGuideBtn = page.getByRole('button', { name: /Create new page/i });
    if (await createGuideBtn.isVisible()) {
      await createGuideBtn.click();
      await page.waitForTimeout(500);
    }
    const guideTitle = page.locator('input[name$=".Title"]:visible').first();
    if (await guideTitle.count()) {
      await guideTitle.fill('Integration Preview Guide');
    }
    const guideEditor = page.locator('.redactor-editor:visible, [contenteditable="true"]:visible, textarea[name$=".MarkdownContent"]:visible').first();
    if (await guideEditor.count()) {
      await guideEditor.click();
      await guideEditor.fill('Use the Service explorer tab to review Payments API v2 endpoints and schemas ahead of launch.');
    }
    await unfocusEditors(page);

    // 5. Save the temporary Documentation-Only Product
    await Promise.all([
      page.waitForURL(/\/admin\/products(?:$|\?)/, { timeout: 30_000 }),
      page.getByRole('button', { name: /Save Changes/i }).first().click(),
    ]);
    await page.waitForLoadState('networkidle');

    // Confirm product exists in API
    const verifyRes = await fetch(`${portalEnv.portalUrl}/portal-api/products`, {
      headers: { Authorization: token },
    });
    const allProds = await verifyRes.json();
    const createdProd = Array.isArray(allProds)
      ? allProds.find((p: any) => p.Name === TEMP_PRODUCT_NAME)
      : null;
    expect(createdProd, 'Temporary doc-only product should be created').toBeTruthy();

    // 6. Open Live Portal as API Consumer (Alex Morgan) in a clean browser context
    const consumerCtx = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      locale: 'en-GB',
      timezoneId: 'UTC',
      colorScheme: 'light',
    });
    const consumerPage = await consumerCtx.newPage();
    try {
      await loginPortalConsumer(consumerPage);
      await consumerPage.goto(`${portalEnv.portalUrl}/portal/catalogue-products`);
      await consumerPage.waitForLoadState('networkidle');

      // Find our temporary doc-only product card and click its visible "More info" link
      const targetCard = consumerPage
        .locator('.card, .product-card, .catalogue-product-card, div')
        .filter({ hasText: TEMP_DISPLAY_NAME })
        .filter({ has: consumerPage.locator('a:visible', { hasText: /More info/i }) })
        .last();
      const moreInfoLink = targetCard.locator('a:visible', { hasText: /More info/i }).first();
      await moreInfoLink.waitFor();
      const prodHref = await moreInfoLink.getAttribute('href');

      await consumerPage.goto(new URL(prodHref!, portalEnv.portalUrl).toString());
      await consumerPage.waitForLoadState('networkidle');
      await consumerPage.waitForTimeout(500);

      await fixPortalDates(consumerPage.locator('body'));
      await fixPortalIds(consumerPage.locator('body'));
      await consumerPage.evaluate(() => window.scrollTo(0, 0));
      await consumerPage.waitForTimeout(300);

      // Capture Live Portal Overview page for doc-only product
      await portalShot(consumerPage, `${DIR}/live-portal`);

      // 7. Open Service explorer tab and wait for inline OpenAPI viewer to render
      const seTab = consumerPage.getByText('Service explorer', { exact: true }).first();
      await seTab.waitFor();
      await seTab.click();
      await consumerPage.getByText('Payment Intents').first().waitFor({ timeout: 15_000 });
      await consumerPage.waitForTimeout(800);

      await fixPortalDates(consumerPage.locator('body'));
      await fixPortalIds(consumerPage.locator('body'));

      // Scroll so the tab bar (Overview / Service explorer / Get started) sits cleanly
      // just below the sticky top navbar, framing both the tabs and full OpenAPI spec.
      await seTab.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const y = Math.max(0, window.scrollY + rect.top - 92);
        window.scrollTo(0, y);
      });
      await consumerPage.waitForTimeout(400);

      // Capture rendered OpenAPI documentation in Service explorer
      await portalShot(consumerPage, `${DIR}/service-explorer`);
    } finally {
      await consumerCtx.close();
    }
  } finally {
    // CRITICAL: Always clean up temporary product so DB stays 100% clean!
    await cleanupTempProducts(token);
  }
});
