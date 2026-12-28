// Helpers for the Tyk OAS API Designer. The seeded APIs are in lib/seed.ts.
import { Page, Locator } from '@playwright/test';
import { env } from './env';

// Opens the Endpoints tab of a Tyk OAS API in edit mode. Nothing is saved.
export async function openOasEndpoints(page: Page, apiId: string, endpoint?: { method: string; path: string }) {
  await page.goto(`${env.dashboardUrl}/apis/oas/${apiId}`);
  await page.getByText('Endpoints', { exact: true }).click();
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
  if (endpoint) await selectEndpoint(page, endpoint);
}

export async function selectEndpoint(page: Page, { method, path }: { method: string; path: string }) {
  const row = page
    .locator('li, [role=button], div')
    .filter({ has: page.getByText(path, { exact: true }) })
    .filter({ has: page.getByText(method, { exact: true }) })
    .last();
  await row.click();
  await page.getByText(`${path}`, { exact: true }).first().waitFor();
}

// Opens the Add Middleware screen for the selected endpoint and returns the card.
export async function openMiddlewareList(page: Page, card?: string): Promise<Locator | undefined> {
  await page.getByRole('button', { name: 'Add Middleware' }).first().click();
  await page.getByText('Add Middleware', { exact: false }).first().waitFor();
  if (!card) return undefined;
  const btn = page.getByRole('button', { name: card, exact: true });
  await btn.waitFor();
  return btn;
}

// Selects a middleware on the Add Middleware screen and opens its settings.
export async function addMiddleware(page: Page, card: string) {
  const btn = await openMiddlewareList(page, card);
  await btn!.click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText(`Edit: ${card}`, { exact: false }).waitFor();
}

// The Settings tab of a Tyk OAS API in edit mode, scrolled to a section heading.
export async function openOasSettings(page: Page, apiId: string) {
  await page.goto(`${env.dashboardUrl}/apis/oas/${apiId}`);
  await page.getByText('Edit', { exact: true }).click();
  await page.getByRole('button', { name: 'Save API' }).waitFor();
}

// Types into a field of a React form, so that the form state sees the value.
export async function typeInto(field: Locator, value: string) {
  await field.click();
  await field.fill('');
  await field.pressSequentially(value, { delay: 10 });
  await field.press('Tab');
}

// Scrolls an element to the top of the content area, below the sticky header.
export async function scrollToTop(el: Locator, offset = 200) {
  await el.evaluate((e, off) => {
    let p: HTMLElement | null = e.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    const top = e.getBoundingClientRect().top;
    if (p) p.scrollTop += top - off;
    else window.scrollBy(0, top - off);
  }, offset);
}

// The code editor fades its scrollbars in and out. Hide them, so that two
// captures of the same screen are the same.
export async function hideEditorScrollbars(page: Page) {
  await page.addStyleTag({
    content: '.monaco-editor .scrollbar, .monaco-editor .decorationsOverviewRuler, .monaco-editor .cursors-layer { visibility: hidden !important; }',
  });
}
