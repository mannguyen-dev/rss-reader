import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRivoDb, type Db } from './db';
import type { Article, Feed } from './schema';
import * as repo from './repo';
import { applyRemote, backupJson, localCounts, snapshotToOutbox, unionState, wipeSyncable } from './syncRepo';
import type { LocalFromRemote } from '../sync/remote';

let db: Db;
let n = 0;
const now = 1_000_000;

beforeEach(async () => {
  repo.clock.now = () => now;
  db = await openRivoDb(`sync-${++n}`);
});
afterEach(() => db.close());

const feed = (over: Partial<Feed> = {}): Feed => ({
  id: 'f1', url: 'https://example.com/feed.xml', title: 'Example', kind: 'rss', errorCount: 0, viaProxy: false, updatedAt: 0, ...over
});
const article = (over: Partial<Article> = {}): Article => ({
  id: 'a1', feedId: 'f1', guid: 'g1', title: 'A', publishedAt: 100, summary: '', contentHtml: '', fetchedAt: 1, ...over
});
const rFeed = (key: string, updatedAt: number, over: Partial<{ url: string; title: string; folderId: string; deleted: boolean }> = {}): LocalFromRemote => ({
  collection: 'feeds', key, updatedAt, deleted: over.deleted ?? false,
  value: { id: key, url: over.url ?? 'https://example.com/feed.xml', title: over.title ?? 'Remote', ...(over.folderId ? { folderId: over.folderId } : {}) }
});
const rState = (key: string, updatedAt: number, read: boolean, saved = false): LocalFromRemote => ({
  collection: 'item_states', key, updatedAt, deleted: false, value: { articleId: key, read, saved, hidden: false, updatedAt, ...(saved ? { savedAt: updatedAt } : {}) }
});

describe('applyRemote', () => {
  it('không tạo mục outbox, tạo nguồn mới với trạng thái tải mặc định', async () => {
    const res = await applyRemote(db, [rFeed('r1', 50, { folderId: 'd1' })]);
    expect(res.newFeeds).toEqual(['r1']);
    expect(await repo.peekOutbox(db)).toEqual([]);
    expect(await db.get('feeds', 'r1')).toMatchObject({ id: 'r1', title: 'Remote', folderId: 'd1', kind: 'rss', errorCount: 0, updatedAt: 50 });
  });

  it('bản sửa sau thắng; giữ trạng thái tải trên máy', async () => {
    await db.put('feeds', feed({ updatedAt: 100, lastOkAt: 7, title: 'Local' }));
    await applyRemote(db, [rFeed('f1', 90, { title: 'Older' })]);
    expect((await db.get('feeds', 'f1'))?.title).toBe('Local');
    const res = await applyRemote(db, [rFeed('f1', 200, { title: 'Newer' })]);
    expect(res.newFeeds).toEqual([]);
    expect(await db.get('feeds', 'f1')).toMatchObject({ title: 'Newer', lastOkAt: 7, updatedAt: 200 });
  });

  it('thay đổi chưa gửi không bị bản server cũ hơn hoặc bằng đè lên', async () => {
    repo.clock.now = () => 300;
    await repo.setRead(db, 'a1', true);
    await applyRemote(db, [rState('a1', 300, false)]);
    expect((await db.get('states', 'a1'))?.read).toBe(true);
    await applyRemote(db, [rState('a1', 400, false)]);
    expect((await db.get('states', 'a1'))?.read).toBe(false);
  });

  it('xoá từ server: xoá mềm nguồn và bài chưa lưu', async () => {
    await db.put('feeds', feed({ updatedAt: 10 }));
    await db.put('articles', article());
    await db.put('articles', article({ id: 'a2', guid: 'g2' }));
    await db.put('states', { articleId: 'a2', read: false, saved: true, savedAt: 1, hidden: false, updatedAt: 1 });
    await applyRemote(db, [rFeed('f1', 20, { deleted: true })]);
    expect((await db.get('feeds', 'f1'))?.deletedAt).toBe(20);
    expect((await db.getAll('articles')).map((a) => a.id)).toEqual(['a2']);
  });

  it('bỏ qua bản xoá của bản ghi không có trên máy', async () => {
    const res = await applyRemote(db, [rFeed('zz', 20, { deleted: true }), { collection: 'folders', key: 'd9', updatedAt: 1, deleted: true, value: { id: 'd9', name: 'x', order: 0 } }]);
    expect(res.changed).toBe(0);
    expect(await db.getAll('feeds')).toEqual([]);
  });

  it('nguồn trùng URL khác id: chuyển sang id tài khoản, kèm bài và mốc đã đọc', async () => {
    await repo.saveFeed(db, feed({ id: 'local', updatedAt: 0 }));
    await db.put('articles', article({ feedId: 'local' }));
    await db.put('watermarks', { feedId: 'local', readBefore: 99, updatedAt: 5 });
    await applyRemote(db, [rFeed('acc', 2_000_000, { title: 'Acc' })]);
    expect(await db.get('feeds', 'local')).toBeUndefined();
    expect(await db.get('feeds', 'acc')).toMatchObject({ title: 'Acc' });
    expect((await db.get('articles', 'a1'))?.feedId).toBe('acc');
    expect(await db.get('watermarks', 'acc')).toMatchObject({ readBefore: 99 });
    const box = await repo.peekOutbox(db);
    // Bản id cũ bị xoá trên server (kèm URL), mốc đọc được đẩy dưới id mới; không còn mục cũ của 'local'.
    expect(box.map((e) => [e.collection, e.recordId, e.payload.deleted ?? false])).toEqual([
      ['feeds', 'local', true], ['watermarks', 'acc', false]
    ]);
    expect(box[0]?.payload.url).toBe('https://example.com/feed.xml');
  });

  it('gộp lần đầu: đã đọc/đã lưu ở bên nào cũng giữ, mốc đọc lấy xa hơn', async () => {
    await db.put('states', { articleId: 'a1', read: true, saved: false, hidden: false, updatedAt: 500 });
    await db.put('states', { articleId: 'a2', read: false, saved: false, hidden: false, position: 30, updatedAt: 500 });
    await db.put('watermarks', { feedId: 'f1', readBefore: 50, updatedAt: 500 });
    await applyRemote(db, [
      rState('a1', 100, false, true),
      { collection: 'item_states', key: 'a2', updatedAt: 900, deleted: false, value: { articleId: 'a2', read: true, saved: false, hidden: false, position: 10, updatedAt: 900 } },
      { collection: 'watermarks', key: 'f1', updatedAt: 100, deleted: false, value: { feedId: 'f1', readBefore: 80, updatedAt: 100 } }
    ], { union: true });
    expect(await db.get('states', 'a1')).toMatchObject({ read: true, saved: true, savedAt: 100 });
    expect(await db.get('states', 'a2')).toMatchObject({ read: true, position: 30 });
    expect((await db.get('watermarks', 'f1'))?.readBefore).toBe(80);
  });

  it('báo các khoá cài đặt đã đổi', async () => {
    const res = await applyRemote(db, [{ collection: 'settings', key: 'ui.prefs', updatedAt: 5, deleted: false, value: { key: 'ui.prefs', value: { theme: 'dark' }, updatedAt: 5 } }]);
    expect(res.settings).toEqual(['ui.prefs']);
    expect(await repo.getSetting(db, 'ui.prefs')).toEqual({ theme: 'dark' });
  });
});

