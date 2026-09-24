import { defineConfig } from '@playwright/test';
import { E2E_ENV, E2E_PORT } from './tests/e2e/env';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: `http://localhost:${E2E_PORT}`, locale: 'vi-VN', trace: 'retain-on-failure' },
  webServer: {
    command: `node tests/e2e/reset.mjs && npx tsx scripts/seed.ts --demo && npx next dev -p ${E2E_PORT}`,
    url: `http://localhost:${E2E_PORT}/vi`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: E2E_ENV,
  },
});
