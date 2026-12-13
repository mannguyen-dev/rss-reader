import { defineConfig, devices } from '@playwright/test';

const PB = !!process.env.PB_BIN;
const PB_PORT = process.env.E2E_PB_PORT || '8099';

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
  // PB_BIN (binary PocketBase) có thì chạy thêm server đồng bộ thật cho e2e/sync.spec.ts.
  webServer: [
    ...(PB ? [{ command: 'node e2e/pb-server.mjs', url: `http://127.0.0.1:${PB_PORT}/api/health`, reuseExistingServer: false, timeout: 60_000 }] : []),
    {
      command: 'pnpm build && pnpm preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI, timeout: 120_000,
      env: PB ? { VITE_PB_URL: 'http://localhost:4173/pb', E2E_PB_PORT: PB_PORT } : {}
    }
  ],
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }
  ]
});
