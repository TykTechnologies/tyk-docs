// Screenshots for tyk-cloud/environments-deployments/managing-environments.mdx
import { test } from '@playwright/test';
import { setupCloud, gotoCloud, cloudShot, reportGuard } from '../../lib/cloud-shot';

test('environments list, overview and edit screen', async ({ page }) => {
  await setupCloud(page);
  await gotoCloud(page, '/environments');
  const env = page.getByRole('link', { name: 'Production', exact: true });
  await cloudShot(page, 'tyk-cloud/environments/environments-list', { highlight: env });

  await env.click();
  await page.waitForLoadState('networkidle');
  const edit = page.getByRole('button', { name: 'Edit', exact: true });
  await edit.waitFor();
  await cloudShot(page, 'tyk-cloud/environments/environment-overview', { highlight: edit });

  await edit.click();
  await page.getByRole('heading', { name: 'Deleting an environment' }).waitFor();
  await page.waitForLoadState('networkidle');
  await cloudShot(page, 'tyk-cloud/environments/environment-edit');
  await reportGuard(page, __filename);
});
