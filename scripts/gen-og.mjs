// Tạo ảnh Open Graph 1200×630 từ scripts/og.html. Chạy lại khi đổi logo/khẩu hiệu: node scripts/gen-og.mjs
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// PW_CHROMIUM_PATH: dùng Chromium có sẵn trên máy nếu khác phiên bản Playwright.
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(pathToFileURL(resolve('scripts/og.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
