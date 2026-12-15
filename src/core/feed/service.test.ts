// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRivoDb, type Db } from '../db/db';
import * as repo from '../db/repo';
import { fetchDoc, FeedFetchError } from './fetcher';
import { addFeedFromInput, addFeedUrl, changeFeedUrl, importOpml, nextRetryAt, rediscover, refreshAll, refreshFeed, type FeedDeps } from './service';
import { ATOM_YOUTUBE, HTML_PAGE, RSS_PODCAST } from './fixtures';

type Route = { status?: number; body?: string; type?: string; headers?: Record<string, string> } | 'cors';
const PROXY = 'https://proxy.test';

/** fetch giả: route theo URL; 'cors' mô phỏng trình duyệt chặn CORS (TypeError). Ghi lại các URL đã gọi. */
function fakeFetch(routes: Record<string, Route>) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    let key = url;
    if (url.startsWith(PROXY + '/fetch?url=')) key = 'proxy:' + decodeURIComponent(url.slice(PROXY.length + 11));
    const r = routes[key] ?? routes[url];
    if (r === 'cors' || r === undefined) throw new TypeError('Failed to fetch');
    return new Response(r.body ?? '', {
      status: r.status ?? 200,
      headers: { 'content-type': r.type ?? 'application/xml', ...r.headers }
    });
  }) as typeof fetch;
  return { impl, calls };
}

let db: Db;
let n = 0;
beforeEach(async () => { db = await openRivoDb(`svc-${++n}`); });
afterEach(() => db.close());
const deps = (impl: typeof fetch, now = 1_000_000): FeedDeps => ({ db, fetchImpl: impl, proxyUrl: PROXY, now: () => now });

describe('fetchDoc', () => {
  it('gọi trực tiếp được thì không dùng proxy', async () => {
    const f = fakeFetch({ 'https://a.com/feed': { body: RSS_PODCAST } });
    const doc = await fetchDoc('https://a.com/feed', { fetchImpl: f.impl, proxyUrl: PROXY });
    expect(doc.viaProxy).toBe(false);
    expect(f.calls).toEqual(['https://a.com/feed']);
  });

  it('bị CORS → qua proxy', async () => {
    const f = fakeFetch({ 'https://a.com/feed': 'cors', 'proxy:https://a.com/feed': { body: RSS_PODCAST } });
    const doc = await fetchDoc('https://a.com/feed', { fetchImpl: f.impl, proxyUrl: PROXY });
    expect(doc.viaProxy).toBe(true);
    expect(f.calls[1]).toBe(`${PROXY}/fetch?url=${encodeURIComponent('https://a.com/feed')}`);
  });

  it('không có proxy → lỗi network; 404 → gone; lỗi riêng của proxy được đọc từ header', async () => {
    const f = fakeFetch({
      'https://a.com/x': 'cors', 'https://a.com/404': { status: 404 }, 'https://a.com/429': { status: 429 }, 'https://a.com/500': { status: 500 },
      'proxy:https://b.com/big': { status: 413, headers: { 'x-rivo-error': 'too-large' } }
    });
    await expect(fetchDoc('https://a.com/x', { fetchImpl: f.impl })).rejects.toMatchObject({ code: 'network' });
    await expect(fetchDoc('https://a.com/404', { fetchImpl: f.impl })).rejects.toMatchObject({ code: 'gone', status: 404 });
    // Trang chặn/giới hạn truy cập tự động (Reddit, YouTube) được báo riêng với lỗi máy chủ thường.
    await expect(fetchDoc('https://a.com/429', { fetchImpl: f.impl })).rejects.toMatchObject({ code: 'blocked', status: 429 });
    await expect(fetchDoc('https://a.com/500', { fetchImpl: f.impl })).rejects.toMatchObject({ code: 'http', status: 500 });
    await expect(fetchDoc('https://b.com/big', { fetchImpl: f.impl, proxyUrl: PROXY, viaProxy: true })).rejects.toBeInstanceOf(FeedFetchError);
    await expect(fetchDoc('https://b.com/big', { fetchImpl: f.impl, proxyUrl: PROXY, viaProxy: true })).rejects.toMatchObject({ code: 'too-large' });
  });
});

