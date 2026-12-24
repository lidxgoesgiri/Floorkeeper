import type { Page } from '@playwright/test';

/** Texts that can be seen on the page and are cut off, hang out of the window, or lie on top of another one. */
export const troubles = (page: Page) =>
  page.evaluate(() => {
    const seen: { node: Node; text: string; left: number; right: number; top: number; bottom: number }[] = [];
    const wrong: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || parent.closest('.sr, script, style, title') || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { left, right, top, bottom, width, height } of range.getClientRects()) {
        if (width < 1) continue;
        // A line of text is higher than its letters: a fifth above and a fifth below them is empty.
        const line = { node, text, left, right, top: top + height / 5, bottom: bottom - height / 5 };
        if (left < -1 || right > document.documentElement.clientWidth + 1) wrong.push(`out of the window: ${text}`);
        for (let box: Element | null = parent; box && box !== document.body; box = box.parentElement) {
          const { overflowX, overflowY } = getComputedStyle(box);
          const edge = box.getBoundingClientRect();
          if (overflowX !== 'visible' && (left < edge.left - 1 || right > edge.right + 1)) wrong.push(`cut off at a side: ${text}`);
          if (overflowY !== 'visible' && (line.top < edge.top - 1 || line.bottom > edge.bottom + 1)) wrong.push(`cut off above or below: ${text}`);
        }
        for (const other of seen) {
          if (other.node === node) continue;
          const [wide, high] = [Math.min(right, other.right) - Math.max(left, other.left), Math.min(line.bottom, other.bottom) - Math.max(line.top, other.top)];
          if (wide > 1 && high > 1) wrong.push(`on top of each other: ${other.text} / ${text}`);
        }
        seen.push(line);
      }
    }
    return [...new Set(wrong)];
  });
