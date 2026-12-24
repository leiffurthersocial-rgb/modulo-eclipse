import { defineConfig, devices } from '@playwright/test';

// Runners have no GPU, so WebGL is drawn on the CPU. Bouts are stepped by hand (?manual) and rarely drawn.
export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  workers: 1,
  // Lets CI deal the tests of one file to several machines
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    // Set PW_CHANNEL=chrome to use an installed Chrome instead of Playwright's Chromium
    channel: process.env.PW_CHANNEL || undefined,
    launchOptions: {
      // Set PW_CHROMIUM to the path of any other Chromium
      executablePath: process.env.PW_CHROMIUM || undefined,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 } } },
  ],
});
