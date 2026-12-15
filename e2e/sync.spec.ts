import { expect, test, type Browser, type Page } from '@playwright/test';

// Đồng bộ với PocketBase thật (e2e/pb-server.mjs). Chỉ chạy khi có PB_BIN; một project là đủ.
test.skip(!process.env.PB_BIN, 'cần PB_BIN để chạy PocketBase');
test.use({ serviceWorkers: 'block' });
// Chung một PocketBase và một IP: chạy lần lượt để không chạm giới hạn đăng nhập của server.
test.describe.configure({ mode: 'serial' });

const rss = (title: string, host: string) => `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title><link>https://${host}/</link>
${[1, 2, 3].map((i) => `<item><title>${title} ${i}</title><link>https://${host}/${i}</link><guid>${host}-${i}</guid>
<pubDate>${new Date(Date.now() - i * 3_600_000).toUTCString()}</pubDate><description>Tóm tắt ${i}</description></item>`).join('')}
</channel></rss>`;

async function device(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  for (const [title, host] of [['Blog', 'blog.example.com'], ['Tin', 'news.example.com']] as const) {
    await page.route(`https://${host}/feed.xml`, (r) => r.fulfill({ body: rss(title, host), contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } }));
  }
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  return page;
}

async function addFeed(page: Page, url: string) {
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill(url);
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
}

async function openLogin(page: Page) {
  await page.goto('/settings');
  await page.getByRole('link', { name: /Tài khoản & đồng bộ/ }).click();
  await expect(page.getByRole('heading', { name: 'Đồng bộ trên mọi thiết bị' })).toBeVisible();
}

async function signIn(page: Page, email: string, password: string) {
  await openLogin(page);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.locator('form').getByRole('button', { name: 'Đăng nhập' }).click();
}

