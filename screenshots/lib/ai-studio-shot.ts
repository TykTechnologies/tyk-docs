import { Page, Locator } from '@playwright/test';
import * as path from 'path';
import { OUT_DIR } from './shot';

export const studioEnv = {
  url: (process.env.AI_STUDIO_URL ?? 'http://localhost:3200').replace(/\/$/, ''),
};

// The first registered user is the Studio administrator.
export const studioAdmin = {
  name: 'Priya Shah',
  email: 'priya.shah@example.com',
  password: 'Docs-screenshots-2026!',
};

const STABLE_CSS = `
  *, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }
  .docs-shot-highlight { outline: 3px solid #E5157A !important; outline-offset: 3px !important; border-radius: 6px; }
  .docs-shot-highlight-inset { outline: 3px solid #E5157A !important; outline-offset: -3px !important; border-radius: 6px; }
`;

async function submitLogin(page: Page) {
  await page.goto(`${studioEnv.url}/login`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[type="email"]').fill(studioAdmin.email);
  await page.locator('input[type="password"]').fill(studioAdmin.password);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  return !/\/(login|register)/.test(new URL(page.url()).pathname);
}

export async function loginStudio(page: Page) {
  if (!(await submitLogin(page))) throw new Error('AI Studio login failed');
  await page.waitForLoadState('networkidle');
}

// Registers the administrator on a fresh stack (the first user is the administrator), then logs in.
export async function ensureStudioAdmin(page: Page) {
  if (await submitLogin(page)) return page.waitForLoadState('networkidle');
  await page.goto(`${studioEnv.url}/register`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[type="text"]').first().fill(studioAdmin.name);
  await page.locator('input[type="email"]').fill(studioAdmin.email);
  await page.locator('input[type="password"]').fill(studioAdmin.password);
  // The Sign up button click is not reliable; Enter submits the form.
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/login/);
  await loginStudio(page);
}

export async function stabiliseStudio(page: Page) {
  await page.addStyleTag({ content: STABLE_CSS });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  // Some pages (the login page) focus a field after they load, which can be after a
  // single blur. Remove focus for 500 ms so the field never shows a focus border.
  await page.evaluate(async () => {
    for (let i = 0; i < 10; i++) {
      (document.activeElement as HTMLElement | null)?.blur();
      await new Promise((r) => setTimeout(r, 50));
    }
  });
}

export async function studioShot(page: Page, name: string, opts: { highlight?: Locator; inset?: boolean } = {}) {
  await stabiliseStudio(page);
  const cls = opts.inset ? 'docs-shot-highlight-inset' : 'docs-shot-highlight';
  if (opts.highlight) {
    await opts.highlight.scrollIntoViewIfNeeded();
    await opts.highlight.evaluate((el, c) => el.classList.add(c), cls);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, name + '.png'), animations: 'disabled' });
  if (opts.highlight) await opts.highlight.evaluate((el, c) => el.classList.remove(c), cls);
}

export const CHAT_ROOM_NAME = 'OpenAI GPT-4o';

export async function ensureOpenAiSecret(page: Page) {
  // A chat session needs a non-empty API key. The value is a placeholder: no model call is made.
  await page.goto(`${studioEnv.url}/admin/secrets/edit/1`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[type="password"]').fill('sk-docs-screenshots-placeholder');
  await page.getByRole('button', { name: /update|save/i }).last().click();
  await page.waitForTimeout(1500);
}

export async function ensureChatRoom(page: Page) {
  await page.goto(`${studioEnv.url}/admin/chats`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  if (await page.getByText(CHAT_ROOM_NAME, { exact: true }).count()) return;
  await page.goto(`${studioEnv.url}/admin/chats/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="name"]').fill(CHAT_ROOM_NAME);
  await page.locator('textarea[name="description"]').fill('General assistant');
  const pick = async (n: number, label: string) => {
    await page.locator('.MuiSelect-select, [role="combobox"]').nth(n).click();
    await page.getByRole('option', { name: label, exact: true }).first().click();
  };
  await pick(0, 'gpt-4o');
  await pick(1, 'OpenAI');
  await pick(2, 'Default');
  await page.keyboard.press('Escape');
  const add = page.getByRole('button', { name: /^add chat$/i }).last();
  await add.scrollIntoViewIfNeeded();
  await add.click();
  await page.waitForURL(/\/admin\/chats$/);
}

