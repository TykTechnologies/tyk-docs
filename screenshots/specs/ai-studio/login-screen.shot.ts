// Screenshot for ai-management/ai-studio/configuration.mdx (login screen)
import { test } from '@playwright/test';
import { studioEnv, studioShot } from '../../lib/ai-studio-shot';

test('login screen', async ({ page }) => {
  await page.goto(`${studioEnv.url}/login`);
  await page.waitForLoadState('networkidle');
  await studioShot(page, 'ai-studio/login-screen');
});
