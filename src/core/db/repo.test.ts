import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRivoDb, DB_VERSION, type Db } from './db';
import type { Article, Feed } from './schema';
import * as repo from './repo';

let db: Db;
let n = 0;
let now = 1_000_000;

beforeEach(async () => {
  repo.clock.now = () => now;
  db = await openRivoDb(`test-${++n}`);
});
afterEach(() => db.close());

const feed = (over: Partial<Feed> = {}): Feed => ({
  id: 'f1', url: 'https://example.com/feed.xml', title: 'Example', kind: 'rss',
  errorCount: 0, viaProxy: false, updatedAt: 0, ...over
});
const article = (over: Partial<Article> = {}): Article => ({
  id: 'a1', feedId: 'f1', guid: 'g1', title: 'A', publishedAt: 100, summary: '', contentHtml: '', fetchedAt: 1, ...over
});

describe('schema', () => {
  it('tạo đủ store và index ở phiên bản hiện tại', () => {
    expect(db.version).toBe(DB_VERSION);
    expect([...db.objectStoreNames].sort()).toEqual(
      ['articles', 'feeds', 'folders', 'meta', 'outbox', 'settings', 'states', 'watermarks']
    );
    const tx = db.transaction('articles');
    expect([...tx.store.indexNames].sort()).toEqual(['by_feed_published', 'by_published']);
  });
});

describe('ghi có đồng bộ → outbox', () => {
  it('saveFeed ghi nguồn và đúng một mục outbox chỉ chứa phần cấu hình', async () => {
    await repo.saveFeed(db, feed({ lastOkAt: 5 }));
    const box = await repo.peekOutbox(db);
    expect(box).toHaveLength(1);
    expect(box[0]).toMatchObject({ collection: 'feeds', recordId: 'f1', op: 'upsert' });
    expect(box[0]?.payload).toEqual({ url: 'https://example.com/feed.xml', title: 'Example', folderId: null, fullText: null, muted: false, updatedAt: now });
  });

  it('updateFeedStatus không tạo mục outbox', async () => {
    await repo.saveFeed(db, feed());
    await repo.updateFeedStatus(db, 'f1', { viaProxy: true, errorCount: 2, lastError: 'http' });
    await repo.updateFeedStatus(db, 'f1', { lastError: undefined, errorCount: 0 });
    expect(await repo.peekOutbox(db)).toHaveLength(1);
    const f = (await repo.listFeeds(db))[0];
    expect(f).toMatchObject({ viaProxy: true, errorCount: 0 });
    expect(f && 'lastError' in f).toBe(false);
  });

  it('saveSetting bỏ qua khi giá trị không đổi', async () => {
    expect(await repo.saveSetting(db, 'prefs', { lang: 'vi' })).toBe(true);
    expect(await repo.saveSetting(db, 'prefs', { lang: 'vi' })).toBe(false);
    expect(await repo.saveSetting(db, 'prefs', { lang: 'en' })).toBe(true);
    expect(await repo.getSetting(db, 'prefs')).toEqual({ lang: 'en' });
    expect(await repo.peekOutbox(db)).toHaveLength(2);
  });

  it('removeOutbox xoá các mục đã đẩy', async () => {
    await repo.setRead(db, 'a1', true);
    await repo.setSaved(db, 'a1', true);
    const box = await repo.peekOutbox(db);
    await repo.removeOutbox(db, [box[0]!.seq!]);
    expect(await repo.peekOutbox(db)).toHaveLength(1);
  });
});

describe('thư mục', () => {
  it('xoá thư mục thì nguồn chuyển ra ngoài, không mất', async () => {
    const folder = await repo.saveFolder(db, { name: '  Tin công nghệ ' });
    expect(folder.name).toBe('Tin công nghệ');
    await repo.saveFeed(db, feed({ folderId: folder.id }));
    await repo.deleteFolder(db, folder.id);
    expect(await repo.listFolders(db)).toEqual([]);
    const f = (await repo.listFeeds(db))[0];
    expect(f?.folderId).toBeUndefined();
  });

  it('từ chối tên rỗng', async () => {
    await expect(repo.saveFolder(db, { name: '   ' })).rejects.toThrow('folder-name-empty');
  });
});

