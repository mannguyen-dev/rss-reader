import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const ago = (h: number) => new Date(Date.now() - h * 3_600_000);
const POST = 'https://www.reddit.com/r/webdev/comments/abc123/moi_nguoi_dung_gi/';

const REDDIT = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>webdev</title>
<entry><id>t3_abc123</id><title>Mọi người dùng gì để đọc RSS năm 2026?</title><author><name>/u/minh_dev</name></author>
<link href="${POST}"/><updated>${ago(2).toISOString()}</updated>
<content type="html">&lt;div class="md"&gt;&lt;p&gt;Mình muốn một app nhẹ, chạy offline được.&lt;/p&gt;&lt;/div&gt; &amp;#32; submitted by &amp;#32; &lt;a href="https://www.reddit.com/user/minh_dev"&gt; /u/minh_dev &lt;/a&gt; &lt;span&gt;&lt;a href="${POST}"&gt;[comments]&lt;/a&gt;&lt;/span&gt;</content></entry>
</feed>`;

const COMMENTS = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Mọi người</title>
<entry><id>t3_abc123</id><title>Mọi người dùng gì?</title><author><name>/u/minh_dev</name></author><link href="${POST}"/><updated>${ago(2).toISOString()}</updated><content type="html">bài</content></entry>
<entry><id>t1_c1</id><title>c1</title><author><name>/u/thu_ha</name></author><link href="${POST}c1/"/><updated>${ago(1).toISOString()}</updated>
<content type="html">&lt;p&gt;Mình dùng một PWA tự viết.&lt;/p&gt;</content></entry>
<entry><id>t1_c2</id><title>c2</title><author><name>/u/quang_n</name></author><link href="${POST}c2/"/><updated>${ago(0.5).toISOString()}</updated>
<content type="html">&lt;p&gt;Quan trọng nhất là nhập được OPML.&lt;/p&gt;</content></entry>
</feed>`;

const MASTODON = `<?xml version="1.0"?><rss version="2.0"><channel><title>Lan Anh</title><link>https://mastodon.example/@lananh</link>
<item><guid>https://mastodon.example/@lananh/1</guid><link>https://mastodon.example/@lananh/1</link><pubDate>${ago(4).toUTCString()}</pubDate>
<description>&lt;p&gt;Vừa chuyển hết nguồn tin sang RSS, sáng nào cũng đọc trong 10 phút là đủ. #rss&lt;/p&gt;</description></item>
</channel></rss>`;

const BLUESKY = `<?xml version="1.0"?><rss version="2.0"><channel><title>Quán Sách Nhỏ</title><link>https://bsky.app/profile/quan.bsky.social</link>
<item><guid>at://quan/1</guid><link>https://bsky.app/profile/quan.bsky.social/post/1</link><pubDate>${ago(20).toUTCString()}</pubDate>
<description>Tuần này quán có thêm 20 đầu sách mới.</description></item>
</channel></rss>`;

async function mock(page: Page, comments: () => { status?: number; body?: string } = () => ({ body: COMMENTS })) {
  const headers = { 'access-control-allow-origin': '*' };
  await page.route('https://www.reddit.com/r/webdev/.rss', (r) => r.fulfill({ body: REDDIT, contentType: 'application/atom+xml', headers }));
  await page.route('https://www.reddit.com/r/webdev/comments/**', (r) => {
    const c = comments();
    return r.fulfill({ status: c.status ?? 200, body: c.body ?? '', contentType: 'application/atom+xml', headers });
  });
  await page.route('https://mastodon.example/@lananh.rss', (r) => r.fulfill({ body: MASTODON, contentType: 'application/rss+xml', headers }));
  await page.route('https://bsky.app/profile/quan.bsky.social/rss', (r) => r.fulfill({ body: BLUESKY, contentType: 'application/rss+xml', headers }));
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
}

