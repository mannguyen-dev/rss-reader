import { expect, test, type Page } from '@playwright/test';

// Feed giả qua page.route; chặn service worker để route bắt được request (SW sẽ nuốt request trước).
test.use({ serviceWorkers: 'block' });

const RSS = (title: string, n = 3) => `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title><link>https://blog.example.com/</link>
${Array.from({ length: n }, (_, i) => `<item><title>Bài ${i + 1}</title><link>https://blog.example.com/${i + 1}</link><guid>${title}-${i + 1}</guid>
<pubDate>${new Date(Date.UTC(2026, 10, 10 - i)).toUTCString()}</pubDate><description>&lt;p&gt;Tóm tắt ${i + 1}&lt;/p&gt;</description></item>`).join('')}
</channel></rss>`;

const HTML = `<!doctype html><html><head><title>Blog</title>
<link rel="alternate" type="application/rss+xml" title="Bài viết" href="/feed.xml">
<link rel="alternate" type="application/atom+xml" title="Bình luận" href="/comments.xml"></head><body></body></html>`;

async function mockSites(page: Page) {
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://blog.example.com/', (r) => r.fulfill({ body: HTML, contentType: 'text/html', headers: cors }));
  await page.route('https://blog.example.com/feed.xml', (r) => r.fulfill({ body: RSS('Blog Công nghệ'), contentType: 'application/rss+xml', headers: cors }));
  await page.route('https://blog.example.com/comments.xml', (r) => r.fulfill({ body: RSS('Bình luận', 1), contentType: 'application/rss+xml', headers: cors }));
  await page.route('https://broken.example.com/**', (r) => r.fulfill({ status: 404, body: 'nope', headers: cors }));
}