describe('bài viết', () => {
  it('putArticles bỏ trùng theo id và giữ fetchedAt, publishedAt lần đầu', async () => {
    expect(await repo.putArticles(db, [article({ fetchedAt: 1 })])).toBe(1);
    expect(await repo.putArticles(db, [article({ title: 'Sửa', fetchedAt: 9, publishedAt: 999 }), article({ id: 'a2' })])).toBe(1);
    const a = await repo.getArticle(db, 'a1');
    expect(a).toMatchObject({ title: 'Sửa', fetchedAt: 1, publishedAt: 100 });
  });

  it('listArticles: mới nhất trước, lọc theo nguồn, phân trang', async () => {
    await repo.putArticles(db, [
      article({ id: 'a', publishedAt: 1 }),
      article({ id: 'b', publishedAt: 3 }),
      article({ id: 'c', publishedAt: 2, feedId: 'f2' })
    ]);
    expect((await repo.listArticles(db)).map((a) => a.id)).toEqual(['b', 'c', 'a']);
    expect((await repo.listArticles(db, { feedId: 'f1' })).map((a) => a.id)).toEqual(['b', 'a']);
    expect((await repo.listArticles(db, { before: 3, limit: 1 })).map((a) => a.id)).toEqual(['c']);
  });

  it('pruneArticles: bài đã đọc quá hạn, mọi bài quá hạn tối đa; giữ bài đã lưu; deleteFeed giữ bài đã lưu', async () => {
    await repo.saveFeed(db, feed());
    await repo.putArticles(db, [
      article({ id: 'ancient', guid: 'g0', publishedAt: 1 }),
      article({ id: 'old', guid: 'g1', publishedAt: 5 }),
      article({ id: 'oldUnread', guid: 'g2', publishedAt: 6 }),
      article({ id: 'kept', guid: 'g3', publishedAt: 2 }),
      article({ id: 'new', guid: 'g4', publishedAt: 50 })
    ]);
    await repo.setSaved(db, 'kept', true);
    await repo.setRead(db, 'old', true);
    await repo.setRead(db, 'new', true);
    expect(await repo.pruneArticles(db, { readBefore: 10, anyBefore: 3 })).toBe(2);
    expect((await repo.listArticles(db)).map((a) => a.id).sort()).toEqual(['kept', 'new', 'oldUnread']);
    expect((await repo.getState(db, 'old'))?.read).toBe(true);
    await repo.deleteFeed(db, 'f1');
    expect((await repo.listArticles(db)).map((a) => a.id)).toEqual(['kept']);
    expect(await repo.listFeeds(db)).toEqual([]);
  });
});

describe('trạng thái đọc', () => {
  it('đã lưu: savedAt được đặt và bỏ khi bỏ lưu', async () => {
    now = 5;
    await repo.setSaved(db, 'x', true);
    now = 7;
    await repo.setSaved(db, 'y', true);
    expect(await repo.listSavedIds(db)).toEqual(['y', 'x']);
    const s = await repo.setSaved(db, 'x', false);
    expect(s.savedAt).toBeUndefined();
    expect(await repo.listSavedIds(db)).toEqual(['y']);
  });

  it('isRead: cờ read, mốc đã đọc hết, và đánh dấu chưa đọc sau mốc', async () => {
    now = 1000;
    const wm = await repo.markFeedRead(db, 'f1', 500);
    expect(repo.isRead({ publishedAt: 400 }, undefined, wm)).toBe(true);
    expect(repo.isRead({ publishedAt: 600 }, undefined, wm)).toBe(false);
    now = 2000;
    const unread = await repo.setRead(db, 'a', false);
    expect(repo.isRead({ publishedAt: 400 }, unread, wm)).toBe(false);
    expect(repo.isRead({ publishedAt: 600 }, await repo.setRead(db, 'b', true), wm)).toBe(true);
  });
});

