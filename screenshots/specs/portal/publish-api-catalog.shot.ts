// Screenshots for portal/publish-api-catalog.mdx
import { test, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import { loginPortalAdmin, portalShot, fixPortalDates, fixPortalIds } from '../../lib/portal-shot';

const DIR = 'portal/catalog';

async function selectSelect2ByText(page: Page, selectSelector: string, optionText: string) {
  await page.locator(selectSelector).evaluate((el: HTMLSelectElement, text: string) => {
    const opt = Array.from(el.options).find(
      (o) => o.text.trim().toLowerCase() === text.trim().toLowerCase() || o.text.trim().toLowerCase().includes(text.trim().toLowerCase()),
    );
    if (!opt) throw new Error(`Option "${text}" not found in ${el.name}. Available: ${Array.from(el.options).map(o => o.text.trim()).join(', ')}`);
    el.value = opt.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val(opt.value).trigger('change');
    }
  }, optionText);
}

async function selectMultiSelect2(page: Page, selectSelector: string, optionText: string) {
  const select = page.locator(selectSelector);
  const optCount = await select.locator('option').count();
  if (optCount > 0) {
    const matched = await select.evaluate((el: HTMLSelectElement, text: string) => {
      const opt = Array.from(el.options).find(
        (o) => o.text.trim().toLowerCase() === text.trim().toLowerCase() || o.text.trim().toLowerCase().includes(text.trim().toLowerCase()),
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
  }
  // Remote AJAX Select2: click the adjacent Select2 container, pick the option, then close via jQuery (never Escape, which triggers QOR unsaved-changes modal)
  const container = select.locator('xpath=following-sibling::span[contains(@class,"select2")]').first();
  await container.scrollIntoViewIfNeeded();
  await container.click();
  const option = page.locator('.select2-results__option', { hasText: optionText }).first();
  await option.waitFor({ state: 'visible' });
  await option.click();
  await select.evaluate((el) => {
    if ((window as any).jQuery) {
      try { (window as any).jQuery(el).select2('close'); } catch {}
    }
  });
}

async function unfocusEditors(page: Page) {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.querySelectorAll('.redactor-focus, .is-focused').forEach((el) => {
      el.classList.remove('redactor-focus', 'is-focused');
    });
  });
}

test.beforeEach(async ({ page }) => {
  await loginPortalAdmin(page);
});

test('1: Catalogues list', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/catalogues`);
  await page.waitForLoadState('networkidle');
  await page.locator('table tbody tr').first().waitFor();
  await fixPortalDates(page.locator('body'));
  await fixPortalIds(page.locator('body'));

  const addBtn = page.locator('a[href="/admin/catalogues/new"]').first();
  await portalShot(page, `${DIR}/catalogues-list`, { highlight: addBtn });
});

test('2: Add Catalogue form', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/catalogues/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.Name"]').waitFor();

  // Fill form without saving (zero DB mutation)
  await page.locator('input[name="QorResource.Name"]').fill('First APIs');
  await page.locator('input[name="QorResource.NameWithSlug"]').fill('first-apis');
  await selectSelect2ByText(page, 'select[name="QorResource.VisibilityEdit"]', 'Private');
  await selectMultiSelect2(page, 'select[name="QorResource.Teams"]', 'Platform Team');
  await unfocusEditors(page);
  await page.waitForTimeout(300);

  await portalShot(page, `${DIR}/add-catalogue`);
});

test('3-6: Add Product tabs (Details, Services, Documentation, Guides)', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/products/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.Name"]').waitFor();

  // Details tab (do not save)
  await page.locator('input[name="QorResource.Name"]').fill('Test product');
  await page.locator('input[name="QorResource.DisplayName"]').fill('Orders API Product');
  const descEditor = page.locator('.redactor-editor:visible, [contenteditable="true"]:visible').first();
  if (await descEditor.count()) {
    await descEditor.click();
    await descEditor.fill('Access customer orders and order management endpoints.');
  }
  await unfocusEditors(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await portalShot(page, `${DIR}/product-details`);

  // Services tab
  await page.locator('button.qor-tabs__tab', { hasText: 'Services' }).click();
  await page.waitForTimeout(500);
  await selectSelect2ByText(page, 'select[name="QorResource.Provider"]', 'Tyk Dashboard');
  await page.waitForTimeout(400);
  await selectSelect2ByText(page, 'select[name="QorResource.AuthType"]', 'Authentication Token');
  await page.waitForTimeout(600);

  // Check Acme Orders API by clicking the checkbox cell in the visible row
  const ordersCell = page.locator('table tbody tr', { hasText: 'Acme Orders API' }).locator('td').first();
  await ordersCell.scrollIntoViewIfNeeded();
  await ordersCell.click();
  await page.waitForTimeout(400);

  // Scroll back to top of Services tab so Provider + Auth + Services table are all visible
  await page.evaluate(() => {
    const content = document.querySelector('.mdl-layout__content') as HTMLElement | null;
    if (content) content.scrollTop = 0;
    window.scrollTo(0, 0);
  });
  await unfocusEditors(page);
  await fixPortalIds(page.locator('body'));
  await portalShot(page, `${DIR}/product-services`);

  // Documentation tab
  await page.locator('button.qor-tabs__tab', { hasText: 'Documentation' }).click();
  await page.waitForTimeout(500);
  // Expand the Acme Orders API specification accordion
  const ordersSpecHeader = page.getByText('Acme Orders API', { exact: false }).filter({ visible: true }).first();
  if (await ordersSpecHeader.count()) {
    await ordersSpecHeader.click();
    await page.waitForTimeout(500);
  }
  const specAlias = page.locator('input[name$=".SpecAlias"]:visible').first();
  if (await specAlias.count()) {
    await specAlias.fill('Acme Orders OpenAPI');
  }
  const uploadRadio = page.locator('input[type="radio"][id$="_OASType_file"]:visible, label:has-text("Upload file"):visible').first();
  if (await uploadRadio.count()) {
    await uploadRadio.click();
    await page.waitForTimeout(300);
  }
  await unfocusEditors(page);
  await page.waitForTimeout(300);
  await portalShot(page, `${DIR}/product-documentation`);

  // "Getting started" guides tab
  await page.locator('button.qor-tabs__tab', { hasText: 'guides' }).click();
  await page.waitForTimeout(500);
  const createGuideBtn = page.getByRole('button', { name: /Create new page/i });
  if (await createGuideBtn.isVisible()) {
    await createGuideBtn.click();
    await page.waitForTimeout(500);
  }
  const guideTitle = page.locator('input[name$=".Title"]:visible').first();
  if (await guideTitle.count()) {
    await guideTitle.fill('Getting started with the Orders API');
  }
  await unfocusEditors(page);
  await page.waitForTimeout(300);
  await portalShot(page, `${DIR}/product-guides`);
});

test('7-8: Add Plan (Details & Plan limits)', async ({ page }) => {
  await page.goto(`${portalEnv.portalUrl}/admin/plans/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="QorResource.Name"]').waitFor();

  // Top details (do not save)
  await page.locator('input[name="QorResource.Name"]').fill('Free tier');
  await page.locator('input[name="QorResource.DisplayName"]').fill('Free Tier');
  const planDesc = page.locator('.redactor-editor:visible, [contenteditable="true"]:visible').first();
  if (await planDesc.count()) {
    await planDesc.click();
    await planDesc.fill('Starter plan with 25 requests per hour and automatic approval.');
  }
  await unfocusEditors(page);
  await page.evaluate(() => {
    const content = document.querySelector('.mdl-layout__content') as HTMLElement | null;
    if (content) content.scrollTop = 0;
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
  await portalShot(page, `${DIR}/plan-details`);

  // Plan limits, Auto approve, and Catalogue
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.locator('input[name="QorResource.Quota"]').fill('25');
  await selectSelect2ByText(page, 'select[name="QorResource.quotaPeriod"]', '1 hour');
  await page.locator('input[name="QorResource.RateLimit"]').fill('3');
  await page.locator('input[name="QorResource.rateLimitPeriod"]').fill('10');
  await page.locator('input[type="checkbox"][name="QorResource.autoApprove"]').check();
  await selectMultiSelect2(page, 'select[name="QorResource.Catalogues"]', 'Private Catalogue');
  await unfocusEditors(page);

  // Scroll cleanly so "Plan limits*" sits cleanly below the top bar with no description toolbar above it
  await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('label, h3, h4, p, div, span'));
    const target = labels.find((el) => (el.textContent ?? '').trim().startsWith('Plan limits'));
    if (target) {
      const container = document.querySelector('.mdl-layout__content') as HTMLElement | null;
      if (container && container.scrollHeight > container.clientHeight) {
        const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
        container.scrollTop = Math.max(0, top - 32);
      } else {
        target.scrollIntoView({ block: 'start' });
        window.scrollBy(0, -90);
      }
    }
  });
  await page.waitForTimeout(400);
  await portalShot(page, `${DIR}/plan-limits`);
});
