// Screenshots for tyk-cloud/environments-deployments/managing-control-planes.mdx
import { test } from '@playwright/test';
import { setupCloud, openDeployment, cloudShot, reportGuard } from '../../lib/cloud-shot';

test('control plane overview and version settings', async ({ page }) => {
  await setupCloud(page);
  await openDeployment(page, 'Production Control Plane');
  const edit = page.getByRole('button', { name: /Edit Details/i });
  await edit.waitFor();
  await cloudShot(page, 'tyk-cloud/control-planes/control-plane-overview', { highlight: edit });

  await edit.click();
  const version = page.getByRole('heading', { name: 'Version', exact: true });
  await version.waitFor();
  await page.waitForLoadState('networkidle');
  // Turn on Auto-upgrade to show the maintenance window. The form is not saved.
  await page.getByText('Auto-upgrade', { exact: true }).locator('xpath=following-sibling::*[1]').click();
  await page.getByText('Schedule the maintenance window').waitFor();
  await cloudShot(page, 'tyk-cloud/control-planes/control-plane-edit-version', { scrollTo: version });
  await reportGuard(page, __filename);
});
