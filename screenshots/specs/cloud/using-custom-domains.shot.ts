// Screenshot for tyk-cloud/using-custom-domains.mdx
import { test } from '@playwright/test';
import { setupCloud, openDeployment, cloudShot, reportGuard } from '../../lib/cloud-shot';

test('custom domain on a cloud data plane', async ({ page }) => {
  await setupCloud(page);
  await openDeployment(page, 'Production Data Plane', 'Production Control Plane');
  await page.getByRole('button', { name: /Edit Details/i }).click();
  const heading = page.getByRole('heading', { name: 'Custom Domains', exact: true });
  await heading.waitFor();
  await page.waitForLoadState('networkidle');
  // Fill in the field. The form is not saved.
  const field = page.getByText('Custom Domains (optional)').locator('xpath=following::input[1]');
  await field.fill('edge.example.com');
  await field.press('Enter');
  const domain = page.getByText('edge.example.com', { exact: true });
  await cloudShot(page, 'tyk-cloud/custom-domains/data-plane-custom-domain', { highlight: domain, scrollTo: heading });
  await reportGuard(page, __filename);
});
