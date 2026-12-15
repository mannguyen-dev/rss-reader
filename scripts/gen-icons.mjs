// Tạo icon PNG cho manifest từ SVG. Khi đổi logo: sửa src/core/ui/logo.ts, sinh lại 2 file SVG
// (node --experimental-strip-types scripts/gen-logo-svg.mjs), rồi chạy: node scripts/gen-icons.mjs
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const jobs = [
  ['public/icons/favicon.svg', 'public/icons/icon-192.png', 192, true],
  ['public/icons/favicon.svg', 'public/icons/icon-512.png', 512, true],
  ['scripts/icon-maskable.svg', 'public/icons/icon-maskable-512.png', 512, false],
  ['scripts/icon-maskable.svg', 'public/icons/apple-touch-icon.png', 180, false]
];
// PW_CHROMIUM_PATH: dùng Chromium có sẵn trên máy nếu khác phiên bản Playwright.
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage();
for (const [src, out, size, transparent] of jobs) {
  const svg = await readFile(src, 'utf8');
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: out, omitBackground: transparent });
}
await browser.close();
