// Screenshots for portal/customization/sign-up.mdx and portal/customization/user-model.mdx
import { test, expect, Page } from '@playwright/test';
import { portalEnv } from '../../lib/portal-env';
import {
  loginPortalAdmin,
  portalShot,
  fixPortalDates,
  fixPortalIds,
} from '../../lib/portal-shot';
import { replaceText } from '../../lib/shot';

const DIR = 'portal/custom-attributes';
const ATTR_ID = 'terms-of-use';
const ATTR_LABEL = 'Terms of use';
const ATTR_DESCRIPTION_HTML =
  '<p>I agree to the <a href="https://example.com/developer-agreement">Developer Program Agreement</a> and understand that my personal data will be processed by ACME as described in the <a href="https://example.com/privacy-notice">ACME Privacy Notice</a>.</p>';

async function normalizeBody(page: Page) {
  const body = page.locator('body');
  await fixPortalDates(body);
  // Portal's Custom attributes table formats timestamps with slashes (e.g. "2026/12/01 02:27").
  await replaceText(body, /\b\d{4}\/\d{2}\/\d{2}(?:\s+\d{2}:\d{2}(?::\d{2})?)?\b/, '2026/12/01 09:00');
  await fixPortalIds(body);
}

async function scrollSidebarToCustomAttributes(page: Page) {
  await page.evaluate(() => {
    const sidebar = document.querySelector('.sidebar-body') as HTMLElement | null;
    if (sidebar) sidebar.scrollTop = sidebar.scrollHeight;
    const link = document.querySelector('a[href="/admin/custom_attributes"]') as HTMLElement | null;
    if (link) link.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(150);
}

async function getAdminApiToken(page: Page): Promise<string> {
  await page.goto(`${portalEnv.portalUrl}/admin/admin_profile`);
  await page.waitForLoadState('networkidle');
  const html = await page.content();
  const token = html.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)?.[0];
  if (!token) throw new Error('Could not extract Portal Admin API token from /admin/admin_profile');
  return token;
}

async function findUserModelId(token: string): Promise<number> {
  const res = await fetch(`${portalEnv.portalUrl}/portal-api/extended_attributes`, {
    headers: { Authorization: token },
  });
  if (!res.ok) {
    throw new Error(`Failed to list extended_attributes: ${res.status} ${await res.text()}`);
  }
  const models = await res.json();
  const list = Array.isArray(models) ? models : Array.isArray(models?.data) ? models.data : [];
  const userModel = list.find((m: any) => (m.ModelName ?? m.model_name ?? m.Name ?? m.name) === 'User') ?? list[0];
  const id = userModel?.ID ?? userModel?.id ?? 1;
  return Number(id);
}

async function cleanupTempCustomAttribute(token: string) {
  const modelId = await findUserModelId(token);
  const listRes = await fetch(
    `${portalEnv.portalUrl}/portal-api/extended_attributes/${modelId}/custom-attributes`,
    { headers: { Authorization: token } },
  );
  if (!listRes.ok) {
    throw new Error(`Failed to list custom attributes: ${listRes.status} ${await listRes.text()}`);
  }
  const body = await listRes.json();
  const attrs = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  for (const attr of attrs) {
    const identifier = attr.Identifier ?? attr.identifier;
    const id = attr.ID ?? attr.id;
    if (identifier === ATTR_ID && id !== undefined) {
      const delRes = await fetch(
        `${portalEnv.portalUrl}/portal-api/extended_attributes/${modelId}/custom-attributes/${id}`,
        { method: 'DELETE', headers: { Authorization: token } },
      );
      if (!delRes.ok) {
        throw new Error(`Failed to delete custom attribute ${id}: ${delRes.status} ${await delRes.text()}`);
      }
    }
  }
  // Verify the attribute is completely removed.
  const verifyRes = await fetch(
    `${portalEnv.portalUrl}/portal-api/extended_attributes/${modelId}/custom-attributes`,
    { headers: { Authorization: token } },
  );
  const verifyBody = await verifyRes.json();
  const remaining = Array.isArray(verifyBody) ? verifyBody : Array.isArray(verifyBody?.data) ? verifyBody.data : [];
  const stillThere = remaining.some((a: any) => (a.Identifier ?? a.identifier) === ATTR_ID);
  if (stillThere) {
    throw new Error(`Cleanup verification failed: custom attribute "${ATTR_ID}" still exists.`);
  }
}

async function openUserCustomAttributesSlideout(page: Page) {
  await page.goto(`${portalEnv.portalUrl}/admin/custom_attributes`);
  await page.waitForLoadState('networkidle');
  await page.locator('tbody tr', { hasText: 'User' }).first().waitFor({ state: 'visible' });
  await scrollSidebarToCustomAttributes(page);

  await page.locator('tbody tr', { hasText: 'User' }).first().locator('td').first().click();
  const slideout = page.locator('.qor-slideout.is-shown');
  await slideout.waitFor({ state: 'visible' });
  await slideout.locator('button', { hasText: /Add CustomAttribute/i }).first().waitFor({ state: 'visible' });
  await page.waitForTimeout(400);
  return slideout;
}

async function fillNewCustomAttributeForm(page: Page, slideout: ReturnType<Page['locator']>, behaviour = 'Developers can view and edit the attribute') {
  await slideout.locator('button', { hasText: /Add CustomAttribute/i }).first().click();
  const idInput = slideout.locator('input[name^="QorResource.CustomAttributes["][name$="].Identifier"]:visible').last();
  await idInput.waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  // Extract the fieldset index from input name, e.g. QorResource.CustomAttributes[5].Identifier
  const inputName = (await idInput.getAttribute('name')) ?? '';
  const match = inputName.match(/QorResource\.CustomAttributes\[(\d+)\]\.Identifier/);
  if (!match) throw new Error(`Unexpected Identifier input name: ${inputName}`);
  const prefix = `QorResource.CustomAttributes[${match[1]}]`;

  await slideout.locator(`input[name="${prefix}.Identifier"]`).fill(ATTR_ID);
  await slideout.locator(`input[name="${prefix}.Name"]`).fill(ATTR_LABEL);

  // Fill Redactor rich-text Description editor and sync its backing textarea.
  await slideout.evaluate(
    (el, [textareaName, html]) => {
      const ta = el.querySelector(`textarea[name="${textareaName}"]`) as HTMLTextAreaElement | null;
      if (!ta) return;
      ta.value = html;
      const box = ta.closest('.redactor-box') ?? ta.parentElement;
      const editor = box?.querySelector('.redactor-in, .redactor-editor, [contenteditable="true"]') as HTMLElement | null;
      if (editor) {
        editor.innerHTML = html;
        editor.dispatchEvent(new Event('input', { bubbles: true }));
      }
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    },
    [`${prefix}.Description`, ATTR_DESCRIPTION_HTML],
  );

  // Ensure Type of attribute = Boolean.
  const typeSelect = slideout.locator(`select[name="${prefix}.CustomAttributeType"]`);
  await typeSelect.evaluate((el: HTMLSelectElement) => {
    const opt = Array.from(el.options).find(
      (o) => o.value === 'Boolean' || o.textContent?.trim() === 'Boolean',
    );
    if (!opt) {
      throw new Error(
        `Could not find Boolean option in Type of attribute: ${JSON.stringify(
          Array.from(el.options).map((o) => ({ value: o.value, text: o.textContent?.trim() })),
        )}`,
      );
    }
    el.value = opt.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val(opt.value).trigger('change');
    }
  });

  // Check Required and Show on sign-up form.
  await slideout.locator(`input[type="checkbox"][name="${prefix}.Required"]`).check();
  await slideout.locator(`input[type="checkbox"][name="${prefix}.ShowOnSignUp"]`).check();

  // Select the requested Behaviour option by matching either option value or visible label.
  const behaviourSelect = slideout.locator(`select[name="${prefix}.Behaviour"]`);
  const selectedBehaviourText = await behaviourSelect.evaluate((el: HTMLSelectElement, target: string) => {
    const opt = Array.from(el.options).find(
      (o) => o.value === target || o.textContent?.trim() === target,
    );
    if (!opt) {
      throw new Error(
        `Could not find Behaviour option "${target}": ${JSON.stringify(
          Array.from(el.options).map((o) => ({ value: o.value, text: o.textContent?.trim() })),
        )}`,
      );
    }
    el.value = opt.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if ((window as any).jQuery) {
      (window as any).jQuery(el).val(opt.value).trigger('change');
    }
    const s2 = el.parentElement?.querySelector('.select2-selection__rendered');
    return (s2?.textContent ?? el.selectedOptions[0]?.textContent ?? '').trim();
  }, behaviour);
  expect(selectedBehaviourText).toBe(behaviour);

  await page.waitForTimeout(300);
  return prefix;
}