async function skipWelcome(page: Page) {
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('thêm nguồn từ trang web có nhiều feed, chọn feed, vào thư mục mới', async ({ page }) => {
  await mockSites(page);
  await skipWelcome(page);
  await page.goto('/feeds/add');
  const sheet = page.getByRole('dialog', { name: 'Thêm nguồn tin' });
  await sheet.getByLabel('URL trang web hoặc URL RSS').fill('blog.example.com');
  await sheet.getByRole('button', { name: 'Tìm' }).click();
  await expect(sheet.getByText('Tìm thấy 2 feed')).toBeVisible();
  await expect(sheet.getByRole('radio', { name: /Bài viết/ })).toHaveAttribute('aria-checked', 'true');

  await sheet.getByLabel('Thư mục').selectOption('__new__');
  await sheet.getByLabel('Tên thư mục mới').fill('Công nghệ');
  await sheet.getByRole('button', { name: 'Thêm nguồn tin' }).click();

  await expect(page).toHaveURL(/\/feeds$/);
  await expect(page.getByRole('status')).toContainText('Đã thêm “Blog Công nghệ” · 3 bài');
  await expect(page.locator('.feeds-list').getByRole('link', { name: /^Công nghệ/ })).toBeVisible();
  await expect(page.getByText('1 nguồn · 1 thư mục · 3 bài chưa đọc')).toBeVisible();

  // Bấm vào nguồn: mở danh sách bài của nguồn đó.
  await page.locator('.feeds-list').getByRole('link', { name: /^Blog Công nghệ/ }).click();
  await expect(page).toHaveURL(/\/s\/feed\/[\w-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Blog Công nghệ');
  await page.goBack();

  // Nút ⋮ của thư mục: đổi tên, rồi xoá (nguồn chuyển sang "Chưa xếp thư mục").
  await page.getByRole('button', { name: 'Tùy chọn thư mục Công nghệ' }).click();
  const folder = page.getByRole('dialog', { name: 'Tùy chọn thư mục' });
  await folder.getByLabel('Tên thư mục').fill('Kỹ thuật');
  await folder.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('status')).toContainText('Đã đổi tên thư mục');
  // Bấm tên thư mục: xem bài trong thư mục; nút mũi tên thu gọn được.
  await page.locator('.feeds-list').getByRole('button', { name: 'Thu gọn Kỹ thuật' }).click();
  await expect(page.locator('.feeds-list').getByRole('link', { name: /^Blog Công nghệ/ })).toHaveCount(0);
  await page.locator('.feeds-list').getByRole('button', { name: 'Mở rộng Kỹ thuật' }).click();
  await page.locator('.feeds-list').getByRole('link', { name: /^Kỹ thuật/ }).click();
  await expect(page).toHaveURL(/\/s\/folder\/[\w-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kỹ thuật');
  await page.goBack();


  await page.getByRole('button', { name: 'Tùy chọn thư mục Kỹ thuật' }).click();
  page.once('dialog', (d) => d.accept());
  await folder.getByRole('button', { name: 'Xoá' }).click();
  await expect(page.getByRole('status')).toContainText('Đã xoá thư mục “Kỹ thuật”');
  await expect(page.locator('.feeds-list').getByRole('button', { name: /^Chưa xếp thư mục/ })).toBeVisible();
  await expect(page.locator('.feeds-list').getByRole('link', { name: /^Blog Công nghệ/ })).toBeVisible();
  await expect(page.getByText('1 nguồn · 0 thư mục · 3 bài chưa đọc')).toBeVisible();
});

test('URL không hợp lệ và nền tảng chưa hỗ trợ báo lỗi rõ ràng', async ({ page }) => {
  await skipWelcome(page);
  await page.goto('/feeds/add');
  const sheet = page.getByRole('dialog');
  const input = sheet.getByLabel('URL trang web hoặc URL RSS');
  await input.fill('https://x.com/someone');
  await sheet.getByRole('button', { name: 'Tìm' }).click();
  await expect(sheet.getByRole('alert')).toContainText('X (Twitter) chưa có RSS công khai');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
});

test('nguồn lỗi: huy hiệu "Lỗi tải", bảng lỗi, xoá nguồn', async ({ page }) => {
  await mockSites(page);
  await skipWelcome(page);
  // Thêm một nguồn chạy được rồi đổi URL sang địa chỉ hỏng để tạo lỗi.
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://blog.example.com/feed.xml');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);

  await page.getByRole('link', { name: 'Tùy chọn nguồn Blog Công nghệ' }).click();
  const sheet = page.getByRole('dialog', { name: 'Tùy chọn nguồn tin' });
  await sheet.getByRole('button', { name: 'Sửa URL' }).click();
  await sheet.getByLabel('Địa chỉ feed').fill('https://broken.example.com/feed');
  await sheet.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Lỗi tải')).toBeVisible();

  await page.getByRole('link', { name: 'Tùy chọn nguồn Blog Công nghệ' }).click();
  const err = page.getByRole('dialog', { name: 'Không tải được nguồn tin' });
  await expect(err.getByText('404 · Không tìm thấy feed')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await err.getByRole('button', { name: 'Xoá' }).click();
  await expect(page.getByRole('heading', { name: 'Chưa có nguồn tin nào' })).toBeVisible();
});

test('xuất OPML rồi nhập lại; màn chào mừng chọn gợi ý', async ({ page }) => {
  await mockSites(page);
  await page.route('https://news.ycombinator.com/rss', (r) => r.fulfill({ body: RSS('Hacker News', 2), contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/welcome');
  await page.getByRole('checkbox', { name: /Hacker News/ }).click();
  await page.getByRole('button', { name: 'Bắt đầu đọc · 1 nguồn' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/feeds');
  await expect(page.locator('.feeds-list').getByRole('link', { name: /^Hacker News/ })).toBeVisible();
  await page.getByRole('button', { name: 'Nhập hoặc xuất OPML' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất file OPML' }).click();
  const file = await (await download).path();

  await page.getByRole('button', { name: 'Nhập hoặc xuất OPML' }).click();
  await page.getByLabel('Nhập file OPML').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('Đã nhập 0 nguồn (1 đã có)');
});

test('desktop: thanh bên có cây thư mục → nguồn tin, mở/thu gọn, lọc nguồn, đường dẫn thư mục', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'Thanh bên chỉ có trên desktop');
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://feeds.example.com/**', (r) => {
    const name = new URL(r.request().url()).pathname.slice(1).replace('.xml', '');
    return r.fulfill({ body: RSS(`Nguồn ${name}`, 2), contentType: 'application/rss+xml', headers: cors });
  });
  await skipWelcome(page);
  const outlines = (names: string[]) => names.map((n) => `<outline type="rss" text="Nguồn ${n}" xmlUrl="https://feeds.example.com/${n}.xml"/>`).join('');
  const opml = `<?xml version="1.0"?><opml version="2.0"><head><title>x</title></head><body>
<outline text="Công nghệ">${outlines(['Java', 'Spring', 'Kafka'])}</outline>${outlines(['Một', 'Hai', 'Ba', 'Bốn'])}</body></opml>`;
  await page.goto('/feeds');
  await page.getByRole('main').getByLabel('Nhập file OPML').setInputFiles({ name: 'feeds.opml', mimeType: 'text/x-opml', buffer: Buffer.from(opml) });
  await expect(page.getByRole('status')).toContainText('Đã nhập 7 nguồn');

  const side = page.getByRole('navigation', { name: 'Nguồn tin' }).first();
  await expect(side.getByRole('link', { name: /^Công nghệ/ })).toBeVisible();
  // Thư mục mặc định thu gọn; "Chưa xếp thư mục" mở sẵn.
  await expect(side.getByRole('link', { name: /^Nguồn Java/ })).toHaveCount(0);
  await expect(side.getByRole('link', { name: /^Nguồn Một/ })).toBeVisible();

  await side.getByRole('button', { name: 'Mở rộng Công nghệ' }).click();
  await side.getByRole('link', { name: /^Nguồn Java/ }).click();
  await expect(page).toHaveURL(/\/s\/feed\/[\w-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Nguồn Java');
  await expect(page.locator('.list-header .page-sub')).toContainText('Công nghệ ›');
  await expect(side.getByRole('link', { name: /^Nguồn Java/ })).toHaveAttribute('aria-current', 'page');

  // Nhớ thư mục đang mở sau khi tải lại.
  await page.goto('/');
  await expect(side.getByRole('link', { name: /^Nguồn Spring/ })).toBeVisible();

  // Lọc: chỉ còn nguồn khớp, thư mục chứa nó tự mở.
  await side.getByRole('button', { name: 'Thu gọn Công nghệ' }).click();
  await page.getByLabel('Lọc nguồn tin').fill('kafka');
  await expect(side.getByRole('link', { name: /^Nguồn Kafka/ })).toBeVisible();
  await expect(side.getByRole('link', { name: /^Nguồn Java/ })).toHaveCount(0);
  await expect(side.getByRole('link', { name: /^Nguồn Một/ })).toHaveCount(0);
  await page.getByLabel('Lọc nguồn tin').fill('không có');
  await expect(side.getByText('Không có nguồn nào khớp')).toBeVisible();

  // Bấm tên thư mục: xem cả thư mục.
  await page.getByLabel('Lọc nguồn tin').fill('');
  await side.getByRole('link', { name: /^Công nghệ/ }).click();
  await expect(page).toHaveURL(/\/s\/folder\/[\w-]+$/);
});

test('ẩn bài của một nguồn khỏi Tất cả bài và thư mục; dòng riêng vẫn đọc được; hoàn tác; hiện lại trong tuỳ chọn', async ({ page }) => {
  await mockSites(page);
  await skipWelcome(page);
  const opml = `<?xml version="1.0"?><opml version="2.0"><body><outline text="Công nghệ">
<outline type="rss" text="Blog Công nghệ" xmlUrl="https://blog.example.com/feed.xml"/><outline type="rss" text="Bình luận" xmlUrl="https://blog.example.com/comments.xml"/>
</outline></body></opml>`;
  await page.goto('/feeds');
  await page.getByRole('main').getByLabel('Nhập file OPML').setInputFiles({ name: 'feeds.opml', mimeType: 'text/x-opml', buffer: Buffer.from(opml) });
  await expect(page.locator('.feeds-list').getByRole('link', { name: /^Bình luận/ })).toBeVisible();
  const cards = page.locator('main .card-wrap');

  await page.goto('/');
  await expect(cards).toHaveCount(4);

  // Ẩn từ đầu trang dòng tin của nguồn.
  await page.goto('/feeds');
  await page.locator('.feeds-list').getByRole('link', { name: /^Bình luận/ }).click();
  await page.getByRole('button', { name: 'Ẩn khỏi Tất cả bài và thư mục' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã ẩn Bình luận khỏi dòng chung' })).toBeVisible();
  await expect(page.locator('.muted-banner')).toContainText('đang ẩn khỏi Tất cả bài và thư mục');
  await expect(cards).toHaveCount(1);

  // Hoàn tác rồi ẩn lại.
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.locator('.muted-banner')).toBeHidden();
  await page.getByRole('button', { name: 'Ẩn khỏi Tất cả bài và thư mục' }).click();
  await expect(page.locator('.muted-banner')).toBeVisible();

  await page.goto('/');
  await expect(cards).toHaveCount(3);
  await expect(page.locator('.page-sub')).toContainText('3 bài chưa đọc');
  await page.goto('/feeds');
  await page.locator('.feeds-list').getByRole('link', { name: /^Công nghệ/ }).click();
  await expect(cards).toHaveCount(3);

  // Trang Nguồn tin đánh dấu nguồn đang ẩn; công tắc trong tuỳ chọn nguồn hiện lại.
  await page.goto('/feeds');
  await expect(page.locator('.feeds-list .feed-row-main.is-muted')).toHaveCount(1);
  await page.getByRole('link', { name: 'Tùy chọn nguồn Bình luận' }).click();
  const show = page.getByRole('switch', { name: /Hiện trong Tất cả bài và thư mục/ });
  await expect(show).toHaveAttribute('aria-checked', 'false');
  await show.click();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/');
  await expect(cards).toHaveCount(4);
});
