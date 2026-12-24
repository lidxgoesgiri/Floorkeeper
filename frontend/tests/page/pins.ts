import type { Page } from '@playwright/test';

/** Where the page is in the scene of a section, from 0 to 1. */
export const placeIn = (page: Page, section: string) =>
  page.evaluate((section) => {
    const [track, pin] = ['.track', '.pin'].map((name) => document.querySelector(`${section} ${name}`)!.getBoundingClientRect()) as [DOMRect, DOMRect];
    return (pin.top - track.top) / (track.height - pin.height);
  }, section);

/** Scrolls the page to a place in the scene of a section, and tells the exact place at which it stands then. */
export async function hold(page: Page, section: string, place: number) {
  await page.waitForSelector('.replay[data-ready]'); // all scenes begin together
  await page.evaluate(
    async ([section, place]) => {
      const [track, pin] = ['.track', '.pin'].map((name) => document.querySelector(`${section} ${name}`)!.getBoundingClientRect()) as [DOMRect, DOMRect];
      window.scrollTo({ top: scrollY + track.top + pin.height - innerHeight + place * (track.height - pin.height), behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    },
    [section, place] as const,
  );
  return placeIn(page, section);
}