test.describe.serial('Custom attributes & sign-up form', () => {
  test('1: Navigate to Custom attributes and open User model', async ({ page }) => {
    await loginPortalAdmin(page);
    const token = await getAdminApiToken(page);
    await cleanupTempCustomAttribute(token);

    const slideout = await openUserCustomAttributesSlideout(page);
    await normalizeBody(page);

    const addBtn = slideout.locator('button', { hasText: /Add CustomAttribute/i }).first();
    await portalShot(page, `${DIR}/navigate-to-user-attributes`, {
      highlight: addBtn,
    });
  });

  test('2: Add a new custom attribute to the User model', async ({ page }) => {
    await loginPortalAdmin(page);
    const slideout = await openUserCustomAttributesSlideout(page);
    const prefix = await fillNewCustomAttributeForm(page, slideout, 'Developers can only view the attribute');

    // Trim empty vertical whitespace inside the Redactor editor and form row gaps so all fields
    // from Attribute ID through Behaviour fit cleanly within the 1440x900 slideout without clipping.
    await page.addStyleTag({
      content: `
        .qor-slideout .redactor-in { min-height: 44px !important; padding: 6px 10px !important; }
        .qor-slideout .redactor-toolbar { padding: 2px 6px !important; min-height: 28px !important; }
        .qor-slideout .qor-fieldset { padding: 8px 16px !important; margin-bottom: 0 !important; }
        .qor-slideout .qor-fieldset .tyk-form-control,
        .qor-slideout .qor-fieldset .select2-selection--single {
          height: 34px !important;
          min-height: 34px !important;
          line-height: 32px !important;
        }
        .qor-slideout .qor-fieldset .select2-selection__rendered {
          line-height: 32px !important;
        }
        .qor-slideout .qor-fieldset .qor-field__label,
        .qor-slideout .qor-fieldset label {
          margin-bottom: 2px !important;
          margin-top: 0 !important;
        }
        .qor-slideout .qor-fieldset p {
          margin-top: 2px !important;
          margin-bottom: 2px !important;
          line-height: 1.3 !important;
        }
      `,
    });

    // Clamp excessive vertical gaps on field wrapper divs inside the new attribute fieldset,
    // then scroll so the entire card (Attribute ID through Behaviour) fits below the sticky bar.
    await slideout.evaluate((el, idFieldName) => {
      const idInput = el.querySelector(`input[name="${idFieldName}"]`) as HTMLElement | null;
      const fieldset = idInput?.closest('fieldset, .qor-fieldset') as HTMLElement | null;
      if (fieldset) {
        for (const node of Array.from(fieldset.querySelectorAll<HTMLElement>('div, .qor-field, .qor-form-section-rows, .mdl-cell'))) {
          if (node.closest('.redactor-box') || node.closest('.select2-container')) continue;
          const cs = window.getComputedStyle(node);
          if (parseFloat(cs.marginTop) > 4) node.style.marginTop = '4px';
          if (parseFloat(cs.marginBottom) > 4) node.style.marginBottom = '4px';
          if (parseFloat(cs.paddingTop) > 4) node.style.paddingTop = '4px';
          if (parseFloat(cs.paddingBottom) > 4) node.style.paddingBottom = '4px';
        }
      }
      const body = el.querySelector('.qor-slideout__body') as HTMLElement | null;
      const actionsBar = el.querySelector('.qor-form__actions') as HTMLElement | null;
      if (body && fieldset) {
        const barH = actionsBar ? actionsBar.getBoundingClientRect().height : 70;
        const bodyRect = body.getBoundingClientRect();
        const fsRect = fieldset.getBoundingClientRect();
        body.scrollTop += fsRect.top - bodyRect.top - barH - 6;
      }
    }, `${prefix}.Identifier`);

    await page.waitForTimeout(250);
    await normalizeBody(page);

    // Capture without clicking Save Changes (zero DB mutation).
    await portalShot(page, `${DIR}/add-new-attribute-to-user-model`);
  });

  test('3: Custom attribute displayed on the sign-up form', async ({ page, browser }) => {
    await loginPortalAdmin(page);
    const token = await getAdminApiToken(page);
    await cleanupTempCustomAttribute(token);

    try {
      const slideout = await openUserCustomAttributesSlideout(page);
      await fillNewCustomAttributeForm(page, slideout);

      // Save temporarily so Portal renders the custom attribute on /auth/password/register.
      await Promise.all([
        page.waitForLoadState('networkidle'),
        slideout.locator('button.qor-button--save, button:has-text("Save Changes")').first().click(),
      ]);
      await page.waitForTimeout(500);

      // Open the public registration form in an unauthenticated browser context.
      const anonContext = await browser.newContext({
        ignoreHTTPSErrors: true,
        viewport: { width: 1440, height: 900 },
        locale: 'en-GB',
        timezoneId: 'UTC',
        colorScheme: 'light',
      });
      try {
        const regPage = await anonContext.newPage();
        await regPage.goto(`${portalEnv.portalUrl}/auth/password/register`);
        await regPage.waitForLoadState('networkidle');

        const checkbox = regPage.locator(`input[name="${ATTR_ID}"]`).first();
        await expect(checkbox).toBeVisible({ timeout: 10_000 });

        // Trim slight excess card padding so the full Tyk Developer Portal logo and registration form
        // fit cleanly within the 1440x900 viewport without clipping the logo at the top edge.
        await regPage.addStyleTag({
          content: `
            .logo { height: 48px !important; margin-bottom: 14px !important; }
            .login-form-wrapper { padding: 24px 36px !important; }
            .login-form-title { margin-bottom: 14px !important; }
            .login-form-wrapper .form-group { margin-bottom: 10px !important; }
            .login-form-wrapper .form-group.mb-4 { margin-bottom: 14px !important; }
          `,
        });

        await normalizeBody(regPage);

        const customAttrBlock = checkbox.locator('xpath=ancestor::div[contains(@class,"flex-column")][1]');
        await portalShot(regPage, `${DIR}/custom-attribute-in-the-sign-up-form`, {
          highlight: customAttrBlock,
        });
      } finally {
        await anonContext.close();
      }
    } finally {
      await cleanupTempCustomAttribute(token);
    }
  });
});