async function addFromPlatform(page: Page, platform: string, value: string, url: string) {
  await page.goto('/feeds/add');
  await page.getByRole('link', { name: 'Thêm từ nền tảng phổ biến' }).click();
  const sheet = page.getByRole('dialog', { name: 'Thêm từ nền tảng phổ biến' });
  await sheet.getByRole('button', { name: new RegExp(`^${platform}`) }).click();
  await sheet.getByRole('textbox').fill(value);
  await expect(sheet.locator('.url-preview code')).toHaveText(url);
  await sheet.getByRole('button', { name: 'Kiểm tra và thêm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
}

test('thêm từ nền tảng: dựng URL RSS, báo ô nhập sai, thêm được Reddit/Mastodon/Bluesky', async ({ page }) => {
  await mock(page);
  await page.goto('/feeds/add/platform');
  const sheet = page.getByRole('dialog', { name: 'Thêm từ nền tảng phổ biến' });
  await expect(sheet.getByRole('button', { name: /^Reddit/ })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('textbox').fill('webdev');
  await sheet.getByRole('radio', { name: 'Top tuần' }).click();
  await expect(sheet.locator('.url-preview code')).toHaveText('https://www.reddit.com/r/webdev/top/.rss?t=week');
  await sheet.getByRole('button', { name: /^Mastodon/ }).click();
  await sheet.getByRole('textbox').fill('lananh');
  await expect(sheet.getByText('Chưa đúng dạng. Xem ví dụ trong ô.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Kiểm tra và thêm' })).toBeDisabled();

  await addFromPlatform(page, 'Reddit', 'webdev', 'https://www.reddit.com/r/webdev/.rss');
  await addFromPlatform(page, 'Mastodon', 'lananh@mastodon.example', 'https://mastodon.example/@lananh.rss');
  await addFromPlatform(page, 'Bluesky', 'quan', 'https://bsky.app/profile/quan.bsky.social/rss');

  await page.goto('/s/social');
  const cards = page.locator('.card-wrap');
  await expect(cards).toHaveCount(3);
  const reddit = cards.filter({ hasText: 'r/webdev' });
  await expect(reddit).toContainText('u/minh_dev');
  await expect(reddit.getByRole('heading', { name: 'Mọi người dùng gì để đọc RSS năm 2026?' })).toBeVisible();
  await expect(reddit).toContainText('Mình muốn một app nhẹ');
  await expect(reddit).not.toContainText('submitted by');
  const masto = cards.filter({ hasText: 'Lan Anh' });
  await expect(masto).toContainText('@lananh@mastodon.example');
  await expect(masto).toContainText('Mastodon');
  await expect(masto.locator('.social-text')).toContainText('sáng nào cũng đọc trong 10 phút');
  await expect(masto.getByRole('link', { name: 'Mở trên Mastodon' })).toHaveAttribute('href', 'https://mastodon.example/@lananh/1');
  // Không hiện số like/upvote.
  await expect(cards.first()).not.toContainText(/upvote|lượt thích|\blikes?\b/i);

  const chips = page.getByRole('navigation', { name: 'Lọc theo nền tảng' });
  await chips.getByRole('link', { name: 'Bluesky' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('@quan.bsky.social');
  await chips.getByRole('link', { name: 'Mọi nền tảng' }).click();
  await expect(cards).toHaveCount(3);

  await masto.getByRole('button', { name: /^Lưu:/ }).click();
  await expect(page.getByText('Đã lưu bài')).toBeVisible();
  await expect(masto.getByRole('button', { name: /^Bỏ lưu:/ })).toHaveAttribute('aria-pressed', 'true');
});

test('bình luận Reddit: tải khi mở bài, đổi sắp xếp, báo lỗi và thử lại', async ({ page }) => {
  let fail = true;
  await mock(page, () => (fail ? { status: 429 } : { body: COMMENTS }));
  await addFromPlatform(page, 'Reddit', 'webdev', 'https://www.reddit.com/r/webdev/.rss');
  await page.goto('/s/social');
  await page.locator('.card-wrap').first().getByRole('link', { name: 'Xem bình luận' }).click();
  await expect(page).toHaveURL(/\/a\/[^/]+#comments$/);
  const section = page.locator('#comments');
  await expect(section.getByRole('heading', { name: 'Bình luận' })).toBeVisible();
  await expect(section.getByRole('alert')).toContainText('Không tải được bình luận');
  fail = false;
  await section.getByRole('button', { name: 'Thử lại' }).click();
  const items = section.locator('.comment');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('u/thu_ha');
  await expect(items.first()).toContainText('Mình dùng một PWA tự viết.');
  await section.getByRole('button', { name: 'Sắp xếp bình luận: Nổi bật' }).click();
  await expect(section.getByRole('button', { name: 'Sắp xếp bình luận: Mới nhất' })).toBeVisible();
  await expect(items).toHaveCount(2);
  await expect(section.getByRole('link', { name: /Trả lời \/ xem đầy đủ trên Reddit/ })).toHaveAttribute('href', POST);
});
