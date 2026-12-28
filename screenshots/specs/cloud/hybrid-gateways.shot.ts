// Screenshots for tyk-cloud/environments-deployments/hybrid-gateways.mdx
// (hybrid-overview is also used by product-stack/tyk-charts/tyk-data-plane-chart.mdx)
import { test } from '@playwright/test';
import { setupCloud, openDeployment, cloudShot, reportGuard } from '../../lib/cloud-shot';

test('add and manage a hybrid data plane configuration', async ({ page }) => {
  await setupCloud(page);
  await openDeployment(page, 'Production Control Plane');
  const add = page.getByRole('link', { name: /Add Hybrid Data Plane/i });
  const section = page.getByRole('heading', { name: 'Cloud data planes' });
  await cloudShot(page, 'tyk-cloud/hybrid/control-plane-hybrid-data-planes', { highlight: add, scrollTo: section });

  await add.click();
  await page.getByText('Group ID', { exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  // Fill in the form. "Save Data Plane Config" is not clicked.
  await page.getByText('Group ID', { exact: true }).locator('xpath=following::input[1]').fill('on-prem-dc3');
  await page.getByText('Select a deployment platform').click();
  await page.getByText('Docker', { exact: false }).last().click();
  await cloudShot(page, 'tyk-cloud/hybrid/hybrid-add-form', { highlight: page.getByRole('button', { name: /Save Data Plane Config/i }) });

  await openDeployment(page, 'on-prem-dc1', 'Production Control Plane');
  const view = page.getByRole('button', { name: /View\/Edit Config/ });
  await view.waitFor();
  await cloudShot(page, 'tyk-cloud/hybrid/hybrid-overview', { highlight: view });

  await view.click();
  const remove = page.getByRole('button', { name: /Remove Data Plane Configs/i });
  await remove.waitFor();
  await page.waitForLoadState('networkidle');
  await cloudShot(page, 'tyk-cloud/hybrid/hybrid-edit-config', { highlight: remove });

  await cloudShot(page, 'tyk-cloud/hybrid/hybrid-instructions', { scrollTo: page.getByText('Step 2: Deploy Tyk Gateway') });

  // Opens the confirmation dialog. The delete button in the dialog is not clicked.
  await remove.click();
  await page.waitForTimeout(800);
  await cloudShot(page, 'tyk-cloud/hybrid/hybrid-remove-confirm');
  await reportGuard(page, __filename);
});
