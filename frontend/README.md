# Floorkeeper page

One page that shows what the strategies did: a year of a loan, a crash you draw yourself, what happens at a single check, 687 loans, the costs, and a year of wages. It is exported to static files and asks no server for anything.

Needs [Node.js](https://nodejs.org) 22.18 or later.

```sh
cd frontend
npm ci
npm run build
node tests/serve.ts 3000
```

The page is then at `http://localhost:3000` and its files in `out/`. The build downloads the font, Special Gothic, from Google Fonts and puts it into `out/`. `npm run dev` starts the page with live reload instead.

## Tests

```sh
npm run typecheck
npm run build
npm test
```

The tests of the page open the exported files, so build first. They run in the Google Chrome that is installed. `npx playwright test --project=unit` runs only those that need no browser.

## Publishing

The page is at <https://floorkeeper.vercel.app>. In this folder, `vercel deploy --prod` builds and publishes it again. Only the files that `.vercelignore` allows are uploaded; `vercel deploy --dry` lists them and uploads nothing.

## Folders

| Folder | What it holds |
|---|---|
| `data/` | the numbers of the page, written by [`Floorkeeper.Site`](../backend/README.md#numbers-of-the-page) from the committed results |
| `lib/` | reading those numbers, the formula of the guard, the scroll engine |
| `drawing/` | every drawing as a pure function: a moment goes in, the attributes of its parts come out |
| `scenes/` | what moves a drawing: the scroll, a hand, a key, the clock |
| `sections/` | markup and styles, one pair of files for each part of the page |

The server draws every picture at its end, so the page is complete without JavaScript. In a window lower than 540 pixels, and for visitors who ask for less motion, nothing is held in place while they scroll. On paper every scene stands at its end.

The formula in `lib/guard.ts` is the one of the strategy, written a second time. `tests/unit/guard.spec.ts` compares it with what the Engine held at every check of the committed run.
