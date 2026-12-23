// Logs in to Tyk Cloud once per run and saves the session for the specs. The credentials
// come from TYK_CLOUD_EMAIL and TYK_CLOUD_PASSWORD. The session file is in the temp folder
// of the machine or container, never in the repository.
import { chromium } from '@playwright/test';
import * as fs from 'fs';
import { OUT_DIR } from './shot';
import { cloudEnv, CLOUD_STATE, installGuard } from './cloud-shot';

export default async function cloudGlobalSetup() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const email = process.env.TYK_CLOUD_EMAIL;
  const password = process.env.TYK_CLOUD_PASSWORD;
  if (!email || !password) throw new Error('Set TYK_CLOUD_EMAIL and TYK_CLOUD_PASSWORD');

  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  let loggingIn = false;
  await installGuard(ctx, () => loggingIn);
  const page = await ctx.newPage();
  await page.goto(`${cloudEnv.url}/login`);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  loggingIn = true;
  const login = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/login');
  await page.locator('button[type="submit"]').click();
  const res = await login;
  loggingIn = false;
  // Stop at once on failure, MFA or any other extra step. Do not retry: the account could lock.
  if (!res.ok()) throw new Error(`Tyk Cloud login failed (HTTP ${res.status()}). Not retrying.`);
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 }).catch(() => {
    throw new Error('Tyk Cloud login needs an extra step (MFA, CAPTCHA or verification). Not retrying.');
  });
  await ctx.storageState({ path: CLOUD_STATE });
  await browser.close();
}
