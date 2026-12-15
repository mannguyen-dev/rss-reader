import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const YT = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
<title>Kênh Lập trình</title><link rel="alternate" href="https://www.youtube.com/channel/UC123"/>
${[1, 2].map((i) => `<entry><id>yt:video:abcdefghij${i}</id><yt:videoId>abcdefghij${i}</yt:videoId><title>Video ${i}</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=abcdefghij${i}"/><published>${new Date(Date.now() - i * 3_600_000).toISOString()}</published>
<media:group><media:description>Hướng dẫn PWA.
0:00 Giới thiệu
1:30 Tạo manifest
4:10 Service Worker</media:description></media:group></entry>`).join('')}
</feed>`;

const POD = `<?xml version="1.0"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><title>Podcast Khởi nghiệp</title><link>https://pod.example.com/</link>
<item><title>Tập 43: Định giá</title><guid>ep43</guid><pubDate>${new Date(Date.now() - 3_600_000).toUTCString()}</pubDate>
<description>&lt;p&gt;Ghi chú tập 43.&lt;/p&gt;</description><enclosure url="https://pod.example.com/43.wav" type="audio/wav" length="1"/><itunes:duration>120</itunes:duration></item>
</channel></rss>`;

/** WAV im lặng 120 giây, 8 kHz mono 8-bit: đủ để trình duyệt phát và tua. */
function silentWav(seconds = 120): Buffer {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}

async function setup(page: Page, url: string, body: string) {
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://feeds.example.com/**', (r) => r.fulfill({ body, contentType: 'application/xml', headers: cors }));
  // Hỗ trợ Range như máy chủ podcast thật, để trình duyệt tua được.
  const wav = silentWav();
  await page.route('https://pod.example.com/43.wav', (r) => {
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()['range'] ?? '');
    const headers = { ...cors, 'accept-ranges': 'bytes', 'content-type': 'audio/wav' };
    if (!m) return r.fulfill({ body: wav, headers });
    const start = Number(m[1]);
    const end = m[2] ? Math.min(Number(m[2]), wav.length - 1) : wav.length - 1;
    return r.fulfill({ status: 206, body: wav.subarray(start, end + 1), headers: { ...headers, 'content-range': `bytes ${start}-${end}/${wav.length}` } });
  });
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: '<!doctype html><title>yt</title>', contentType: 'text/html' }));
  await page.route('https://i.ytimg.com/**', (r) => r.fulfill({ status: 404 }));
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Bỏ qua, tự thêm sau' }).click();
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill(url);
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);
  await page.goto('/s/media');
}

test('video YouTube: chỉ nhúng khi bấm phát, có chương, nhúng qua youtube-nocookie', async ({ page }) => {
  await setup(page, 'https://feeds.example.com/yt.xml', YT);
  const card = page.locator('.card-wrap').first();
  await expect(card).toContainText('Video');
  await card.locator('a.a-card').click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Chương' })).toBeVisible();
  await page.getByRole('button', { name: /Tới 1:30 · Tạo manifest/ }).click();
  const frame = page.locator('.video-host iframe');
  await expect(frame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghij1\?.*start=90/);
  // Đường dự phòng khi YouTube chặn trình phát nhúng.
  await expect(page.getByRole('link', { name: 'Mở trên YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdefghij1&t=90s');
  await expect(page.locator('.more-media').getByRole('link', { name: /Video 2/ })).toBeVisible();

  // Phím p bắt đầu phát video chưa phát (nhúng trình phát).
  await page.locator('.more-media').getByRole('link', { name: /Video 2/ }).click();
  await expect(page.getByRole('button', { name: 'Phát: Video 2' })).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.locator('.video-host iframe')).toHaveAttribute('src', /embed\/abcdefghij2\?/);
});

test('video phát nền: rời màn video vẫn xem tiếp ở thẻ nổi, không tải lại, quay về thì về đúng ô', async ({ page }) => {
  await setup(page, 'https://feeds.example.com/yt.xml', YT);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await page.getByRole('button', { name: 'Phát: Video 1' }).click();
  const host = page.locator('.video-host');
  const frame = host.locator('iframe');
  await expect(frame).toHaveAttribute('src', /embed\/abcdefghij1\?/);
  // Ở màn của video: khung phủ đúng ô video.
  await expect(host).toHaveClass(/is-docked/);
  const slot = await page.locator('.video-frame').boundingBox();
  const docked = await host.boundingBox();
  expect(Math.abs(slot!.x - docked!.x)).toBeLessThan(2);
  expect(Math.abs(slot!.y - docked!.y)).toBeLessThan(2);
  expect(Math.abs(slot!.width - docked!.width)).toBeLessThan(2);
  await frame.evaluate((el) => el.setAttribute('data-mark', 'same'));

  // Rời sang danh sách: thành thẻ nổi, vẫn là khung cũ (không tải lại video).
  await page.goBack();
  await expect(page).toHaveURL(/\/s\/media$/);
  const float = page.locator('.video-host.video-float');
  await expect(float).toBeVisible();
  await expect(float.locator('iframe')).toHaveAttribute('data-mark', 'same');
  await expect(float.getByRole('link', { name: /Video 1/ })).toBeVisible();
  const box = (await float.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  // Khung video đủ lớn theo yêu cầu của YouTube (≥ 200 px).
  expect((await float.locator('.video-host-frame').boundingBox())!.height).toBeGreaterThanOrEqual(199);
  // Không đè thanh điều hướng dưới (điện thoại).
  const nav = page.locator('.bottom-nav');
  if (await nav.isVisible()) expect(box.y + box.height).toBeLessThanOrEqual((await nav.boundingBox())!.y + 1);

  // Bấm vào thẻ: về màn video, khung lại phủ ô video, vẫn không tải lại.
  await float.getByRole('link', { name: /Video 1/ }).click();
  await expect(host).toHaveClass(/is-docked/);
  await expect(frame).toHaveAttribute('data-mark', 'same');
  await expect(page.getByRole('button', { name: 'Phát: Video 1' })).toHaveCount(0);

  // Rời lần nữa rồi đóng: khung bị gỡ, ô video về ảnh bìa.
  await page.goBack();
  await page.locator('.video-float').getByRole('button', { name: 'Đóng video' }).click();
  await expect(page.locator('.video-host')).toHaveCount(0);
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await expect(page.getByRole('button', { name: 'Phát: Video 1' })).toBeVisible();
});

test('podcast: phát, tua, tốc độ, mini player khi rời màn, nhớ vị trí', async ({ page }) => {
  await setup(page, 'https://feeds.example.com/pod.xml', POD);
  const card = page.locator('.card-wrap').first();
  await expect(card).toContainText('Podcast');
  await expect(card).toContainText('2:00');
  await card.locator('a.a-card').click();
  const view = page.locator('.audio-view');
  await expect(view.getByText('Ghi chú tập 43.')).toBeVisible();

  // Phím p: phát / tạm dừng tập đang mở.
  await page.keyboard.press('p');
  await expect(view.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeVisible();
  await page.keyboard.press('p');
  await expect(view.getByRole('button', { name: 'Phát', exact: true })).toBeVisible();
  await view.getByRole('button', { name: 'Phát', exact: true }).click();
  await expect(view.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeVisible();
  await view.getByRole('button', { name: 'Tới 30 giây' }).click();
  await expect(view.locator('.audio-times span').first()).toHaveText(/^0:3\d$/);
  await view.getByRole('button', { name: /Tốc độ phát/ }).click();
  await expect(view.getByRole('button', { name: /Tốc độ phát/ })).toHaveText('1,25×');
  await view.getByRole('button', { name: 'Hẹn giờ tắt: tắt' }).click();
  await expect(view.getByRole('button', { name: 'Tắt sau 15 phút' })).toBeVisible();

  await page.getByRole('link', { name: 'Quay lại danh sách' }).click();
  const mini = page.getByRole('region', { name: 'Trình phát nhỏ' });
  await expect(mini).toContainText('Tập 43: Định giá');
  await mini.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(mini.getByRole('button', { name: 'Phát', exact: true })).toBeVisible();
  // Ở màn khác, phím p điều khiển trình phát nhỏ.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('p');
  await expect(mini.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await page.keyboard.press('p');
  await expect(mini.getByRole('button', { name: 'Phát', exact: true })).toBeVisible();
  await expect(page.locator('.card-wrap').first()).toContainText(/Còn [12] phút/);
  await mini.getByRole('button', { name: 'Tắt trình phát' }).click();
  await expect(mini).toBeHidden();
});

for (const width of [1440, 1000]) {
  test(`trình phát nhỏ không đè nút điều hướng ở ${width}px`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'Chỉ kiểm tra khổ tablet/desktop');
    await page.setViewportSize({ width, height: 800 });
    await setup(page, 'https://feeds.example.com/pod.xml', POD);
    await page.locator('.card-wrap').first().locator('a.a-card').click();
    const view = page.locator('.audio-view');
    await view.getByRole('button', { name: 'Phát', exact: true }).click();
    await expect(view.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Quay lại danh sách' }).click();

    const mini = page.getByRole('region', { name: 'Trình phát nhỏ' });
    await expect(mini).toHaveCount(1);
    await expect(mini).toContainText('Tập 43: Định giá');
    const box = (await mini.boundingBox())!;
    if (width >= 1200) {
      // Desktop: thẻ "Đang phát" nằm trong sidebar, ngay trên dòng đồng bộ và các nút.
      const side = (await page.locator('.sidebar').boundingBox())!;
      const foot = (await page.locator('.side-foot').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(side.x);
      expect(box.x + box.width).toBeLessThanOrEqual(side.x + side.width);
      expect(box.y + box.height).toBeLessThanOrEqual(foot.y);
      await expect(page.locator('.sidebar').getByRole('link', { name: 'Cài đặt' })).toBeVisible();
      // Có nút tua ngay trên thẻ.
      await mini.getByRole('button', { name: 'Tới 30 giây' }).click();
      await expect(mini).toContainText(/0:3\d/);
    } else {
      // Tablet: trình phát nổi ở góc phải, không đè rail.
      const rail = (await page.locator('.rail').boundingBox())!;
      expect(box.x).toBeGreaterThan(rail.x + rail.width);
      expect(Math.round(box.x + box.width)).toBeGreaterThan(width - 40);
    }
    await mini.getByRole('button', { name: 'Tắt trình phát' }).click();
    await expect(mini).toHaveCount(0);
  });
}

const LONG = `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog Dài</title><link>https://long.example.com/</link>
<item><title>Bài dài</title><link>https://long.example.com/1</link><guid>long-1</guid><pubDate>${new Date(Date.now() - 600_000).toUTCString()}</pubDate>
<description>${Array.from({ length: 60 }, (_, k) => `&lt;p&gt;Đoạn ${k} của một bài rất dài để cuộn được trên mọi kích thước màn hình.&lt;/p&gt;`).join('')}</description></item>
</channel></rss>`;

test('màn đọc khi có trình phát: thanh chân ở đáy màn, trình phát dưới các nút (điện thoại) hoặc cùng một hàng dẹp (desktop), tiến độ đọc cập nhật khi cuộn', async ({ page }) => {
  await page.route('https://long.example.com/**', (r) => r.fulfill({ body: LONG, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' } }));
  await setup(page, 'https://feeds.example.com/pod.xml', POD);
  await page.goto('/feeds/add');
  await page.getByLabel('URL trang web hoặc URL RSS').fill('https://long.example.com/rss');
  await page.getByRole('button', { name: 'Tìm' }).click();
  await expect(page).toHaveURL(/\/feeds$/);

  await page.goto('/s/media');
  await page.locator('.card-wrap').first().locator('a.a-card').click();
  await page.locator('.audio-view').getByRole('button', { name: 'Phát', exact: true }).click();
  // Đi trong app (không tải lại trang) để trình phát vẫn chạy.
  await page.evaluate(() => {
    const a = document.createElement('a');
    a.href = '/';
    document.body.append(a);
    a.click();
  });
  await page.locator('.a-card', { hasText: 'Bài dài' }).click();
  await expect(page.locator('.reader-title')).toHaveText('Bài dài');
  const mini = page.getByRole('region', { name: 'Trình phát nhỏ' });
  await expect(mini).toBeVisible();

  const vh = page.viewportSize()!.height;
  const foot = (await page.locator('.reader-foot').boundingBox())!;
  const box = (await mini.boundingBox())!;
  expect(Math.round(foot.y + foot.height)).toBeGreaterThanOrEqual(vh - 1);
  const next = (await page.getByRole('button', { name: 'Bài tiếp' }).boundingBox())!;
  if (page.viewportSize()!.width >= 1200) {
    // Desktop: trình phát ở sidebar (thẻ "Đang phát"), thanh chân màn đọc không có trình phát.
    const side = (await page.locator('.sidebar').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(side.x + side.width);
    await expect(page.locator('.reader-foot .mini-player')).toBeHidden();
  } else if (page.viewportSize()!.width >= 768) {
    // Tablet: trình phát trong thanh chân, một hàng dẹp bên trái các nút.
    expect(box.y).toBeGreaterThanOrEqual(foot.y);
    expect(box.x + box.width).toBeLessThanOrEqual(next.x);
    expect(foot.height).toBeLessThanOrEqual(60);
  } else {
    // Điện thoại: trình phát trong thanh chân, dưới các nút.
    expect(box.y).toBeGreaterThanOrEqual(foot.y);
    expect(box.y).toBeGreaterThanOrEqual(next.y + next.height);
  }
  await expect(page.getByRole('region', { name: 'Trình phát nhỏ' })).toHaveCount(1);

  await expect(page.locator('.reader-status')).toContainText('0%');
  await page.locator('.reader-body p', { hasText: 'Đoạn 59' }).scrollIntoViewIfNeeded();
  await expect(page.locator('.reader-status')).not.toContainText(/^0%/);
  await expect(page.locator('.reader-status')).toContainText(/(9\d|100)%/);
});
