import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const TITLES = ['Hướng dẫn PWA từ đầu', 'Phở Hà Nội ngon nhất', 'IndexedDB cho người mới'];
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog Công nghệ</title><link>https://blog.example.com/</link>
${TITLES.map((title, i) => `<item><title>${title}</title><link>https://blog.example.com/${i}</link><guid>g-${i}</guid>
<pubDate>${new Date(Date.now() - (i + 1) * 3_600_000).toUTCString()}</pubDate><description>Tóm tắt về ${title.toLowerCase()} và service worker.</description></item>`).join('')}
</channel></rss>`;

async function withFeed(page: Page) {
  await page.route('https://blog.example.com/**', (r) =>
    r.fulfill({ body: RSS, contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } })
  );
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://blog.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');
}

test('Đã lưu: bài lưu hiện ở trang Đã lưu, bỏ lưu thì biến mất', async ({ page }) => {
  await withFeed(page);
  await page.locator('.card-wrap').nth(1).getByRole('button', { name: 'Lưu' }).press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu bài' })).toBeVisible();
  // Điều hướng trong app (không tải lại trang) để lần ghi IndexedDB đang chạy không bị cắt.
  await page.locator('a[href="/saved"]:visible').first().click();
  await expect(page.getByText('1 bài · tất cả đọc được offline')).toBeVisible();
  const card = page.locator('.card-wrap');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Phở Hà Nội ngon nhất');
  await expect(card).toContainText('Offline');
  await card.getByRole('button', { name: 'Bỏ lưu' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Chưa lưu bài nào' })).toBeVisible();
});

test('Tìm kiếm không dấu, tô sáng, lọc, không có kết quả', async ({ page }) => {
  await withFeed(page);
  await page.goto('/search');
  await page.getByRole('searchbox', { name: 'Tìm kiếm' }).fill('pho ha noi');
  await expect(page).toHaveURL(/q=pho/);
  await expect(page.locator('.result')).toHaveCount(1);
  await expect(page.locator('.result mark').first()).toHaveText('Phở');
  await expect(page.getByText(/1 kết quả · tìm trong 3 bài/)).toBeVisible();

  await page.getByRole('searchbox', { name: 'Tìm kiếm' }).fill('service worker');
  await expect(page.locator('.result')).toHaveCount(3);
  await page.locator('.result').first().click();
  await expect(page.locator('.reader-status')).toContainText('bài 1/3');
  await page.goBack();
  await page.locator('.chips').getByRole('link', { name: 'Chưa đọc' }).click();
  await expect(page.locator('.result')).toHaveCount(2);

  await page.getByRole('searchbox', { name: 'Tìm kiếm' }).fill('khongcogi');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy “khongcogi”' })).toBeVisible();
});

test('Offline: hiện thông báo, vẫn đọc được bài đã tải', async ({ page, context }) => {
  await withFeed(page);
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Bạn đang offline' })).toBeVisible();
  await expect(page.getByText(/^Offline/).first()).toBeVisible();
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.locator('.reader-article h1')).toHaveText(TITLES[0]!);
  await context.setOffline(false);
});

test('Mời cài app sau lần đọc thứ 3; "Để sau" ẩn lời mời', async ({ page }) => {
  await withFeed(page);
  // Giả lập sự kiện của Chromium khi app cài được.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    Object.assign(e, { prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: 'dismissed' }) });
    window.dispatchEvent(e);
  });
  for (let i = 0; i < 3; i++) {
    await page.locator('.card-wrap').nth(i).locator('a.a-card').click();
    await expect(page.locator('.reader-article h1')).toBeVisible();
    await page.getByRole('link', { name: 'Quay lại danh sách' }).click();
  }
  const sheet = page.getByRole('dialog', { name: 'Cài RSS Reader lên máy' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Để sau' }).click();
  await expect(sheet).toBeHidden();
  await page.reload();
  await expect(page.locator('.card-wrap').first()).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Cài RSS Reader lên máy' })).toBeHidden();
});
