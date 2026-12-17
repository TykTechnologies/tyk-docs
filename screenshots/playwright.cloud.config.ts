import { defineConfig } from '@playwright/test';
import { CLOUD_STATE } from './lib/cloud-shot';

// Tyk Cloud is a live production service. No traces, videos or failure screenshots:
// they could record the password or real account data. No retries: each run logs in.
export default defineConfig({
  testDir: './specs/cloud',
  testMatch: '**/*.shot.ts',
  globalSetup: './lib/cloud-global-setup.ts',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    storageState: CLOUD_STATE,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-GB',
    timezoneId: 'UTC',
    colorScheme: 'light',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    actionTimeout: 15_000,
  },
});
