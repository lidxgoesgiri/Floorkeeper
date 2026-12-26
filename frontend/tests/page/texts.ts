import type { Page } from '@playwright/test';

/** Runs in the page: texts in an element that can be seen and are cut off, hang out of the window, or lie on top of another one. */
function look(selector: string) {
  const seen: { node: Node; text: string; left: number; right: number; top: number; bottom: number }[] = [];
  const wrong = new Set<string>();
  const walker = document.createTreeWalker(document.querySelector(selector)!, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement!;
    const text = node.textContent!.trim();
    // A digit that has rolled stands in a column with the nine others.
    if (!text || parent.closest('.sr, script, style, title, .digits b') || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const { left, right, top, bottom, width, height } of range.getClientRects()) {
      if (width < 1) continue;
      // A line of text is higher than its letters: a fifth above and a fifth below them is empty.
      const line = { node, text, left, right, top: top + height / 5, bottom: bottom - height / 5 };
      if (left < -1 || right > document.documentElement.clientWidth + 1) wrong.add(`out of the window: ${text}`);
      for (let box: Element | null = parent; box && box !== document.body; box = box.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(box);
        const edge = box.getBoundingClientRect();
        if (overflowX !== 'visible' && (left < edge.left - 1 || right > edge.right + 1)) wrong.add(`cut off at a side: ${text}`);
        if (overflowY !== 'visible' && (line.top < edge.top - 1 || line.bottom > edge.bottom + 1)) wrong.add(`cut off above or below: ${text}`);
      }
      for (const other of seen) {
        if (other.node === node) continue;
        const [wide, high] = [Math.min(right, other.right) - Math.max(left, other.left), Math.min(line.bottom, other.bottom) - Math.max(line.top, other.top)];
        if (wide > 1 && high > 1) wrong.add(`on top of each other: ${other.text} / ${text}`);
      }
      seen.push(line);
    }
  }
  return [...wrong];
}

export const troubles = (page: Page, selector = 'body') => page.evaluate(look, selector);

/** The same after every step of a story, which runs in the page: each trouble with the first step at which it shows. */
export async function troublesOnTheWay(page: Page, selector: string, story: () => Iterable<string>): Promise<string[]> {
  await page.addStyleTag({ content: '* { transition: none !important }' });
  return page.evaluate(`(() => {
    const look = ${look};
    const found = new Map();
    for (const step of (${story})()) for (const trouble of look(${JSON.stringify(selector)})) if (!found.has(trouble)) found.set(trouble, step);
    return [...found].map(([trouble, step]) => trouble + ', first at ' + step);
  })()`);
}

/** Waits until a drawing stands still. */
export const rest = (page: Page, selector: string) =>
  page.evaluate(async (selector) => {
    const node = document.querySelector(selector)!;
    let seen = '';
    // A scene that settles can show the last sign but one for ten frames.
    for (let still = 0; still < 12; ) {
      await new Promise(requestAnimationFrame);
      still = node.outerHTML === seen ? still + 1 : 0;
      seen = node.outerHTML;
    }
  }, selector);

/** What a number of rolling digits looks like: the digit that stands in the middle of each cell. */
export const face = (page: Page, selector: string) =>
  page.locator(`${selector} .digits > [aria-hidden]`).evaluate((digits) =>
    Array.from(digits.children, (cell) => {
      const { left, right, top, bottom, height } = cell.getBoundingClientRect();
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        const box = range.getBoundingClientRect();
        if (Math.abs(box.top + box.bottom - top - bottom) < height / 4 && box.left > left - 2 && box.right < right + 2) return walker.currentNode.textContent;
      }
      return '?';
    }).join(''),
  );
