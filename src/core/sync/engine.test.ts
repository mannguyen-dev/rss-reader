import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRivoDb, type Db } from '../db/db';
import type { Article, Feed, SyncCollection } from '../db/schema';
import * as repo from '../db/repo';
import { SyncEngine, resetCursors, type SyncClient, type SyncStatus } from './engine';
import type { RemoteRecord, RemoteWrite } from './remote';

// Server giả trong bộ nhớ: upsert theo id, `updated` tăng dần, kiểm tra như API rule (owner) và dữ liệu (400).
class FakeServer {
  records = new Map<string, RemoteRecord & { collection: SyncCollection }>();
  tick = 0;
  calls = 0;
  failNext?: number;
  listeners = new Set<(c: SyncCollection, r: RemoteRecord) => void>();

  client(userId: string): SyncClient {
    return {
      userId,
      list: async (c, since) =>
        [...this.records.values()].filter((r) => r.collection === c && r.owner === userId && r.updated >= since).sort((a, b) => a.updated.localeCompare(b.updated)),
      upsert: async (writes: RemoteWrite[]) => {
        this.calls++;
        if (this.failNext) {
          const status = this.failNext;
          this.failNext = undefined;
          throw Object.assign(new Error('fail'), { status });
        }
        if (writes.some((w) => w.body.owner !== userId || w.body.name === 'BAD')) throw Object.assign(new Error('bad'), { status: 400 });
        for (const w of writes) {
          const updated = `2026-01-01 00:00:${String(++this.tick).padStart(6, '0')}`;
          // Như PocketBase: upsert bản ghi đã có chỉ đổi các trường được gửi.
          const r = { ...this.records.get(w.id), ...w.body, id: w.id, owner: userId, updated, collection: w.collection } as RemoteRecord & { collection: SyncCollection };
          this.records.set(w.id, r);
          for (const fn of this.listeners) fn(w.collection, r);
        }
      },
      subscribe: async (c, cb) => {
        const fn = (cc: SyncCollection, r: RemoteRecord) => cc === c && r.owner === userId && cb(r);
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
      }
    };
  }
}

let n = 0;
let now = 1000;
const dbs: Db[] = [];
const open = async () => {
  const db = await openRivoDb(`engine-${++n}`);
  dbs.push(db);
  return db;
};
const feed = (over: Partial<Feed> = {}): Feed => ({
  id: 'f1', url: 'https://example.com/feed.xml', title: 'Example', kind: 'rss', errorCount: 0, viaProxy: false, updatedAt: 0, ...over
});

beforeEach(() => {
  repo.clock.now = () => ++now;
});
afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
});

const article = (over: Partial<Article> = {}): Article => ({
  id: 'abc9', feedId: 'f1', guid: 'g9', url: 'https://example.com/p/9', title: 'Bài đã lưu', publishedAt: 500,
  summary: 'Tóm tắt <ngắn>', contentHtml: '<p>Toàn văn</p>', thumbUrl: 'https://example.com/i.jpg', fetchedAt: 1,
  media: { type: 'audio', url: 'https://example.com/a.mp3', duration: 120 }, ...over
});

