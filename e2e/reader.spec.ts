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
  const width = (await article.boundingBox())!.width;
  expect(width).toBeLessThanOrEqual(680);
  // Lỗi cũ: lưới của khung app đè focus-mode, ép bài vào cột 260 px.
  expect(width).toBeGreaterThan(560);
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

test('phím tắt điều hướng: 1–5, g rồi phím, /, bảng phím tắt ?', async ({ page }) => {
  await withFeed(page);
  await expect(page.locator('.card-wrap').first()).toBeVisible();
  await page.keyboard.press('2');
  await expect(page).toHaveURL(/\/s\/unread$/);
  await page.keyboard.press('3');
  await expect(page).toHaveURL(/\/saved$/);
  await page.keyboard.press('g');
  await page.keyboard.press('f');
  await expect(page).toHaveURL(/\/feeds$/);

  // Trong màn đọc, "g s" là Cài đặt chứ không phải lưu bài.
  await page.keyboard.press('1');
  await expect(page).toHaveURL(/\/$/);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.locator('.reader-article h1')).toHaveText('Bài 1');
  await page.keyboard.press('g');
  await page.keyboard.press('s');
  await expect(page).toHaveURL(/\/settings$/);
  await page.goBack();
  await expect(page.locator('.reader-bar').getByRole('button', { name: 'Lưu', exact: true })).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('/');
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole('searchbox')).toBeFocused();
  // Đang gõ trong ô tìm kiếm thì phím số không điều hướng.
  await page.keyboard.press('2');
  await expect(page).toHaveURL(/\/search$/);
  await page.locator('main').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Phím tắt' });
  await expect(sheet).toContainText('Video & Podcast');
  await expect(sheet).toContainText('Bật / tắt đọc tập trung');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  // Hướng dẫn phím tắt cũng có trong Cài đặt.
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Phím tắt' })).toBeVisible();
  await expect(page.locator('.keys-card')).toContainText('Phát / tạm dừng video, podcast');
  await expect(page.locator('.keys-card')).toContainText('Cuộn xuống');
});

test('phím n / u / Space cuộn bài', async ({ page }) => {
  await withFeed(page);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.locator('.reader-article h1')).toHaveText('Bài 1');
  const top = () => page.evaluate(() => {
    const c = document.querySelector('.content')!;
    return c.scrollHeight > c.clientHeight ? c.scrollTop : document.scrollingElement!.scrollTop;
  });
  await page.locator('.reader-article h1').click();
  // n / u cuộn từng bước như phím mũi tên ↓ / ↑ của trình duyệt.
  const settle = async () => {
    let last = -1;
    await expect.poll(async () => { const v = await top(); const same = v === last; last = v; return same; }).toBe(true);
    return last;
  };
  await page.keyboard.press('ArrowDown');
  const arrow = await settle();
  await page.keyboard.press('u');
  await expect.poll(top).toBe(0);
  await page.keyboard.press('n');
  const step = await settle();
  expect(step).toBeGreaterThan(0);
  expect(Math.abs(step - arrow)).toBeLessThanOrEqual(10);
  // Giữ phím: các lần lặp cộng dồn.
  for (let i = 0; i < 4; i++) await page.keyboard.press('n');
  await expect.poll(top).toBeGreaterThanOrEqual(step * 4);
  const afterN = await settle();
  await page.keyboard.press('Space');
  await expect.poll(top).toBeGreaterThan(afterN + 200);
  await page.keyboard.press('Shift+Space');
  for (let i = 0; i < 5; i++) await page.keyboard.press('u');
  await expect.poll(top).toBe(0);
  await expect(page.locator('.reader-article h1')).toHaveText('Bài 1');
});

test('desktop: j/k chuyển bài thì cột danh sách cuộn theo bài đang đọc', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'Cột danh sách chỉ có trên desktop');
  await page.route('https://many.example.com/**', (r) =>
    r.fulfill({ body: MANY, contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } })
  );
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://many.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.locator('.reader-status')).toContainText('bài 1/');
  for (let i = 2; i <= 13; i++) {
    await page.keyboard.press('j');
    await expect(page.locator('.reader-status')).toContainText(`bài ${i}/`);
  }
  const active = page.locator('.list-pane .card-wrap[aria-current="true"]');
  await expect(active).toBeInViewport();
  for (let i = 12; i >= 1; i--) {
    await page.keyboard.press('k');
    await expect(page.locator('.reader-status')).toContainText(`bài ${i}/`);
  }
  await expect(active).toBeInViewport();
});

test('phím tắt danh sách: Enter mở bài đầu, j/k chọn, s lưu, m đã đọc, Esc bỏ chọn, Shift+A đọc hết', async ({ page }) => {
  await page.route('https://many.example.com/**', (r) =>
    r.fulfill({ body: MANY, contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } })
  );
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://many.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');
  await expect(page.locator('.card-wrap')).toHaveCount(30);
  const selected = page.locator('.article-list .card-wrap.is-selected');

  // Chưa chọn gì: Enter mở bài đầu tiên.
  await page.keyboard.press('Enter');
  await expect(page.locator('.reader-article h1')).toHaveText('Tin số 1');
  await page.goBack();
  // Quay lại: bài vừa đọc đang được chọn, j đi tiếp từ đó.
  await expect(selected).toContainText('Tin số 1');
  for (let i = 2; i <= 12; i++) {
    await page.keyboard.press('j');
    await expect(selected).toContainText(`Tin số ${i}`);
  }
  await expect(selected).toBeInViewport();
  await page.keyboard.press('k');
  await expect(selected).toContainText('Tin số 11');

  await page.keyboard.press('s');
  await expect(selected.locator('.card-saved')).toBeVisible();
  await page.keyboard.press('m');
  await expect(selected).toHaveClass(/is-read/);

  await page.keyboard.press('o');
  await expect(page.locator('.reader-article h1')).toHaveText('Tin số 11');
  await page.goBack();
  await expect(selected).toContainText('Tin số 11');
  await page.keyboard.press('Escape');
  await expect(selected).toHaveCount(0);

  await page.keyboard.press('Shift+A');
  await expect(page.locator('.card-wrap.is-read')).toHaveCount(30);
  await expect(page.getByText(/Đã đánh dấu .* đã đọc/)).toBeVisible();
});
