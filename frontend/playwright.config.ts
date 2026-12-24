import { defineConfig } from '@playwright/test';

const PORT = 3140;

/** The tests of the page read the exported files, so they need no network. They run in the Chrome that is installed. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome' },
  projects: [
    { name: 'unit', testDir: 'tests/unit' },
    { name: 'page', testDir: 'tests/page' },
  ],
  webServer: {
    command: `node tests/serve.ts ${PORT}`,
    port: PORT,
    reuseExistingServer: true,
  },
});
