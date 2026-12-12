import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const RSS = (n: number) => `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog Công nghệ</title><link>https://blog.example.com/</link>
${Array.from({ length: n }, (_, i) => `<item><title>Bài ${i + 1}</title><link>https://blog.example.com/${i + 1}</link><guid>g-${i + 1}</guid>
<pubDate>${new Date(Date.now() - (i + 1) * 3_600_000).toUTCString()}</pubDate><description>&lt;p&gt;Tóm tắt bài ${i + 1}&lt;/p&gt;</description></item>`).join('')}
</channel></rss>`;

async function withFeed(page: Page, n = 3) {
  await page.route('https://blog.example.com/feed.xml', (r) =>
    r.fulfill({ body: RSS(n), contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } })
  );
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://blog.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');
}

test('danh sách bài: đếm chưa đọc, đánh dấu đọc + hoàn tác, lưu, lọc', async ({ page }) => {
  await withFeed(page);
  await expect(page.getByText('3 bài chưa đọc · Lưu trên máy này')).toBeVisible();
  const cards = page.locator('.card-wrap');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText('Bài 1');

  const first = cards.first();
  await first.getByRole('button', { name: 'Đánh dấu đã đọc' }).press('Enter');
  await expect(page.getByRole('status')).toContainText('Đã đánh dấu đọc');
  await expect(first).toHaveClass(/is-read/);
  await expect(page.getByText('2 bài chưa đọc', { exact: false }).first()).toBeVisible();
  await page.getByRole('status').getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(first).not.toHaveClass(/is-read/);

  await cards.nth(1).getByRole('button', { name: 'Lưu' }).press('Enter');
  await page.locator('.chips').getByRole('link', { name: 'Đã lưu' }).click();
  await expect(page).toHaveURL(/filter=saved/);
  await expect(page.locator('.card-wrap')).toHaveCount(1);
  await expect(page.locator('.card-wrap')).toContainText('Bài 2');
});

test('đánh dấu tất cả đã đọc → màn "Đã đọc hết rồi!", hoàn tác được', async ({ page }) => {
  await withFeed(page);
  await page.goto('/s/unread');
  await expect(page.locator('.card-wrap')).toHaveCount(3);
  await page.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).first().click();
  await expect(page.getByRole('heading', { name: 'Đã đọc hết rồi!' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Đã đánh dấu 3 bài');
  await page.getByRole('status').getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.locator('.card-wrap')).toHaveCount(3);
});

test('ẩn bài và bảng chọn dòng tin', async ({ page }) => {
  await withFeed(page);
  await page.locator('.card-wrap').first().getByRole('button', { name: 'Ẩn' }).press('Enter');
  await expect(page.locator('.card-wrap')).toHaveCount(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /chọn dòng tin/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Chọn dòng tin' });
  await sheet.getByRole('radio', { name: /Blog Công nghệ/ }).click();
  await sheet.getByRole('button', { name: 'Xem Blog Công nghệ' }).click();
  await expect(page).toHaveURL(/\/s\/feed\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Blog Công nghệ');
});
