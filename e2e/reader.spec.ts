import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const body = (i: number) =>
  `&lt;p&gt;Đoạn mở đầu của bài ${i}.&lt;/p&gt;&lt;script&gt;window.__pwned=1&lt;/script&gt;&lt;img src="x" onerror="window.__pwned=1"&gt;` +
  Array.from({ length: 30 }, (_, k) => `&lt;p&gt;Đoạn ${k} với khá nhiều chữ để trang đủ dài mà cuộn được trên màn hình điện thoại và máy tính.&lt;/p&gt;`).join('');
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog Công nghệ</title><link>https://blog.example.com/</link>
${[1, 2, 3].map((i) => `<item><title>Bài ${i}</title><link>https://blog.example.com/${i}</link><guid>g-${i}</guid>
<pubDate>${new Date(Date.now() - i * 3_600_000).toUTCString()}</pubDate><description>${body(i)}</description></item>`).join('')}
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

test('mở bài: nội dung sạch, tự đánh dấu đọc, bài tiếp, quay lại', async ({ page }) => {
  await withFeed(page);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page).toHaveURL(/\/a\/[0-9a-f]{32}$/);
  const article = page.locator('.reader-article');
  await expect(article.getByRole('heading', { level: 1 })).toHaveText('Bài 1');
  await expect(article).toContainText('Đoạn mở đầu của bài 1.');
  await expect(article.locator('script')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  await expect(page.locator('.reader-bar').getByRole('button', { name: 'Đánh dấu chưa đọc' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mở bài gốc' })).toHaveAttribute('href', 'https://blog.example.com/1');

  await page.getByRole('button', { name: 'Bài tiếp' }).click();
  await expect(article.getByRole('heading', { level: 1 })).toHaveText('Bài 2');
  await expect(page.locator('.reader-status')).toContainText('bài 2/3');

  await page.getByRole('link', { name: 'Quay lại danh sách' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('1 bài chưa đọc · Lưu trên máy này')).toBeVisible();
});

test('tuỳ chọn hiển thị: chủ đề Sepia + cỡ chữ được nhớ; phím tắt s lưu bài', async ({ page }) => {
  await withFeed(page);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await page.getByRole('button', { name: 'Tuỳ chọn hiển thị' }).click();
  const sheet = page.getByRole('dialog', { name: 'Tuỳ chọn hiển thị' });
  await sheet.getByRole('radio', { name: 'Sepia' }).click();
  await sheet.getByRole('button', { name: 'Chữ lớn hơn' }).click();
  await sheet.getByRole('button', { name: 'Đóng' }).click();
  await expect(page.getByRole('button', { name: 'Tuỳ chọn hiển thị' })).toHaveText('Aa · Sepia');
  await expect(page.locator('.reader-article')).toHaveCSS('font-size', '18px');
  await expect(page.locator('.reader')).toHaveCSS('background-color', 'rgb(244, 236, 216)');

  await page.keyboard.press('s');
  await expect(page.locator('.reader-bar').getByRole('button', { name: 'Bỏ lưu' })).toHaveAttribute('aria-pressed', 'true');
  // Thông báo chỉ hiện sau khi đã ghi xong vào IndexedDB.
  await expect(page.getByRole('status')).toContainText('Đã lưu bài');
  await page.reload();
  await expect(page.locator('.reader-article')).toHaveCSS('font-size', '18px');
  await expect(page.locator('.reader-bar').getByRole('button', { name: 'Bỏ lưu' })).toBeVisible();
});

test('bài không tồn tại báo rõ', async ({ page }) => {
  await withFeed(page);
  await page.goto('/a/0123456789abcdef0123456789abcdef');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy bài này' })).toBeVisible();
});

const MANY = `<?xml version="1.0"?><rss version="2.0"><channel><title>Nhiều bài</title><link>https://many.example.com/</link>
${Array.from({ length: 40 }, (_, i) => `<item><title>Tin số ${i + 1}</title><link>https://many.example.com/${i + 1}</link><guid>m-${i + 1}</guid>
<pubDate>${new Date(Date.now() - (i + 1) * 60_000).toUTCString()}</pubDate><description>${body(i)}</description></item>`).join('')}
</channel></rss>`;

test('cuộn trong bài rồi quay lại: danh sách giữ đúng chỗ đã cuộn, không cuộn theo bài', async ({ page }) => {
  await page.route('https://many.example.com/**', (r) => r.fulfill({ body: MANY, contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://many.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');

  const top = () => page.evaluate(() => document.querySelector('.content')!.scrollTop);
  const card = page.locator('.a-card', { hasText: 'Tin số 12' });
  await card.scrollIntoViewIfNeeded();
  const listTop = await top();
  await card.click();
  await expect(page.locator('.reader-title')).toHaveText('Tin số 12');
  // Bài mở từ đầu, cuộn xuống sâu.
  await page.locator('.reader-body p', { hasText: 'Đoạn 25' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);

  await page.goBack();
  await expect(page.locator('.a-card', { hasText: 'Tin số 12' })).toBeVisible();
  await expect.poll(top).toBeGreaterThan(listTop - 5);
  expect(Math.abs((await top()) - listTop)).toBeLessThanOrEqual(5);

  // Sang dòng tin khác thì lên đầu.
  await page.goto('/s/unread');
  await expect.poll(top).toBe(0);
});

test('đọc tập trung (desktop): ẩn khung app, giữ khi chuyển bài, thoát bằng Esc hoặc nút', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'Đọc tập trung chỉ có trên desktop');
  await withFeed(page);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.locator('.reader-article h1')).toHaveText('Bài 1');
  const sidebar = page.locator('.sidebar');
  const listPane = page.locator('.list-pane');
  await expect(sidebar).toBeVisible();

  await page.locator('.reader-bar').getByRole('button', { name: 'Đọc tập trung' }).click();
  await expect(sidebar).toBeHidden();
  await expect(listPane).toBeHidden();
  await expect(page.locator('.reader-bar')).toBeHidden();
  const article = page.locator('.reader-article');
  await expect(article).toHaveCSS('font-size', '19px');
  expect((await article.boundingBox())!.width).toBeLessThanOrEqual(680);
  const bar = page.locator('.focus-bar');
  await expect(bar).toContainText('Blog Công nghệ');
  await expect(bar).toContainText('bài 1/3');
  // Thanh công cụ tự ẩn sau 2 giây, hiện lại khi rê chuột lên mép trên.
  // (Chuột còn nằm trên thanh sau cú bấm thì thanh được giữ lại: đưa chuột xuống giữa bài trước.)
  await page.mouse.move(700, 500);
  await expect(bar).not.toHaveClass(/is-shown/, { timeout: 4000 });
  await page.mouse.move(700, 20);
  await expect(bar).toHaveClass(/is-shown/);

  // j chuyển bài mà vẫn ở chế độ tập trung.
  await page.keyboard.press('j');
  await expect(page.locator('.reader-article h1')).toHaveText('Bài 2');
  await expect(sidebar).toBeHidden();
  await expect(bar).toContainText('bài 2/3');

  await page.keyboard.press('Escape');
  await expect(sidebar).toBeVisible();
  await expect(page.locator('.reader-bar')).toBeVisible();

  // Phím F bật lại; nút Thoát tập trung tắt.
  await page.keyboard.press('f');
  await expect(sidebar).toBeHidden();
  await bar.getByRole('button', { name: 'Thoát tập trung' }).click();
  await expect(sidebar).toBeVisible();

  // Rời màn đọc thì tắt hẳn.
  await page.keyboard.press('f');
  await expect(sidebar).toBeHidden();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(sidebar).toBeVisible();
});
