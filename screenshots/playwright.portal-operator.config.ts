import { defineConfig } from '@playwright/test';

// No global setup: the Portal already holds the resources that the Tyk Operator quickstart creates.
export default defineConfig({
  testDir: './specs/portal-operator',
  testMatch: '**/*.shot.ts',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-GB',
    timezoneId: 'UTC',
    colorScheme: 'light',
    actionTimeout: 15_000,
  },
});
