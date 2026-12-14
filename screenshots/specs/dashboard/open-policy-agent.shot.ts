// Screenshots for platform-management/open-policy-agent.mdx
import { test, Page } from '@playwright/test';
import { env } from '../../lib/env';
import { login, shot } from '../../lib/shot';
import { hideEditorScrollbars } from '../../lib/designer';
import { GLOBEX_PREFIX, globexUserGroups } from '../../lib/seed';

const DIR = 'dashboard/opa';

// Sample default Dashboard OPA ruleset (matches schemas/dashboard.rego).
const DEFAULT_OPA_RULES = `# Default OPA rules

package dashboard_users

default request_intent = "write"

request_intent = "read" { input.request.method == "GET" }
request_intent = "read" { input.request.method == "HEAD" }
request_intent = "delete" { input.request.method == "DELETE" }

# Set of rules to define which permission is required for a given request intent.
# read intent requires, at a minimum, the "read" permission

intent_match("read", "read")
intent_match("read", "write")
intent_match("read", "admin")

# write intent requires either the "write" or "admin" permission

intent_match("write", "write")
intent_match("write", "admin")

# delete intent requires either the "write" or "admin" permission

intent_match("delete", "write")
intent_match("delete", "admin")

# Helper to check if the user has "admin" permissions

default is_admin = false
is_admin {
\tinput.user.user_permissions["IsAdmin"] == "admin"
}

# Check if the request path matches any of the known permissions.
# input.permissions is an object passed from the Tyk Dashboard containing mapping
# between user permissions ("read", "write" and "deny") and the endpoint associated
# with the permission.
request_permission[role] {
\tperm := input.permissions[_]
\tregex.match(perm.rx, input.request.path)
\trole := perm.permission
}

# --------- Start "deny" rules -----------

default allow = false
allow { count(deny) == 0 }

deny["User is not active"] {
\tnot input.user.active
}
`;

// Enables OPA and optional Additional Permissions in the Dashboard HTML shell
// and stubs GET /api/org/opa so screenshots are deterministic with zero mutations.
async function stubOpa(page: Page, additionalPermissions: Record<string, string> = {}) {
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    if (req.method() === 'GET' && url.includes('/api/org/opa')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          open_policy: {
            enabled: true,
            debug: false,
            enable_api: true,
            rules: DEFAULT_OPA_RULES,
          },
        }),
      });
    }
    if (req.method() === 'GET' && req.resourceType() === 'document' && url.startsWith(env.dashboardUrl)) {
      const response = await route.fetch();
      const contentType = response.headers()['content-type'] ?? '';
      if (contentType.includes('text/html')) {
        let html = await response.text();
        html = html.replace(
          /var OpenPolicy = \{[^}]*\};/,
          'var OpenPolicy = {"enabled":true,"debug":false,"enable_api":true};',
        );
        if (Object.keys(additionalPermissions).length > 0) {
          html = html.replace(
            /var AdditionalPermissions = \{[^}]*\};/,
            `var AdditionalPermissions = ${JSON.stringify(additionalPermissions)};`,
          );
        }
        const headers = { ...response.headers() };
        delete headers['content-length'];
        return route.fulfill({ status: response.status(), headers, body: html });
      }
      return route.fulfill({ response });
    }
    return route.continue();
  });
}

async function hideMonacoNoise(page: Page) {
  await hideEditorScrollbars(page);
  await page.addStyleTag({
    content: '.monaco-editor .minimap, .monaco-editor .scrollbar .slider { visibility: hidden !important; }',
  });
}

test('OPA Rules page in Dashboard', async ({ page }) => {
  await login(page);
  await stubOpa(page);
  await page.goto(env.dashboardUrl + '/opa');

  await page.locator('.monaco-editor .view-lines').waitFor();
  await page.waitForTimeout(800);

  // Scroll the sidebar so System management > OPA Rules is visible.
  const opaNav = page.locator('a.sidebar-nav-link[href="/opa"]');
  await opaNav.waitFor({ state: 'attached' });
  await opaNav.scrollIntoViewIfNeeded();

  await hideMonacoNoise(page);
  await shot(page, `${DIR}/opa-rules`, { highlight: opaNav, inset: true });
});

