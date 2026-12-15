import { expect, test } from '@playwright/test';

test('lần đầu mở app vào màn chào mừng, bỏ qua thì thấy trạng thái trống và điều hướng tới Cài đặt', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Mọi nguồn tin, một dòng đọc' })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tất cả bài' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có nguồn tin nào' })).toBeVisible();

  const nav = page.getByRole(isMobile ? 'navigation' : 'complementary', { name: 'Điều hướng chính' });
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: 'Cài đặt' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeVisible();
});

test('đổi ngôn ngữ, chủ đề, màu chủ đạo và giữ sau khi tải lại', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('radiogroup', { name: 'Theme', exact: true }).getByRole('radio', { name: 'Sepia' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
  await page.getByRole('radio', { name: 'Pink' }).click();
  await expect(page.getByRole('radio', { name: 'Pink' })).toHaveAttribute('aria-checked', 'true');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
  await expect(page.getByRole('radio', { name: 'Pink' })).toHaveAttribute('aria-checked', 'true');
});

test('bố cục đúng theo kích thước màn hình', async ({ page, isMobile }) => {
  await page.goto('/feeds');
  const bottom = page.locator('.bottom-nav');
  const sidebar = page.locator('.sidebar');
  if (isMobile) {
    await expect(bottom).toBeVisible();
    await expect(sidebar).toBeHidden();
  } else {
    await expect(sidebar).toBeVisible();
    await expect(bottom).toBeHidden();
  }
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(page.locator('.rail')).toBeVisible();
  await expect(bottom).toBeHidden();
  await expect(sidebar).toBeHidden();
});

test('có manifest PWA và mở được khi offline', async ({ page, context, browserName }, info) => {
  test.skip(info.project.name !== 'desktop' || browserName !== 'chromium', 'chỉ chạy 1 lần');
  await page.goto('/');
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifestHref).toBeTruthy();
  const manifest = await (await page.request.get(manifestHref as string)).json();
  expect(manifest.name).toBe('RSS Reader');
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);

  // Chờ service worker kích hoạt và kiểm soát trang, rồi tải lại khi mất mạng.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeVisible();
  await context.setOffline(false);
});

test('không có lỗi console (kể cả vi phạm CSP) khi duyệt các màn', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  for (const path of ['/', '/s/unread', '/welcome', '/feeds', '/feeds/add', '/saved', '/search?q=pwa', '/a/0123456789abcdef0123456789abcdef', '/settings', '/khong-co']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

// Trang không có thanh điều hướng phải chiếm cả màn hình ở mọi cỡ (lỗi cũ: bị nhét vào cột rail/sidebar).
for (const width of [900, 1440]) {
  test(`trang trần dùng toàn bộ chiều rộng ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/welcome', '/login']) {
      await page.goto(path);
      const box = await page.locator('main').first().boundingBox();
      expect(box?.width ?? 0, path).toBeGreaterThan(width * 0.9);
    }
  });
}

test('header dính trên desktop có nền kính, bài cuộn không lộ qua tiêu đề', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  const bg = await page.locator('.page-header').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
});
