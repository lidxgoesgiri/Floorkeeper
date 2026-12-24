import { expect, test, type Page } from '@playwright/test';
import { commands } from '@/lib/commands';
import { rest } from './texts';

const row = (page: Page, n: number) => page.locator('.commands li').nth(n);
const button = (page: Page, n: number) => page.getByRole('button', { name: `Copy the command: ${commands[n]!.title}` });

/** Puts the top of a command at a share of the height of the window. */
async function put(page: Page, n: number, share: number) {
  await row(page, n).evaluate((node, share) => window.scrollTo({ top: scrollY + node.getBoundingClientRect().top - share * innerHeight, behavior: 'instant' }), share);
  await rest(page, '.commands');
}

test('a command is typed as it comes up, and is whole all the time for whoever reads or copies it', async ({ page }) => {
  await page.goto('/');
  const [code, typed] = [row(page, 1).locator('code'), row(page, 1).locator('.typed')];
  const height = (await code.boundingBox())!.height;
  const lengths = [];
  for (const share of [0.97, 0.9, 0.82, 0.6]) {
    await put(page, 1, share);
    lengths.push((await typed.textContent())!.length);
    expect(await code.evaluate((node) => (node as HTMLElement).innerText)).toBe(commands[1]!.code);
    expect((await code.boundingBox())!.height).toBe(height);
  }
  expect(lengths).toEqual([...new Set(lengths)].toSorted((a, b) => a - b));
  expect(lengths.at(-1)).toBe(commands[1]!.code.length);
  await expect(row(page, 1)).toHaveAttribute('data-typing', 'false');
});

// The clipboard of the computer stays as it is: the page gets another one.
for (const allowed of [true, false])
  test(`the button ${allowed ? 'copies a whole command, even while it is typed' : 'selects a command that the browser does not let it copy'}`, async ({ page }) => {
    await page.addInitScript((allowed) => {
      const writeText = async (text: string) => {
        if (!allowed) throw new DOMException('not allowed', 'NotAllowedError');
        Object.assign(window, { copied: text });
      };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText } });
    }, allowed);
    await page.goto('/');
    await put(page, 0, 0.85);
    await expect(row(page, 0)).toHaveAttribute('data-typing', 'true');
    await button(page, 0).click();
    await expect(button(page, 0)).toHaveText(allowed ? 'Copied' : 'Selected');
    await expect(page.locator('.run').getByRole('status')).toHaveText(`${allowed ? 'Copied' : 'Selected'}: ${commands[0]!.title}`);
    const got = await page.evaluate((allowed) => (allowed ? Reflect.get(window, 'copied') : getSelection()!.toString()), allowed);
    expect(got).toBe(commands[0]!.code);
    await expect(button(page, 0)).toHaveText('Copy', { timeout: 3_000 });
  });
