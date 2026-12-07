// Helpers that make list screens independent of what other specs seed.
import { Page, Locator } from '@playwright/test';
import { replaceText } from './shot';
import { SEED_PREFIX } from './seed';

// Hides the rows that do not contain `match` (by default, the seed prefix),
// and sorts the other rows by their text.
export async function keepSeedRows(rows: Locator, match: string = SEED_PREFIX) {
  await rows.first().waitFor();
  await rows.evaluateAll((trs, m) => {
    const keep = trs.filter((tr) => (tr as HTMLElement).innerText.includes(m));
    for (const tr of trs) if (!keep.includes(tr)) (tr as HTMLElement).style.display = 'none';
    const parent = trs[0].parentElement!;
    keep.sort((a, b) => (a as HTMLElement).innerText.localeCompare((b as HTMLElement).innerText)).forEach((tr) => parent.appendChild(tr));
  }, match);
}

// Replaces dates such as "30/11/2026 16:26:12" with a fixed date.
export async function fixDates(scope: Locator) {
  await replaceText(scope, /\b\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}\b/, '01/12/2026 09:00:00');
}

// Replaces 24-character object IDs (for example, Policy IDs) with fixed values.
export async function fixObjectIds(scope: Locator) {
  await scope.evaluateAll((els) => {
    const seen = new Map<string, string>();
    for (const root of els) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = walker.nextNode())) {
        n.textContent = (n.textContent ?? '').replace(/\b[0-9a-f]{24}\b|\b[0-9a-f]{12,23}(?=\.\.\.|…)/g, (id) => {
          if (!seen.has(id)) seen.set(id, '64f1c0a2e4b0d1a2b3c4d' + String(100 + seen.size));
          return seen.get(id)!.slice(0, id.length);
        });
      }
    }
  });
}

// The APIs list: keeps the seeded APIs, fixes the dates, and sets the
// Governance Overview counts to match the rows that are shown.
export async function stableApiList(page: Page) {
  const rows = page.locator('.cp-grouped-accordion > .tyk-accordion__item');
  await keepSeedRows(rows);
  await fixDates(page.locator('.cp-grouped-accordion'));
  const shown = await rows.evaluateAll((trs) => trs.filter((t) => (t as HTMLElement).style.display !== 'none').length);
  await page.getByText('Governance Overview').locator('xpath=..').evaluate((card, total) => {
    const values: Record<string, number> = { 'Total APIs': total, Compliant: 0, 'Non-compliant': 0, 'N/A': total };
    const leaves = Array.from(card.querySelectorAll('*')).filter((e) => e.children.length === 0) as HTMLElement[];
    leaves.forEach((el, i) => {
      if (!/^\d+$/.test(el.innerText.trim())) return;
      const label = leaves.slice(i + 1).find((l) => l.innerText.trim() && !/^\d+$/.test(l.innerText.trim()));
      const key = label?.innerText.trim();
      if (key && key in values) el.innerText = String(values[key]);
    });
  }, shown);
}
