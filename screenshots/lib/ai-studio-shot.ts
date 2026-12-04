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
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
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