describe('listStream / libraryStats', () => {
  beforeEach(async () => {
    await repo.putArticles(db, [
      article({ id: 'a', publishedAt: 5 }),
      article({ id: 'b', publishedAt: 4, media: { type: 'audio', url: 'https://x/a.mp3' } }),
      article({ id: 'c', publishedAt: 3, feedId: 'f2' }),
      article({ id: 'd', publishedAt: 2 }),
      article({ id: 'e', publishedAt: 1, feedId: 'f2' })
    ]);
    await repo.setRead(db, 'a', true);
    await repo.setHidden(db, 'd', true);
    await repo.setSaved(db, 'd', true);
  });

  it('lọc theo bộ lọc, nguồn, media; bài ẩn chỉ hiện ở Đã lưu', async () => {
    const ids = async (q: repo.StreamQuery) => (await repo.listStream(db, q)).map((i) => i.article.id);
    expect(await ids({})).toEqual(['a', 'b', 'c', 'e']);
    expect(await ids({ filter: 'unread' })).toEqual(['b', 'c', 'e']);
    expect(await ids({ filter: 'saved' })).toEqual(['d']);
    expect(await ids({ feedIds: ['f2'] })).toEqual(['c', 'e']);
    expect(await ids({ mediaOnly: true })).toEqual(['b']);
    expect(await ids({ limit: 2 })).toEqual(['a', 'b']);
    expect(await ids({ before: 4 })).toEqual(['c', 'e']);
    expect((await repo.listStream(db, {}))[0]).toMatchObject({ read: true });
  });

  it('libraryStats', async () => {
    expect(await repo.libraryStats(db)).toEqual({
      total: 4, saved: 1, unreadByFeed: { f1: 1, f2: 2 }, unreadMediaByFeed: { f1: 1 }
    });
  });
});

describe('getStreamItem', () => {
  it('trả bài + trạng thái, tính đã đọc theo watermark; không có thì undefined', async () => {
    await repo.saveFeed(db, feed());
    await repo.putArticles(db, [article({ id: 'a1', publishedAt: 100 })]);
    expect(await repo.getStreamItem(db, 'zz')).toBeUndefined();
    expect((await repo.getStreamItem(db, 'a1'))?.read).toBe(false);
    await repo.markFeedRead(db, 'f1', 200);
    expect((await repo.getStreamItem(db, 'a1'))?.read).toBe(true);
    await repo.setSaved(db, 'a1', true);
    const it = await repo.getStreamItem(db, 'a1');
    expect(it?.state?.saved).toBe(true);
    expect(it?.article.id).toBe('a1');
  });
});

describe('listSaved / searchArticles', () => {
  it('bài đã lưu: mới lưu trước, gồm bài đã ẩn', async () => {
    await repo.saveFeed(db, feed());
    await repo.putArticles(db, [article({ id: 'a1', guid: 'g1' }), article({ id: 'a2', guid: 'g2', publishedAt: 200 })]);
    now = 10; await repo.setSaved(db, 'a1', true);
    now = 20; await repo.setSaved(db, 'a2', true);
    await repo.setHidden(db, 'a2', true);
    expect((await repo.listSaved(db)).map((i) => i.article.id)).toEqual(['a2', 'a1']);
    await repo.setSaved(db, 'a2', false);
    expect((await repo.listSaved(db)).map((i) => i.article.id)).toEqual(['a1']);
  });

  it('tìm theo hàm khớp, lọc chưa đọc/đã lưu, bỏ bài ẩn chưa lưu, đếm số bài đã quét', async () => {
    await repo.saveFeed(db, feed());
    await repo.putArticles(db, [
      article({ id: 'a1', guid: 'g1', title: 'PWA một', publishedAt: 100 }),
      article({ id: 'a2', guid: 'g2', title: 'PWA hai', publishedAt: 200 }),
      article({ id: 'a3', guid: 'g3', title: 'Khác', publishedAt: 300 }),
      article({ id: 'a4', guid: 'g4', title: 'PWA ẩn', publishedAt: 400 })
    ]);
    await repo.setHidden(db, 'a4', true);
    await repo.setRead(db, 'a2', true);
    await repo.setSaved(db, 'a1', true);
    const match = (a: { title: string }) => a.title.includes('PWA');
    const all = await repo.searchArticles(db, { match });
    expect(all.items.map((i) => i.article.id)).toEqual(['a2', 'a1']);
    expect(all.scanned).toBe(4);
    expect((await repo.searchArticles(db, { match, filter: 'unread' })).items.map((i) => i.article.id)).toEqual(['a1']);
    expect((await repo.searchArticles(db, { match, filter: 'saved' })).items.map((i) => i.article.id)).toEqual(['a1']);
  });
});
