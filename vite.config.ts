/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import pkg from './package.json' with { type: 'json' };
// Cùng bộ header với nginx (deploy/nginx.conf) để e2e chạy dưới đúng CSP production.
import securityHeaders from './security-headers.json' with { type: 'json' };

// Source map chỉ tạo khi có token Sentry lúc build: upload lên Sentry rồi xoá khỏi dist (không phục vụ công khai).
const sentryUpload = !!(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT);

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __SENTRY_DEBUG__: false },
  build: { sourcemap: sentryUpload ? 'hidden' : false },
  plugins: [
    preact(),
    VitePWA({
      // Không tự tải lại khi có bản mới (đang đọc dở): hiện nút Cập nhật (src/core/pwa/update.ts).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Rivo',
        short_name: 'Rivo',
        description: 'Mọi nguồn tin, một dòng đọc — RSS reader',
        lang: 'vi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f5f4f0',
        theme_color: '#0f766e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Chỉ precache font cho tiếng Việt/Anh; bộ ký tự khác tải khi cần (ADR-013).
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext}-*.woff2'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true
      }
    }),
    sentryUpload &&
      sentryVitePlugin({
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        url: process.env.SENTRY_URL,
        telemetry: false,
        release: { name: `rivo@${pkg.version}` },
        sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] }
      })
  ],
  preview: {
    headers: securityHeaders,
    // E2E đồng bộ: PocketBase chạy cục bộ, đi qua cùng origin để CSP connect-src 'self' cho phép.
    proxy: process.env.E2E_PB_PORT ? { '/pb': { target: `http://127.0.0.1:${process.env.E2E_PB_PORT}`, rewrite: (p) => p.replace(/^\/pb/, '') } } : undefined
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.{ts,tsx}', 'deploy/**/*.test.ts']
  }
});
