import { defineConfig, devices } from '@playwright/test';

// E2E chạy trên bản build (vite preview) để service worker và offline hoạt động như thật.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    // PW_CHROMIUM_PATH: dùng Chromium có sẵn trên máy khi khác phiên bản Playwright (CI không cần).
    launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined }
  },
  webServer: { command: 'pnpm build && pnpm preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }
  ]
});
