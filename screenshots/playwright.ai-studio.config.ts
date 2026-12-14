import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './specs/ai-studio',
  testMatch: '**/*.shot.ts',
  globalSetup: './lib/ai-studio-global-setup.ts',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-GB',
    timezoneId: 'UTC',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
  },
});