test('đăng ký, đồng bộ sang máy khác, gộp lần đầu, đăng xuất máy khác, xoá tài khoản', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'một project là đủ');
  test.setTimeout(90_000);
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'mat-khau-e2e-123';

  // Máy A: có dữ liệu, đăng ký → tài khoản trống nên tự đẩy dữ liệu lên.
  const a = await device(browser);
  await addFeed(a, 'https://blog.example.com/feed.xml');
  await a.goto('/');
  const saveA = a.locator('.card-wrap').filter({ hasText: 'Blog 1' }).locator('.act-save');
  await saveA.press('Enter');
  await expect(saveA).toHaveAttribute('aria-pressed', 'true');
  // Chuyển trang trong app (không tải lại) để lần ghi IndexedDB vừa rồi chắc chắn xong.
  await a.getByRole('complementary').getByRole('link', { name: 'Đã lưu' }).click();
  await expect(a.getByText('Blog 1').first()).toBeVisible();
  await openLogin(a);
  await a.getByRole('tab', { name: 'Đăng ký' }).click();
  await a.getByLabel('Tên hiển thị').fill('Minh');
  await a.getByLabel('Email').fill(email);
  await a.getByLabel('Mật khẩu', { exact: true }).fill('ngan');
  await a.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(a.getByRole('alert')).toHaveText('Mật khẩu cần ít nhất 8 ký tự.');
  await a.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await a.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(a).toHaveURL(/\/account/);
  await expect(a.getByRole('heading', { name: 'Tài khoản' })).toBeVisible();
  await expect(a.getByRole('main').getByText('Đã đồng bộ', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(a.getByText('Thiết bị này')).toBeVisible();

  // Máy B: trống, đăng nhập → nhận dữ liệu tài khoản (nguồn + bài đã lưu).
  const b = await device(browser);
  await signIn(b, email, 'sai-mat-khau');
  await expect(b.getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng.');
  await signIn(b, email, password);
  await expect(b).toHaveURL(/\/account/);
  await b.goto('/saved');
  await expect(b.getByText('Blog 1').first()).toBeVisible({ timeout: 15_000 });
  await b.goto('/');
  const saveB = b.locator('.card-wrap').filter({ hasText: 'Blog 2' }).locator('.act-save');
  await saveB.press('Enter');
  await expect(saveB).toHaveAttribute('aria-pressed', 'true');

  // A nhận thay đổi của B.
  await expect(async () => {
    await a.goto('/saved');
    await expect(a.getByText('Blog 2').first()).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });

  // Máy C: đã có dữ liệu khác, tài khoản cũng có → hỏi cách gộp.
  const c = await device(browser);
  await addFeed(c, 'https://news.example.com/feed.xml');
  await signIn(c, email, password);
  const sheet = c.getByRole('dialog', { name: 'Máy này đã có dữ liệu' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('1 nguồn tin')).toHaveCount(2);
  await expect(sheet.getByRole('radio', { name: /Gộp cả hai/ })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Gộp và đồng bộ' }).click();
  await expect(sheet).toBeHidden({ timeout: 15_000 });
  await expect(c.getByRole('button', { name: /Tải bản sao lưu trước khi gộp/ })).toBeVisible();
  await c.goto('/feeds');
  await expect(c.locator('.feeds-list').getByText('Blog', { exact: true })).toBeVisible();
  await expect(c.locator('.feeds-list').getByText('Tin', { exact: true })).toBeVisible();
  await expect(async () => {
    await a.goto('/feeds');
    await expect(a.locator('.feeds-list').getByText('Tin', { exact: true })).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });

  // A đăng xuất máy B; B tự đăng xuất khi mở lại app, dữ liệu vẫn còn.
  await a.goto('/account');
  const others = a.locator('.device-row').filter({ hasNot: a.getByText('Thiết bị này') });
  await expect(others).toHaveCount(2, { timeout: 10_000 });
  await others.first().getByRole('button', { name: /Đăng xuất/ }).click();
  await expect(others).toHaveCount(1);

  // Một trong B/C đã bị đăng xuất; máy còn lại vẫn đăng nhập.
  // Máy bị đăng xuất chỉ biết khi lần đồng bộ tiếp theo bị từ chối: tải lại tới khi thấy, thay vì chờ cứng.
  await expect(async () => {
    const states = await Promise.all([b, c].map(async (p) => {
      await p.goto('/settings');
      await p.waitForTimeout(500);
      await p.goto('/settings');
      return (await p.getByText('Đăng nhập để đồng bộ nhiều máy (không bắt buộc)').count()) > 0;
    }));
    expect(states.filter(Boolean)).toHaveLength(1);
  }).toPass({ timeout: 20_000 });

  // Xoá tài khoản từ A: dữ liệu trên máy giữ nguyên.
  await a.goto('/account');
  await a.getByRole('button', { name: 'Xoá tài khoản' }).click();
  await a.getByRole('button', { name: 'Xoá vĩnh viễn' }).click();
  await expect(a).toHaveURL(/\/settings/);
  await expect(a.getByText('Đăng nhập để đồng bộ nhiều máy (không bắt buộc)')).toBeVisible();
  await a.goto('/feeds');
  await expect(a.locator('.feeds-list').getByText('Blog', { exact: true })).toBeVisible();
  await signIn(a, email, password);
  await expect(a.getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng.');
});

test('bài đã lưu hiện trên máy khác dù feed đã đẩy bài ra (đồng bộ tóm tắt, ADR-021)', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'một project là đủ');
  test.setTimeout(90_000);
  const email = `e2e-saved-${Date.now()}@example.com`;
  const password = 'mat-khau-e2e-123';

  const a = await device(browser);
  await addFeed(a, 'https://blog.example.com/feed.xml');
  await a.goto('/');
  const save = a.locator('.card-wrap').filter({ hasText: 'Blog 2' }).locator('.act-save');
  await save.press('Enter');
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await a.getByRole('complementary').getByRole('link', { name: 'Đã lưu' }).click();
  await expect(a.getByText('Blog 2').first()).toBeVisible();
  await openLogin(a);
  await a.getByRole('tab', { name: 'Đăng ký' }).click();
  await a.getByLabel('Email').fill(email);
  await a.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await a.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(a.getByRole('main').getByText('Đã đồng bộ', { exact: true })).toBeVisible({ timeout: 15_000 });

  // Máy B: feed giờ chỉ còn bài mới, "Blog 2" đã bị đẩy ra.
  const b = await device(browser);
  await b.route('https://blog.example.com/feed.xml', (r) =>
    r.fulfill({ body: rss('Mới', 'blog.example.com').replaceAll('blog.example.com-', 'new-'), contentType: 'application/rss+xml', headers: { 'access-control-allow-origin': '*' } })
  );
  await signIn(b, email, password);
  await expect(b).toHaveURL(/\/account/);
  await b.goto('/saved');
  const card = b.locator('.card-wrap').filter({ hasText: 'Blog 2' });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.locator('a.a-card').click();
  await expect(b.locator('.reader-title')).toHaveText('Blog 2');
  await expect(b.getByRole('link', { name: /Mở bài gốc/ })).toHaveAttribute('href', 'https://blog.example.com/2');
});
