import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.e2e.mjs',
  outputDir: '.risultati/prove',
  globalSetup: './build.mjs',
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: 'list',
  use: { locale: 'it-IT', colorScheme: 'light' },
});