describe('addFeedFromInput', () => {
  it('URL feed trực tiếp → lưu nguồn + bài, có outbox', async () => {
    const f = fakeFetch({ 'https://pod.example.com/feed.xml': { body: RSS_PODCAST } });
    const r = await addFeedFromInput(deps(f.impl), 'pod.example.com/feed.xml');
    expect(r.type).toBe('added');
    if (r.type !== 'added') return;
    expect(r.feed).toMatchObject({ title: 'Tạp chí Âm thanh', kind: 'rss', siteUrl: 'https://pod.example.com/', viaProxy: false });
    expect(r.newArticles).toBe(2);
    expect((await repo.listArticles(db)).map((a) => a.title)).toEqual(['Tập 2: Đọc chậm & sâu', 'Tập 1']);
    expect((await repo.peekOutbox(db)).map((e) => e.collection)).toEqual(['feeds']);
  });

  it('URL kênh YouTube → đổi sang feed, nhận diện nền tảng', async () => {
    const feedUrl = 'https://www.youtube.com/feeds/videos.xml?channel_id=UCabc';
    const f = fakeFetch({ [feedUrl]: 'cors', ['proxy:' + feedUrl]: { body: ATOM_YOUTUBE } });
    const r = await addFeedFromInput(deps(f.impl), 'https://www.youtube.com/channel/UCabc');
    expect(r).toMatchObject({ type: 'added', feed: { platform: 'youtube', viaProxy: true, url: feedUrl } });
  });

  it('trang có nhiều feed → cho chọn; trang có 1 feed → tự thêm', async () => {
    const many = fakeFetch({ 'https://blog.example.com/': { body: HTML_PAGE, type: 'text/html' } });
    const r = await addFeedFromInput(deps(many.impl), 'blog.example.com');
    expect(r.type).toBe('choose');
    if (r.type === 'choose') expect(r.candidates).toHaveLength(3);

    const one = fakeFetch({
      'https://one.example.com/': { body: '<html><head><link rel="alternate" type="application/rss+xml" href="/rss"></head></html>', type: 'text/html' },
      'https://one.example.com/rss': { body: RSS_PODCAST }
    });
    expect((await addFeedFromInput(deps(one.impl), 'one.example.com')).type).toBe('added');
  });

  it('trang không khai báo feed → thử đường dẫn phổ biến', async () => {
    const f = fakeFetch({
      'https://plain.example.com/': { body: '<!doctype html><title>x</title>', type: 'text/html' },
      'https://plain.example.com/feed': { status: 404 },
      'https://plain.example.com/rss': { body: RSS_PODCAST }
    });
    expect((await addFeedFromInput(deps(f.impl), 'plain.example.com')).type).toBe('added');
  });

  it('đã có → exists; URL hỏng; nền tảng chưa hỗ trợ; không phải feed', async () => {
    const f = fakeFetch({
      'https://pod.example.com/feed.xml': { body: RSS_PODCAST },
      'https://nofeed.example.com/': { body: '<!doctype html>', type: 'text/html' }
    });
    await addFeedFromInput(deps(f.impl), 'https://pod.example.com/feed.xml');
    expect((await addFeedFromInput(deps(f.impl), 'https://pod.example.com/feed.xml')).type).toBe('exists');
    expect(await addFeedFromInput(deps(f.impl), 'javascript:alert(1)')).toEqual({ type: 'error', error: 'invalid-url' });
    expect(await addFeedFromInput(deps(f.impl), 'https://x.com/someone')).toMatchObject({ error: 'unsupported', unsupported: 'x' });
    expect(await addFeedFromInput(deps(f.impl), 'nofeed.example.com')).toEqual({ type: 'error', error: 'not-feed' });
  });

  it('addFeedUrl thêm feed đã chọn', async () => {
    const f = fakeFetch({ 'https://blog.example.com/feed.xml': { body: RSS_PODCAST } });
    expect((await addFeedUrl(deps(f.impl), 'https://blog.example.com/feed.xml')).type).toBe('added');
  });
});

