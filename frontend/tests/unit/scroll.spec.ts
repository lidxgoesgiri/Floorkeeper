import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { clock, HELD, scene } from '@/lib/scroll';

const weights = Array.from({ length: 200 }, (_, i) => 1 + 9 * Math.exp(-(((i - 120) / 10) ** 2)));

test('a clock finds the time that belongs to a place, and the place that belongs to a time', () => {
  const { placeOf, timeAt } = clock(weights, 20, 0.05, 0.1);
  for (let time = 20; time < 199; time++) expect(timeAt(placeOf(time))).toBeCloseTo(time, 6);
  expect(timeAt(0)).toBe(20);
  expect(timeAt(0.05)).toBe(20);
  expect(timeAt(0.9)).toBe(199);
  expect(timeAt(1)).toBe(199);
  expect(placeOf(199)).toBe(1);
});

test('time runs slower where the clock is heavier', () => {
  const { placeOf } = clock(weights, 0, 0, 0);
  const around = (time: number) => placeOf(time + 1) - placeOf(time);
  expect(around(120) / around(20)).toBeCloseTo(10, 0);
});

test('the stylesheets hold a scene when the script does', () => {
  const queries = ['app/', 'sections/'].flatMap((path) => {
    const folder = new URL(`../../${path}`, import.meta.url);
    const sheets = readdirSync(folder).filter((file) => file.endsWith('.css'));
    return sheets.flatMap((file) => Array.from(readFileSync(new URL(file, folder), 'utf8').matchAll(/@media (.*scripting: enabled.*) \{/g), ([, query]) => query));
  });
  expect(queries).toEqual([HELD, HELD, HELD]);
});

test.describe('a scene', () => {
  const frames: FrameRequestCallback[] = [];
  const window = new EventTarget();
  const real = Object.fromEntries(['addEventListener', 'matchMedia', 'requestAnimationFrame'].map((name) => [name, Reflect.get(globalThis, name)]));
  const next = () => frames.splice(0).forEach((draw) => draw(performance.now()));

  test.beforeEach(() =>
    void Object.assign(globalThis, {
      addEventListener: window.addEventListener.bind(window),
      matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
      requestAnimationFrame: (draw: FrameRequestCallback) => frames.push(draw),
    }),
  );
  test.afterEach(() => void Object.assign(globalThis, real));

  test('settles where the page is, shows its end when it is out of sight, and leaves nothing behind', () => {
    const shown: [number, boolean][] = [];
    const life = new AbortController();
    let place: number | null = 0.2;
    scene(() => place, (at, rest) => shown.push([at, rest]), life.signal);

    next();
    expect(shown).toEqual([[0.2, true]]); // the first time there is nothing to come from

    place = 0.8;
    window.dispatchEvent(new Event('scroll'));
    for (let i = 0; i < 200 && frames.length; i++) next();
    const way = shown.slice(1).map(([at]) => at);
    expect(way.length).toBeGreaterThan(3);
    expect(way).toEqual(way.toSorted((a, b) => a - b));
    expect(shown.at(-1)).toEqual([0.8, true]);
    expect(shown.filter(([, rest]) => rest)).toHaveLength(2);

    place = null;
    window.dispatchEvent(new Event('scroll'));
    next();
    expect(shown.at(-1)).toEqual([1, true]);

    life.abort();
    place = 0.5;
    for (const type of ['scroll', 'resize']) window.dispatchEvent(new Event(type));
    expect(frames).toHaveLength(0);
  });
});