describe('unionState', () => {
  it('giữ savedAt khi một bên đã lưu', () => {
    const a = { articleId: 'x', read: false, saved: false, hidden: false, updatedAt: 1 };
    expect(unionState(a, { ...a, saved: true, savedAt: 9, updatedAt: 2 })).toEqual({ articleId: 'x', read: false, saved: true, savedAt: 9, hidden: false, updatedAt: 2 });
  });
});

describe('snapshot, đếm, xoá, sao lưu', () => {
  beforeEach(async () => {
    await db.put('folders', { id: 'd1', name: 'Tech', order: 0, updatedAt: 1 });
    await db.put('folders', { id: 'd2', name: 'Old', order: 1, updatedAt: 1, deletedAt: 2 });
    await db.put('feeds', feed({ folderId: 'd1', updatedAt: 3 }));
    await db.put('articles', article());
    await db.put('states', { articleId: 'a1', read: true, saved: true, savedAt: 4, hidden: false, updatedAt: 4 });
    await db.put('watermarks', { feedId: 'f1', readBefore: 9, updatedAt: 5 });
    await db.put('settings', { key: 'ui.prefs', value: { lang: 'vi' }, updatedAt: 6 });
    await db.add('outbox', { collection: 'feeds', recordId: 'gone', op: 'upsert', payload: {}, createdAt: 1, tries: 0 });
  });

  it('snapshotToOutbox thay outbox bằng toàn bộ dữ liệu còn sống', async () => {
    expect(await snapshotToOutbox(db)).toBe(5);
    const box = await repo.peekOutbox(db);
    expect(box.map((e) => `${e.collection}:${e.recordId}`).sort()).toEqual(['feeds:f1', 'folders:d1', 'item_states:a1', 'settings:ui.prefs', 'watermarks:f1']);
    expect(box.find((e) => e.collection === 'feeds')?.payload).toEqual({ url: 'https://example.com/feed.xml', title: 'Example', folderId: 'd1', fullText: null, muted: false, updatedAt: 3 });
  });

  it('localCounts, backupJson, wipeSyncable (giữ bài)', async () => {
    expect(await localCounts(db)).toEqual({ feeds: 1, saved: 1, read: 1 });
    const backup = JSON.parse(await backupJson(db));
    expect(backup).toMatchObject({ app: 'rivo', version: 1 });
    expect(backup.feeds).toHaveLength(1);
    await wipeSyncable(db);
    expect(await localCounts(db)).toEqual({ feeds: 0, saved: 0, read: 0 });
    expect(await db.count('outbox')).toBe(0);
    expect(await db.count('articles')).toBe(1);
  });
});