describe('làm mới', () => {
  it('refreshFeed: thêm bài mới, ghi lỗi và tăng errorCount, hết lỗi thì reset', async () => {
    const ok = fakeFetch({ 'https://pod.example.com/feed.xml': { body: RSS_PODCAST } });
    const added = await addFeedFromInput(deps(ok.impl), 'https://pod.example.com/feed.xml');
    if (added.type !== 'added') throw new Error('setup');

    const bad = fakeFetch({ 'https://pod.example.com/feed.xml': { status: 500 } });
    expect(await refreshFeed(deps(bad.impl), added.feed)).toMatchObject({ error: 'http' });
    let feed = (await repo.listFeeds(db))[0]!;
    expect(feed).toMatchObject({ errorCount: 1, lastError: 'http' });

    expect(await refreshFeed(deps(ok.impl), feed)).toMatchObject({ newArticles: 0 });
    feed = (await repo.listFeeds(db))[0]!;
    expect(feed.errorCount).toBe(0);
    expect(feed.lastError).toBeUndefined();
    expect(await repo.peekOutbox(db)).toHaveLength(1); // trạng thái tải không đồng bộ
  });

  it('nextRetryAt giãn 1 → 2 → 4 … tối đa 24 giờ', () => {
    const H = 3_600_000;
    expect(nextRetryAt({ errorCount: 0, lastFetchedAt: 5 })).toBe(0);
    expect(nextRetryAt({ errorCount: 1, lastFetchedAt: 0 })).toBe(0);
    expect(nextRetryAt({ errorCount: 1, lastFetchedAt: 1 })).toBe(1 + H);
    expect(nextRetryAt({ errorCount: 3, lastFetchedAt: 1 })).toBe(1 + 4 * H);
    expect(nextRetryAt({ errorCount: 10, lastFetchedAt: 1 })).toBe(1 + 24 * H);
  });

  it('refreshAll bỏ qua nguồn chưa tới giờ thử lại, force thì không', async () => {
    const base = { kind: 'rss' as const, viaProxy: false, updatedAt: 0, title: 't' };
    await repo.saveFeed(db, { ...base, id: 'a', url: 'https://a.com/f', errorCount: 0 });
    await repo.saveFeed(db, { ...base, id: 'b', url: 'https://b.com/f', errorCount: 2, lastFetchedAt: 1_000_000 });
    const f = fakeFetch({ 'https://a.com/f': { body: RSS_PODCAST }, 'https://b.com/f': { body: RSS_PODCAST } });
    expect((await refreshAll(deps(f.impl, 1_000_001))).map((r) => r.feedId)).toEqual(['a']);
    expect((await refreshAll(deps(f.impl, 1_000_001), { force: true })).map((r) => r.feedId).sort()).toEqual(['a', 'b']);
  });
});

describe('OPML, dò lại, đổi URL', () => {
  it('importOpml tạo thư mục một lần, bỏ nguồn đã có', async () => {
    const f = fakeFetch({ 'https://a.com/f': { body: RSS_PODCAST } });
    await addFeedUrl(deps(f.impl), 'https://a.com/f');
    const r = await importOpml(deps(f.impl), [
      { url: 'https://a.com/f', title: 'A' },
      { url: 'https://b.com/f', title: 'B', folder: 'Tin' },
      { url: 'https://c.com/f', title: 'C', folder: 'tin' }
    ]);
    expect(r).toEqual({ added: 2, skipped: 1 });
    const folders = await repo.listFolders(db);
    expect(folders.map((x) => x.name)).toEqual(['Tin']);
    expect((await repo.listFeeds(db)).filter((x) => x.folderId === folders[0]!.id)).toHaveLength(2);
  });

  it('rediscover tìm địa chỉ feed khác trên trang chủ; changeFeedUrl tải lại', async () => {
    const f = fakeFetch({
      'https://blog.example.com/': { body: HTML_PAGE, type: 'text/html' },
      'https://blog.example.com/atom.xml': { body: RSS_PODCAST }
    });
    const feed = { id: 'x', url: 'https://blog.example.com/feed.xml', siteUrl: 'https://blog.example.com/', title: 'B', kind: 'rss' as const, errorCount: 3, viaProxy: false, updatedAt: 0 };
    await repo.saveFeed(db, feed);
    expect((await rediscover(deps(f.impl), feed))?.url).toBe('https://blog.example.com/atom.xml');
    expect(await changeFeedUrl(deps(f.impl), feed, 'https://blog.example.com/atom.xml')).toMatchObject({ newArticles: 2 });
    expect((await repo.listFeeds(db))[0]).toMatchObject({ url: 'https://blog.example.com/atom.xml', errorCount: 0 });
  });
});
