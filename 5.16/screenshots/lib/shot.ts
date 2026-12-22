import { Page, Locator } from '@playwright/test';
import * as path from 'path';
import { env, docsUser } from './env';

export const OUT_DIR = path.join(__dirname, '..', '.out');

// CSS that removes things that differ between runs but carry no meaning.
const STABLE_CSS = `
  *, *::before, *::after {
    transition: none !important;
    animation: none !important;
    caret-color: transparent !important;
  }
  .docs-shot-highlight {
    outline: 3px solid #E5157A !important;
    outline-offset: 3px !important;
    border-radius: 6px;
  }
  .docs-shot-highlight-inset {
    outline: 3px solid #E5157A !important;
    outline-offset: -3px !important;
    border-radius: 6px;
  }
`;

export async function login(page: Page) {
  await page.goto(env.dashboardUrl + '/');
  await page.fill('input[name="username"]', docsUser.email_address);
  await page.fill('input[name="password"]', docsUser.password);
  await page.click('button[type="submit"]');
  await page.locator('a.sidebar-nav-link').first().waitFor({ state: 'attached' });
}

export async function stabilise(page: Page) {
  await page.addStyleTag({ content: STABLE_CSS });
  // Hide the version label next to the logo, for example "(5.16.0)".
  // Otherwise every release changes every image. The manifest records the version.
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      if (el.children.length === 0 && /^\(\d+\.\d+\.\d+[\w.-]*\)$/.test((el.textContent ?? '').trim())) {
        (el as HTMLElement).style.visibility = 'hidden';
      }
    }
  });
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

// Replaces text that changes on every fresh stack (IDs, keys) with a fixed value.
export async function replaceText(scope: Locator, from: string | RegExp, to: string) {
  await scope.evaluateAll(
    (els, [src, flags, rep]) => {
      const re = new RegExp(src, flags);
      for (const root of els) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n: Node | null;
        while ((n = walker.nextNode())) {
          if (re.test(n.textContent ?? '')) n.textContent = (n.textContent ?? '').replace(re, rep);
        }
      }
    },
    typeof from === 'string'
      ? [from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g', to]
      : [from.source, from.flags.includes('g') ? from.flags : from.flags + 'g', to],
  );
}

type ShotOptions = {
  highlight?: Locator;
  // Draw the highlight inside the element. Use it when a parent clips the outline.
  inset?: boolean;
};

// Takes one full-viewport screenshot. `name` is the image path under img/,
// without the extension, for example "dashboard/users/users-nav".
export async function shot(page: Page, name: string, opts: ShotOptions = {}) {
  await stabilise(page);
  const cls = opts.inset ? 'docs-shot-highlight-inset' : 'docs-shot-highlight';
  if (opts.highlight) {
    await opts.highlight.scrollIntoViewIfNeeded();
    await opts.highlight.evaluate((el, c) => el.classList.add(c), cls);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, name + '.png'), animations: 'disabled' });
  if (opts.highlight) {
    await opts.highlight.evaluate((el, c) => el.classList.remove(c), cls);
  }
}
