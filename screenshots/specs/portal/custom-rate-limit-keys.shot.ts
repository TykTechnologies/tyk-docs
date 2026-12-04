// Probe for configuring-custom-rate-limit-keys.mdx
import { test } from '@playwright/test';
import * as net from 'node:net';
import { portalEnv, portalAdmin } from '../../lib/portal-env';
import { loginPortalAdmin } from '../../lib/portal-shot';

const DIR = 'portal/rate-limit-keys';

async function startDashboardLocalForward(): Promise<{ url: string; close: () => Promise<void> }> {
  const parsed = new URL(portalEnv.dashboardUrl);
  if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
    return { url: portalEnv.dashboardUrl, close: async () => {} };
  }
  const targetHost = parsed.hostname;
  const targetPort = Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80));

  const server = net.createServer((clientSocket) => {
    const upstream = net.connect({ host: targetHost, port: targetPort });
    clientSocket.pipe(upstream);
    upstream.pipe(clientSocket);
    clientSocket.on('error', () => upstream.destroy());
    upstream.on('error', () => clientSocket.destroy());
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as net.AddressInfo;
  return {
    url: `${parsed.protocol}//localhost:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('probe plan advanced settings', async ({ page }) => {
  await loginPortalAdmin(page);
  await page.goto(`${portalEnv.portalUrl}/admin/plans`);
  await page.waitForLoadState('networkidle');
  await page.getByText('Acme Standard Plan').first().click();
  await page.waitForLoadState('networkidle');

  const advBtn = page.getByText(/Advanced settings/i).first();
  await advBtn.scrollIntoViewIfNeeded();
  await advBtn.click();
  await page.waitForTimeout(400);

  const inputs = await page.locator('input:visible, button:visible').evaluateAll((els) =>
    els.map((e) => ({
      tag: e.tagName,
      type: e.getAttribute('type'),
      name: e.getAttribute('name'),
      placeholder: e.getAttribute('placeholder'),
      cls: e.className,
      text: (e.textContent || '').trim().slice(0, 40),
    })),
  );
  console.log('PLAN INPUTS:', JSON.stringify(inputs.slice(-20), null, 2));

  // Scroll the advanced settings card into view
  const card = advBtn.locator('xpath=ancestor::div[contains(@class,"card") or contains(@class,"accordion") or contains(@class,"qor")]').first();
  console.log('CARD COUNT:', await card.count());
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*')).filter(
      (e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY !== 'visible',
    );
    console.log('SCROLLABLE:', els.map((e) => e.tagName + '.' + e.className));
  });
  await page.locator('text=Metadata key').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `.out/${DIR}/probe-plan-adv.png` });
});

test('probe dashboard key metadata', async ({ page }) => {
  const fwd = await startDashboardLocalForward();
  try {
    console.log('DASH FWD URL:', fwd.url);
    await page.goto(`${fwd.url}/`);
    await page.fill('input[name="username"]', portalAdmin.email);
    await page.fill('input[name="password"]', portalAdmin.password);
    await page.click('button[type="submit"]');
    await page.locator('a.sidebar-nav-link').first().waitFor({ state: 'attached', timeout: 20000 });
    console.log('DASH LOGGED IN:', page.url());

    await page.goto(`${fwd.url}/keys`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    console.log('KEYS TEXT:', (await page.locator('body').innerText()).slice(0, 1500));
    await page.screenshot({ path: `.out/${DIR}/probe-keys-list.png` });

    // Click first key row
    const firstRow = page.locator('.tyk-table tbody tr, table tbody tr').first();
    if (await firstRow.count()) {
      await firstRow.locator('a').first().click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      console.log('KEY DETAIL URL:', page.url());
      console.log('KEY TABS:', await page.locator('a, button, li').filter({ hasText: /Configuration|Access Rights|Metadata/i }).allInnerTexts());

      // Click Configurations tab
      const confTab = page.getByText(/Configurations/i).first();
      if (await confTab.count()) {
        await confTab.click();
        await page.waitForTimeout(1000);
      }
      console.log('KEY CONFIG TEXT:', (await page.locator('body').innerText()).slice(0, 2000));
      await page.screenshot({ path: `.out/${DIR}/probe-key-config.png` });

      const metaHeading = page.getByText('Metadata', { exact: true }).first();
      if (await metaHeading.count()) {
        await metaHeading.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `.out/${DIR}/probe-key-metadata.png` });
      }
    }
  } finally {
    await fwd.close();
  }
});
