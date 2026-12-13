// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRivoDb, type Db } from '../db/db';
import * as repo from '../db/repo';
import type { Article, Feed } from '../db/schema';
import { decodeBody } from './fetcher';
import { extractArticle, FullTextFailure, loadFullText, looksGarbled, needsFullText, prefetchFullText, usableFullHtml } from './fulltext';
import { htmlToText } from './sanitize';

const PROXY = 'https://proxy.test';
const para = (n: number) =>
  Array.from({ length: n }, (_, i) => `<p>Đoạn ${i + 1}: phở là món ăn quen thuộc của người Việt, nước dùng ninh từ xương trong nhiều giờ để có vị ngọt thanh.</p>`).join('');

/** Trang báo kiểu Tuổi Trẻ: sapo + thân bài itemprop="articleBody", chung quanh là menu, bình luận, đăng ký nhận tin. */
const NEWS_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Quán phở - Tuổi Trẻ</title>
<script>window.evil = 1</script></head><body>
<header><nav><a href="/">Trang chủ</a><a href="/the-gioi.htm">Thế giới</a></nav></header>
<div class="author">TÂM DƯƠNG</div>
<h2 class="detail-sapo">Sáng chủ nhật, Ngày của Phở tiếp tục tấp nập thực khách.</h2>
<div class="detail-content" itemprop="articleBody">
  ${para(6)}
  <figure><img src="/img/pho.jpg" onerror="alert(1)" alt="Phở"><figcaption>Ảnh: Q.N.</figcaption></figure>
  <p><a href="javascript:alert(1)">bấm</a> <a href="/lien-quan.htm">Bài liên quan</a></p>
  <script>alert('x')</script>
</div>
<section class="comments">Câu hỏi cho chuyên gia Họ và tên Email Mã capcha</section>
<footer>Đăng ký ngay để nhận gói tin tức mới</footer>
</body></html>`;

/** Trang không có schema.org: Readability tự tìm phần nội dung. */
const BLOG_PAGE = `<!doctype html><html><head><title>Blog</title></head><body>
<div id="sidebar"><ul><li><a href="/a">A</a></li><li><a href="/b">B</a></li></ul></div>
<main><article><h1>Một bài blog</h1>${para(8)}</article></main>
<div class="share">Chia sẻ Facebook Twitter</div></body></html>`;

describe('extractArticle', () => {
  it('trang báo có articleBody: lấy sapo + thân bài, bỏ tác giả/bình luận/footer, URL tuyệt đối, sạch XSS', async () => {
    const out = (await extractArticle(NEWS_PAGE, 'https://tuoitre.vn/quan-pho-123.htm'))!;
    const text = htmlToText(out);
    expect(text).toContain('Ngày của Phở tiếp tục tấp nập');
    expect(text).toContain('Đoạn 6');
    expect(text).not.toContain('TÂM DƯƠNG');
    expect(text).not.toContain('Mã capcha');
    expect(text).not.toContain('Đăng ký ngay');
    expect(out).toContain('src="https://tuoitre.vn/img/pho.jpg"');
    expect(out).toContain('href="https://tuoitre.vn/lien-quan.htm"');
    expect(out).not.toMatch(/<script|onerror|javascript:/i);
  });

  it('trang không có schema.org vẫn tách được nhờ Readability', async () => {
    const out = (await extractArticle(BLOG_PAGE, 'https://blog.test/bai'))!;
    expect(htmlToText(out)).toContain('Đoạn 8');
    expect(htmlToText(out)).not.toContain('Chia sẻ Facebook');
  });

  it('trang có <base href> riêng: URL tương đối tính theo nó', async () => {
    const html = BLOG_PAGE.replace('<head>', '<head><base href="https://cdn.blog.test/x/">').replace('<h1>', '<figure><img src="a.jpg"></figure><h1>');
    expect(await extractArticle(html, 'https://blog.test/bai')).toContain('src="https://cdn.blog.test/x/a.jpg"');
  });

  it('trang quá ngắn (đăng nhập, paywall) → undefined', async () => {
    expect(await extractArticle('<html><body><form>Đăng nhập để đọc tiếp</form></body></html>', 'https://x.test/')).toBeUndefined();
  });
});

describe('needsFullText', () => {
  const base = { url: 'https://a.test/1', contentHtml: '<p>Tóm tắt ngắn.</p>' };
  it('chỉ khi bài chỉ có tóm tắt, có link, không phải media và chưa tải', () => {
    expect(needsFullText(base)).toBe(true);
    expect(needsFullText({ ...base, contentHtml: para(10) })).toBe(false);
    expect(needsFullText({ ...base, url: undefined })).toBe(false);
    expect(needsFullText({ ...base, fullHtml: '<p>x</p>' })).toBe(false);
    expect(needsFullText({ ...base, media: { type: 'audio', url: 'https://a.test/a.mp3' } })).toBe(false);
  });
});

describe('decodeBody', () => {
  const latin = new Uint8Array([0x63, 0x61, 0x66, 0xe9]); // "café" trong windows-1252
  it('theo charset trong Content-Type, rồi <meta charset>, mặc định UTF-8', () => {
    expect(decodeBody(latin, 'text/html; charset=windows-1252')).toBe('café');
    const html = new TextEncoder().encode('<meta charset="windows-1252">');
    expect(decodeBody(new Uint8Array([...html, ...latin]), 'text/html')).toBe('<meta charset="windows-1252">café');
    expect(decodeBody(new TextEncoder().encode('Phở'), '')).toBe('Phở');
    expect(decodeBody(new TextEncoder().encode('Phở'), 'text/html; charset=khong-co')).toBe('Phở');
  });
});

let db: Db;
let n = 0;
beforeEach(async () => {
  db = await openRivoDb(`fulltext-${++n}`);
});
afterEach(() => db.close());

const article = (id: string, feedId: string, publishedAt: number): Article => ({
  id, feedId, guid: id, url: `https://tuoitre.vn/${id}.htm`, title: id, publishedAt,
  summary: 'Tóm tắt', contentHtml: '<p>Tóm tắt</p>', fetchedAt: publishedAt
});
const feed = (id: string, fullText?: Feed['fullText']): Feed => ({
  id, url: `https://${id}.test/rss`, title: id, kind: 'rss', errorCount: 0, viaProxy: false, updatedAt: 1, ...(fullText ? { fullText } : {})
});

