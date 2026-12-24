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

/** The same at every `step` of a range input: each trouble with the first value at which it shows. */
export async function troublesOnTheWay(page: Page, selector: string, slider: string, step: number) {
  await page.addStyleTag({ content: '* { transition: none !important }' });
  return page.evaluate(`(() => {
    const look = ${look};
    const slider = document.querySelector(${JSON.stringify(slider)});
    const found = new Map();
    for (let at = 0; at <= Number(slider.max); at += ${step}) {
      slider.value = at;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      for (const trouble of look(${JSON.stringify(selector)})) if (!found.has(trouble)) found.set(trouble, at);
    }
    return [...found].map(([trouble, at]) => trouble + ', first at ' + at);
  })()`);
}
