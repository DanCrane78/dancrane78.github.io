// harness config. local routes are served from the repo root (no build step). paper is external and smoke-only.
const { defineConfig, devices } = require('@playwright/test');
const PORT = process.env.PORT || 4173;
module.exports = defineConfig({
  testDir: './e2e', timeout: 60000, retries: process.env.CI ? 1 : 0, outputDir: './out/test-results',
  reporter: [['list'], ['html', { outputFolder: './out/report', open: 'never' }], ['json', { outputFile: process.env.RESULTS || './out/results.json' }]],
  webServer: { command: `python3 -m http.server ${PORT} --directory ..`, url: `http://localhost:${PORT}/beta/`, stdout: 'ignore', stderr: 'ignore', reuseExistingServer: !process.env.CI, timeout: 30000 },
  use: { baseURL: process.env.BASE_URL || `http://localhost:${PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM || undefined, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['iPhone 14'], browserName: 'chromium' } },        // 390x844 emulation (chromium engine; webkit runs in CI)
    { name: 'small-phone', use: { ...devices['iPhone SE'], browserName: 'chromium', viewport: { width: 360, height: 740 } } },
    ...(process.env.WEBKIT ? [{ name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } }] : []),
  ],
});
