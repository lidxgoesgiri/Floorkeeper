import type { Page } from '@playwright/test';

/** A finger goes down at a point of the window, moves by a distance in steps of about 10 pixels, rests, and leaves. */
export async function swipe(page: Page, [x, y]: readonly [number, number], [right, down]: readonly [number, number]) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: { x: number; y: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  const steps = Math.ceil(Math.hypot(right, down) / 10);
  await send('touchStart', { x, y });
  for (let step = 1; step <= steps; step++) {
    await send('touchMove', { x: x + (right * step) / steps, y: y + (down * step) / steps });
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(100); // so that the page does not run on
  await send('touchEnd');
  await touch.detach();
}