/** fetch giả: chỉ trả trang bài khi đi qua proxy; ghi lại URL đã gọi. */
function proxyFetch(page = NEWS_PAGE, fail = new Set<string>()) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (!url.startsWith(PROXY)) throw new TypeError('Failed to fetch');
    const target = decodeURIComponent(url.slice(url.indexOf('url=') + 4));
    if (fail.has(target)) return new Response('', { status: 502 });
    return new Response(new TextEncoder().encode(page), { headers: { 'content-type': 'text/html; charset=utf-8', 'x-final-url': target } });
  }) as typeof fetch;
  return { impl, calls };
}

describe('loadFullText', () => {
  it('tải trang gốc qua proxy, lưu toàn bài; làm mới feed sau đó không làm mất toàn bài', async () => {
    await repo.putArticles(db, [article('a1', 'f1', 10)]);
    const f = proxyFetch();
    const a = await loadFullText({ db, proxyUrl: PROXY, fetchImpl: f.impl }, (await repo.getArticle(db, 'a1'))!);
    expect(f.calls).toEqual([`${PROXY}/fetch?url=${encodeURIComponent('https://tuoitre.vn/a1.htm')}`]);
    expect(htmlToText(a.fullHtml!)).toContain('Đoạn 6');
    await repo.putArticles(db, [article('a1', 'f1', 10)]);
    expect((await repo.getArticle(db, 'a1'))!.fullHtml).toBe(a.fullHtml);
  });

  it('lỗi: không tải được → network; trang không phải bài → not-article; offline → offline', async () => {
    await repo.putArticles(db, [article('a1', 'f1', 10)]);
    const a1 = (await repo.getArticle(db, 'a1'))!;
    const code = (p: Promise<unknown>) => p.then(() => 'ok', (e: FullTextFailure) => e.code);
    expect(await code(loadFullText({ db, proxyUrl: PROXY, fetchImpl: proxyFetch(NEWS_PAGE, new Set([a1.url!])).impl }, a1))).toBe('network');
    expect(await code(loadFullText({ db, proxyUrl: PROXY, fetchImpl: proxyFetch('<p>404</p>').impl }, a1))).toBe('not-article');
    const onLine = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine')!;
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    try {
      expect(await code(loadFullText({ db, proxyUrl: PROXY, fetchImpl: proxyFetch().impl }, a1))).toBe('offline');
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
      Object.defineProperty(Navigator.prototype, 'onLine', onLine);
    }
  });
});

describe('prefetchFullText', () => {
  it('chỉ nguồn bật "tải trước", bài mới nhất trước, tối đa limit, bỏ qua bài lỗi', async () => {
    await repo.putArticles(db, [article('p1', 'pre', 1), article('p2', 'pre', 2), article('p3', 'pre', 3), article('o1', 'open', 4)]);
    const f = proxyFetch(NEWS_PAGE, new Set(['https://tuoitre.vn/p3.htm']));
    const done = await prefetchFullText({ db, proxyUrl: PROXY, fetchImpl: f.impl }, [feed('pre', 'prefetch'), feed('open', 'open')], 2);
    expect(done).toBe(1);
    expect(f.calls.map((u) => decodeURIComponent(u).split('/').pop())).toEqual(['p3.htm', 'p2.htm']);
    expect((await repo.getArticle(db, 'p2'))!.fullHtml).toBeTruthy();
    expect((await repo.getArticle(db, 'o1'))!.fullHtml).toBeUndefined();
  });
});

describe('nội dung hỏng do dữ liệu nén bị đọc như chữ', () => {
  const garbled = '<p>' + '��u0�;4�|jM��'.repeat(40) + '</p>';
  const real = '<p>' + 'Những lưu ý với cổ phiếu HNX chuyển sàn sang HOSE. '.repeat(30) + '</p>';

  it('looksGarbled nhận ra văn bản đầy U+FFFD, bỏ qua văn bản thật có lẻ tẻ một ký tự', () => {
    expect(looksGarbled(garbled)).toBe(true);
    expect(looksGarbled(real)).toBe(false);
    expect(looksGarbled(real + '�')).toBe(false);
  });

  it('toàn bài hỏng đã lưu bị bỏ qua để tải lại', () => {
    const a = { contentHtml: '<p>Tóm tắt ngắn.</p>', url: 'https://vneconomy.vn/a.htm', fullHtml: garbled };
    expect(usableFullHtml(a)).toBeUndefined();
    expect(needsFullText(a)).toBe(true);
    expect(usableFullHtml({ fullHtml: real })).toBe(real);
    expect(needsFullText({ ...a, fullHtml: real })).toBe(false);
  });

  it('extractArticle từ chối trang hỏng', async () => {
    const page = `<!doctype html><html><head><title>x</title></head><body><article>${garbled}${garbled}</article></body></html>`;
    expect(await extractArticle(page, 'https://vneconomy.vn/a.htm')).toBeUndefined();
  });
});
