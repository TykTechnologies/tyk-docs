// Screenshots for tyk-cloud/environments-deployments/managing-gateways.mdx
import { test } from '@playwright/test';
import { setupCloud, openDeployment, cloudShot, reportGuard } from '../../lib/cloud-shot';

test('cloud data plane overview and version settings', async ({ page }) => {
  await setupCloud(page);
  await openDeployment(page, 'Production Data Plane', 'Production Control Plane');
  const edit = page.getByRole('button', { name: /Edit Details/i });
  await edit.waitFor();
  await cloudShot(page, 'tyk-cloud/data-planes/data-plane-overview', { highlight: edit });

  await edit.click();
  const version = page.getByRole('heading', { name: 'Version', exact: true });
  await version.waitFor();
  await page.waitForLoadState('networkidle');
  await cloudShot(page, 'tyk-cloud/data-planes/data-plane-edit-version', { scrollTo: version });
  await reportGuard(page, __filename);
});
