// Screenshot for ai-management/ai-studio/analytics.mdx
import { test } from '@playwright/test';
import { studioEnv, ensureStudioAdmin, ensureOpenAiSecret, ensureChatRoom, studioShot } from '../../lib/ai-studio-shot';

const DAYS = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];

test('analytics dashboard with usage', async ({ page }) => {
  await ensureStudioAdmin(page);
  // Always show the dashboard in the same state: with a chat room, the "first chat room" banner is gone.
  await ensureOpenAiSecret(page);
  await ensureChatRoom(page);
  // The stack has no traffic, so the charts return sample series with fixed dates.
  const series = (values: number[]) => ({ labels: DAYS.map((d) => `${d}T00:00:00Z`), data: values });
  await page.route(/\/api\/v1\/analytics\/unique-users-per-day/, (r) => r.fulfill({ json: series([27, 30, 24, 13, 18, 6, 5, 3]) }));
  await page.route(/\/api\/v1\/analytics\/chat-records-per-day/, (r) => r.fulfill({ json: series([1100, 1200, 870, 285, 520, 610, 455, 150]) }));

  // The setup steps above expand sidebar sections; start from the default sidebar.
  await page.evaluate(() => localStorage.removeItem('drawer_state_admin'));
  await page.goto(`${studioEnv.url}/admin/dash`);
  await page.waitForLoadState('networkidle');
  await page.locator('input[type="date"]').first().fill('2026-11-27');
  await page.locator('input[type="date"]').nth(1).fill('2026-12-04');
  await page.getByRole('button', { name: 'Update' }).click();
  await page.waitForTimeout(1500);
  await studioShot(page, 'ai-studio/analytics-dashboard');
});
