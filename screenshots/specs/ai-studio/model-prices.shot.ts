// Screenshot for ai-management/ai-studio/model-prices.mdx
import { test } from '@playwright/test';
import { studioEnv, ensureStudioAdmin, studioShot } from '../../lib/ai-studio-shot';

test('add model price form (filled, not saved)', async ({ page }) => {
  await ensureStudioAdmin(page);
  await page.goto(`${studioEnv.url}/admin/model-prices/new`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="model_name"]').fill('gpt-4o');
  await page.locator('.MuiSelect-select').first().click();
  await page.getByRole('option', { name: 'OpenAI' }).first().click();
  await page.locator('input[name="cpit_million"]').fill('2.5');
  await page.locator('input[name="cpt_million"]').fill('10');
  await page.waitForTimeout(300);
  await studioShot(page, 'ai-studio/model-price-config');

});
