import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

// Nguồn chỉ gửi tóm tắt (như Tuổi Trẻ); trang bài có thân bài đầy đủ, kèm script và rác chung quanh.
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Báo Tóm Tắt</title><link>https://news.example.com/</link>
${[1, 2, 3].map((i) => `<item><title>Tin ${i}</title><link>https://news.example.com/tin-${i}.htm</link><guid>t-${i}</guid>
<pubDate>${new Date(Date.now() - i * 3_600_000).toUTCString()}</pubDate><description>Tóm tắt tin ${i}.</description></item>`).join('')}
</channel></rss>`;
const para = (i: number, from: number, to: number) =>
  Array.from({ length: to - from }, (_, k) => `<p>Thân bài tin ${i}, đoạn ${from + k}: nội dung đầy đủ chỉ có trên trang gốc, đủ dài để tách được.</p>`).join('');
const page = (i: number) => `<!doctype html><html><head><meta charset="utf-8"><title>Tin ${i}</title><script>window.__pwned=1</script></head><body>
<nav>Trang chủ · Thời sự</nav><div class="author">PHÓNG VIÊN</div>
<div itemprop="articleBody">${para(i, 0, 4)}
<figure><img src="/anh-${i}.jpg" onerror="window.__pwned=1" alt="Ảnh"><figcaption>Ảnh minh hoạ</figcaption></figure>${para(i, 4, 8)}</div>
<footer>Đăng ký nhận bản tin</footer></body></html>`;

async function withFeed(p: Page) {
  await p.route('https://news.example.com/**', (r) => {
    const url = r.request().url();
    const cors = { 'access-control-allow-origin': '*' };
    if (url.endsWith('/rss')) return r.fulfill({ body: RSS, contentType: 'application/rss+xml', headers: cors });
    if (url.endsWith('tin-3.htm')) return r.fulfill({ status: 500, body: 'lỗi', headers: cors });
    const m = /tin-(\d)\.htm$/.exec(url);
    if (m) return r.fulfill({ body: page(Number(m[1])), contentType: 'text/html; charset=utf-8', headers: cors });
    if (url.endsWith('.jpg')) return r.fulfill({ body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'), contentType: 'image/gif' });
    return r.fulfill({ status: 404, body: '', headers: cors });
  });
  await p.goto('/welcome');
  await p.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await p.goto('/feeds/add');
  await p.getByLabel('URL trang web hoặc URL RSS').fill('https://news.example.com/rss');
  await p.getByRole('button', { name: 'Tìm' }).click();
  await expect(p).toHaveURL(/\/feeds$/);
}

const openTin = async (p: Page, title: string) => {
  await p.goto('/');
  await p.locator('.a-card', { hasText: title }).click();
  await expect(p.locator('.reader-title')).toHaveText(title);
};

test('nguồn chỉ có tóm tắt: bấm Tải toàn bài, nội dung sạch; lỗi có thử lại; bật tự tải theo nguồn', async ({ page: p }) => {
  await withFeed(p);
  const article = p.locator('.reader-article');

  await openTin(p, 'Tin 1');
  await expect(article).toContainText('Tóm tắt tin 1.');
  await expect(p.getByRole('button', { name: 'Tải toàn bài' })).toHaveAttribute('aria-keyshortcuts', 't');
  await p.keyboard.press('t');
  await expect(article).toContainText('Thân bài tin 1, đoạn 7');
  await expect(article).toContainText('Nội dung tải từ trang gốc');
  await expect(article).not.toContainText('PHÓNG VIÊN');
  await expect(article).not.toContainText('Đăng ký nhận bản tin');
  await expect(article.locator('script')).toHaveCount(0);
  await expect(article.locator('img[src="https://news.example.com/anh-1.jpg"]')).toHaveCount(1);
  expect(await p.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();

  // Đã lưu trên máy: mở lại không cần tải.
  await openTin(p, 'Tin 1');
  await expect(article).toContainText('Thân bài tin 1, đoạn 7');

  await openTin(p, 'Tin 3');
  await p.getByRole('button', { name: 'Tải toàn bài' }).click();
  await expect(p.getByRole('alert')).toContainText('Không tải được trang gốc');
  await expect(p.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  // Phím tắt t: thử lại khi lỗi (vẫn lỗi vì trang gốc hỏng), không đụng gì khi bài đã có toàn văn.
  await p.keyboard.press('t');
  await expect(p.getByRole('alert')).toContainText('Không tải được trang gốc');

  // Bật "Tự tải khi mở bài" cho nguồn.
  await p.goto('/feeds');
  await p.getByRole('link', { name: 'Tùy chọn nguồn Báo Tóm Tắt' }).click();
  await p.getByLabel('Toàn bài').selectOption('open');
  await p.getByRole('button', { name: 'Lưu' }).click();
  await expect(p).toHaveURL(/\/feeds$/);
  await openTin(p, 'Tin 2');
  await expect(article).toContainText('Thân bài tin 2, đoạn 7');
  await expect(p.getByRole('button', { name: 'Tải toàn bài' })).toHaveCount(0);
});
