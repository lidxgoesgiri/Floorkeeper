import { expect, test } from '@playwright/test';

/** Takes away what came after the oldest browsers of the `browserslist` in package.json, as far as a script can see it. */
function age() {
  const drop = (from: object | undefined, ...names: string[]) => {
    for (const name of names) if (from) delete (from as Record<string, unknown>)[name];
  };
  const w = window as unknown as Record<string, { prototype: object } & object>;
  drop(w.Iterator?.prototype, 'map', 'filter', 'take', 'drop', 'flatMap', 'reduce', 'toArray', 'forEach', 'some', 'every', 'find');
  drop(w, 'Iterator', 'requestIdleCallback', 'cancelIdleCallback', 'ViewTimeline', 'ScrollTimeline', 'navigation', 'scheduler', 'onscrollend');
  drop(w.Object, 'groupBy');
  drop(w.Map, 'groupBy');
  drop(w.Promise, 'withResolvers', 'try');
  drop(w.Array, 'fromAsync');
  drop(w.Set!.prototype, 'union', 'intersection', 'difference', 'symmetricDifference', 'isSubsetOf', 'isSupersetOf', 'isDisjointFrom');
  drop(w.String!.prototype, 'isWellFormed', 'toWellFormed');
  drop(w.URL, 'canParse', 'parse');
  drop(w.AbortSignal, 'any');
  drop(w.PointerEvent!.prototype, 'getCoalescedEvents', 'getPredictedEvents');
  drop(w.Document!.prototype, 'startViewTransition');
  drop(w.Element!.prototype, 'checkVisibility', 'moveBefore', ...Object.getOwnPropertyNames(w.Element!.prototype).filter((name) => /^(aria[A-Z]|role$)/.test(name)));
  addEventListener('scrollend', (event) => event.stopImmediatePropagation(), true);
}

test('the page works in the oldest browsers it promises to work in', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(age);
  await page.goto('/');
  await expect(page.locator('.replay')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.wall')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.locator('.sheet').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Straight down' }).click();
  await expect(page.locator('.chip[aria-pressed="true"]')).toHaveText('Straight down');
  await expect(page.locator('.crash')).toHaveAttribute('data-kept', 'sold');
  await expect(page.locator('.replay .time')).toHaveValue(/\d+/);
  expect(errors).toEqual([]);
});

test('a scene that fails leaves its picture standing and all others working', async ({ page }) => {
  await page.addInitScript(() => delete (window as Partial<Window & typeof globalThis>).ResizeObserver);
  await page.goto('/');
  await expect(page.locator('.replay .plot')).toBeVisible({ timeout: 4_000 });
  await expect(page.locator('.replay .time')).toHaveValue(await page.locator('.replay .time').getAttribute('max').then(String));
  const treasury = page.getByRole('slider', { name: 'A year of a payroll treasury in ether' });
  await treasury.focus(); // which brings the page to the beginning of the year
  await expect(treasury).toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.press('ArrowRight');
  await expect(treasury).toHaveAttribute('aria-valuenow', '1');
});