test('OPA floating Developer Tools panel', async ({ page }) => {
  await login(page);
  await stubOpa(page);
  await page.goto(env.dashboardUrl + '/user-groups');
  await page.locator('.tyk-table tbody tr', { hasText: globexUserGroups[0].name }).waitFor();
  await page.locator('.tyk-table tbody tr').evaluateAll((trs, prefix) => {
    const name = (tr: Element) => (tr as HTMLElement).innerText.trim();
    for (const tr of trs) if (!name(tr).startsWith(prefix)) (tr as HTMLElement).style.display = 'none';
    const tbody = trs[0].parentElement!;
    [...trs].sort((a, b) => name(a).localeCompare(name(b))).forEach((tr) => tbody.appendChild(tr));
  }, GLOBEX_PREFIX);
  await page.waitForTimeout(400);

  // Open Developer Tools floating OPA panel via Ctrl+Shift+D.
  await page.keyboard.press('Control+Shift+D');
  await page.locator('.monaco-editor .view-lines').waitFor();
  await page.waitForTimeout(800);

  await hideMonacoNoise(page);
  await shot(page, `${DIR}/opa-floating-panel`);
});

test('User permissions table with Additional Permission (API Editor)', async ({ page }) => {
  await login(page);
  await stubOpa(page, { api_editor: 'API Editor' });
  await page.goto(env.dashboardUrl + '/users/add');
  const table = page.locator('table', { has: page.locator('input[name="user_permissions.apis"]') });
  await table.waitFor();

  // Select APIs Write and the custom API Editor permission.
  await page.locator('input[name="user_permissions.apis"]').nth(2).click();
  const apiEditorRow = table.locator('tr', { hasText: 'API Editor' });
  await apiEditorRow.waitFor();
  await apiEditorRow.locator('input[type="radio"]').last().click();

  // Keep the table column header (Permission / Deny / Read / Write) docked right
  // below the fixed page header so column labels remain clear when scrolled to the bottom.
  const barBottom = await page.evaluate(() => {
    const saveBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Save');
    let hdr: HTMLElement | null = saveBtn ?? null;
    while (hdr && getComputedStyle(hdr).position !== 'fixed' && getComputedStyle(hdr).position !== 'sticky') {
      hdr = hdr.parentElement;
    }
    return hdr ? Math.round(hdr.getBoundingClientRect().bottom) : 148;
  });

  // Scroll to the bottom of the permissions table so API Editor is clearly framed.
  await apiEditorRow.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(200);

  // Pin thead th directly beneath the fixed page header bar, auto-correcting for
  // any scroll-container offset so the header lands flush at barBottom.
  await table.evaluate((tbl, targetTop) => {
    const ths = Array.from(tbl.querySelectorAll('thead th')) as HTMLElement[];
    const bg = ths[0] ? getComputedStyle(ths[0]).backgroundColor : '#f0f0f3';
    for (const th of ths) {
      th.style.position = 'sticky';
      th.style.top = `${targetTop}px`;
      th.style.zIndex = '5';
      th.style.backgroundColor = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#f0f0f3';
      th.style.boxShadow = 'inset 0 -1px 0 #d5d7e0';
    }
    const r1 = ths[0].getBoundingClientRect();
    if (r1.top < targetTop - 1) {
      const adjusted = targetTop + Math.round(targetTop - r1.top);
      for (const th of ths) th.style.top = `${adjusted}px`;
    }
  }, barBottom);
  await page.waitForTimeout(200);

  await shot(page, `${DIR}/user-additional-permission`, { highlight: apiEditorRow, inset: true });
});