describe('SyncEngine', () => {
  it('bài đã lưu hiện trên máy khác dù máy đó không tải được bài (feed đã đẩy bài ra)', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    await repo.saveFeed(a, feed());
    await repo.putArticles(a, [article()]);
    await repo.setSaved(a, 'abc9', true);
    await new SyncEngine(a, server.client('u1')).syncNow();
    const rec = [...server.records.values()].find((r) => r.collection === 'item_states')!;
    // Không gửi toàn văn.
    expect(JSON.stringify(rec.article)).not.toContain('Toàn văn');

    await new SyncEngine(b, server.client('u1')).syncNow();
    const saved = await repo.listSaved(b);
    expect(saved.map((x) => x.article.title)).toEqual(['Bài đã lưu']);
    const got = saved[0]!.article;
    expect(got).toMatchObject({ url: 'https://example.com/p/9', feedId: 'f1', thumbUrl: 'https://example.com/i.jpg', media: { type: 'audio', url: 'https://example.com/a.mp3' } });
    // Tóm tắt là văn bản: ký tự HTML bị thoát, không thành thẻ.
    expect(got.contentHtml).not.toContain('<ngắn>');
    expect(got.contentHtml).toContain('&lt;ngắn&gt;');
  });

  it('đánh dấu đã đọc sau khi lưu không xoá tóm tắt trên server; bỏ lưu thì xoá', async () => {
    const server = new FakeServer();
    const a = await open();
    const ea = new SyncEngine(a, server.client('u1'));
    await repo.putArticles(a, [article()]);
    await repo.setSaved(a, 'abc9', true);
    await ea.syncNow();
    await a.delete('articles', 'abc9');
    await repo.setRead(a, 'abc9', true);
    await ea.syncNow();
    const rec = () => [...server.records.values()].find((r) => r.collection === 'item_states')!;
    expect((rec().article as { title?: string }).title).toBe('Bài đã lưu');
    await repo.setSaved(a, 'abc9', false);
    await ea.syncNow();
    expect(rec().article).toBeNull();
  });

  it('gửi bù tóm tắt cho bài đã lưu từ trước, chỉ một lần', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    await repo.putArticles(a, [article()]);
    await repo.setSaved(a, 'abc9', true);
    // Bản cũ: trạng thái đã lên server nhưng không có tóm tắt.
    const old = new SyncEngine(a, server.client('u1'));
    await old.push();
    for (const r of server.records.values()) delete r.article;
    await repo.setMeta(a, 'sync.savedSnapshot.v1', undefined);
    await new SyncEngine(b, server.client('u1')).syncNow();
    expect(await repo.listSaved(b)).toEqual([]);

    const ea = new SyncEngine(a, server.client('u1'));
    await ea.start();
    ea.stop();
    const eb = new SyncEngine(b, server.client('u1'));
    await eb.syncNow();
    expect((await repo.listSaved(b)).map((x) => x.article.title)).toEqual(['Bài đã lưu']);
    const calls = server.calls;
    await ea.start();
    ea.stop();
    expect(server.calls).toBe(calls);
  });

  it('máy vừa bỏ lưu (mới hơn) không nhận lại bài từ tóm tắt cũ', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    await repo.putArticles(a, [article()]);
    await repo.setSaved(a, 'abc9', true);
    await new SyncEngine(a, server.client('u1')).syncNow();
    await repo.setSaved(b, 'abc9', false);
    await new SyncEngine(b, server.client('u1')).pull();
    expect(await b.get('articles', 'abc9')).toBeUndefined();
  });


  it('hai máy hội tụ: nguồn, thư mục, trạng thái đọc, xoá', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    const ea = new SyncEngine(a, server.client('u1'));
    const eb = new SyncEngine(b, server.client('u1'));
    const folder = await repo.saveFolder(a, { name: 'Tech' });
    await repo.saveFeed(a, feed({ folderId: folder.id }));
    await repo.setRead(a, 'abc1', true);
    await ea.syncNow();
    expect(await repo.peekOutbox(a)).toEqual([]);

    await eb.syncNow();
    expect((await repo.listFeeds(b)).map((f) => [f.id, f.folderId])).toEqual([['f1', folder.id]]);
    expect((await repo.listFolders(b)).map((f) => f.name)).toEqual(['Tech']);
    expect((await repo.getState(b, 'abc1'))?.read).toBe(true);

    await repo.deleteFeed(b, 'f1');
    await eb.syncNow();
    await ea.syncNow();
    expect(await repo.listFeeds(a)).toEqual([]);
  });

  it('bản sửa sau thắng giữa hai máy', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    const ea = new SyncEngine(a, server.client('u1'));
    const eb = new SyncEngine(b, server.client('u1'));
    await repo.saveFeed(a, feed({ title: 'A1' }));
    await ea.syncNow();
    await eb.syncNow();
    await repo.saveFeed(b, { ...(await b.get('feeds', 'f1'))!, title: 'B-older' });
    await repo.saveFeed(a, { ...(await a.get('feeds', 'f1'))!, title: 'A-newer' });
    await ea.syncNow();
    await eb.syncNow(); // b kéo bản mới hơn của a: bản chờ cũ hơn của b bị bỏ, không đẩy đè lên server
    await ea.syncNow();
    expect((await a.get('feeds', 'f1'))!.title).toBe('A-newer');
    expect((await b.get('feeds', 'f1'))!.title).toBe('A-newer');
    expect([...server.records.values()].find((r) => r.collection === 'feeds')?.title).toBe('A-newer');
    expect(await repo.peekOutbox(b)).toEqual([]);
  });

  it('realtime áp thay đổi từ máy khác ngay và báo onApplied', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    const applied: number[] = [];
    const ea = new SyncEngine(a, server.client('u1'), { pushDelay: 5 });
    const eb = new SyncEngine(b, server.client('u1'), { onApplied: (r) => applied.push(r.changed) });
    await ea.start();
    await eb.start();
    await repo.setSaved(a, 'abc2', true);
    await new Promise((r) => setTimeout(r, 60));
    expect((await repo.getState(b, 'abc2'))?.saved).toBe(true);
    expect(applied.length).toBeGreaterThan(0);
    ea.stop();
    eb.stop();
  });

  it('không thấy dữ liệu của người khác', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    await repo.saveFeed(a, feed());
    await new SyncEngine(a, server.client('u1')).syncNow();
    await new SyncEngine(b, server.client('u2')).syncNow();
    expect(await repo.listFeeds(b)).toEqual([]);
  });

  it('một bản ghi bị server từ chối không làm kẹt cả outbox', async () => {
    const server = new FakeServer();
    const a = await open();
    await repo.saveFolder(a, { name: 'BAD' });
    await repo.saveFolder(a, { name: 'Good' });
    await new SyncEngine(a, server.client('u1')).syncNow();
    expect(await repo.peekOutbox(a)).toEqual([]);
    expect([...server.records.values()].map((r) => r.name)).toEqual(['Good']);
  });

  it('server báo 429 (rate limit): chờ rồi gửi lại, không báo lỗi; quá số lần thì giữ outbox', async () => {
    const server = new FakeServer();
    const a = await open();
    await repo.saveFeed(a, feed());
    const waits: number[] = [];
    const sleep = async (ms: number) => void waits.push(ms);
    const statuses: SyncStatus[] = [];
    server.failNext = 429;
    await new SyncEngine(a, server.client('u1'), { sleep, onStatus: (s) => statuses.push(s) }).syncNow();
    expect(waits).toEqual([1000]);
    expect(statuses.at(-1)).toMatchObject({ phase: 'idle', pending: 0 });
    expect(server.records.size).toBe(1);

    await repo.saveFolder(a, { name: 'F' });
    const client = server.client('u1');
    const always429 = { ...client, upsert: async () => { throw Object.assign(new Error('rate'), { status: 429 }); } };
    await new SyncEngine(a, always429, { sleep, onStatus: (s) => statuses.push(s) }).syncNow();
    expect(waits.length).toBe(6);
    expect(statuses.at(-1)).toMatchObject({ phase: 'error', error: 'server', pending: 1 });
  });

  it('lỗi mạng giữ outbox; lỗi xác thực báo onAuthError', async () => {
    const server = new FakeServer();
    const a = await open();
    const statuses: SyncStatus[] = [];
    let authErrors = 0;
    const e = new SyncEngine(a, server.client('u1'), { onStatus: (s) => statuses.push(s), onAuthError: () => authErrors++ });
    await repo.saveFeed(a, feed());
    const client = server.client('u1');
    const failing = new SyncEngine(a, { ...client, upsert: async () => { throw new TypeError('Failed to fetch'); } }, { onStatus: (s) => statuses.push(s) });
    await failing.syncNow();
    expect(statuses.at(-1)).toMatchObject({ phase: 'error', error: 'network', pending: 1 });
    server.failNext = 401;
    await e.syncNow();
    expect(statuses.at(-1)).toMatchObject({ phase: 'error', error: 'auth' });
    expect(authErrors).toBe(1);
    await e.syncNow();
    expect(statuses.at(-1)).toMatchObject({ phase: 'idle', pending: 0 });
  });

  it('kéo theo con trỏ: lần sau chỉ lấy bản mới; resetCursors kéo lại từ đầu', async () => {
    const server = new FakeServer();
    const [a, b] = [await open(), await open()];
    await repo.saveFeed(a, feed());
    await new SyncEngine(a, server.client('u1')).syncNow();
    const client = server.client('u1');
    const seen: string[] = [];
    const spy: SyncClient = { ...client, list: async (c, since) => { if (c === 'feeds') seen.push(since); return client.list(c, since); } };
    const eb = new SyncEngine(b, spy);
    await eb.syncNow();
    await eb.syncNow();
    expect(seen[0]).toBe('');
    expect(seen[1]).not.toBe('');
    await resetCursors(b);
    await eb.syncNow();
    expect(seen[2]).toBe('');
  });
});
