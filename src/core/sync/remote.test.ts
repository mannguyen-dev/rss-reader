import { describe, expect, it } from 'vitest';
import { batchErrorStatus, coalesce, deviceName, fromRemote, remoteId, snapshotToArticle, toRemote } from './remote';
import type { OutboxEntry } from '../db/schema';

const entry = (over: Partial<OutboxEntry>): OutboxEntry => ({
  collection: 'feeds', recordId: 'f1', op: 'upsert', payload: {}, createdAt: 1, tries: 0, ...over
});

describe('remoteId', () => {
  it('cố định, 15 ký tự hex, khác theo chủ sở hữu và collection', async () => {
    const a = await remoteId('u1', 'feeds', 'f1');
    expect(a).toMatch(/^[a-f0-9]{15}$/);
    expect(await remoteId('u1', 'feeds', 'f1')).toBe(a);
    expect(await remoteId('u2', 'feeds', 'f1')).not.toBe(a);
    expect(await remoteId('u1', 'folders', 'f1')).not.toBe(a);
  });
});

describe('toRemote', () => {
  it('nguồn: kèm owner, clientUpdatedAt, thư mục', async () => {
    const w = await toRemote('u1', entry({ payload: { url: 'https://a.com/f', title: 'A', folderId: 'd1', updatedAt: 5 } }));
    expect(w).toMatchObject({ collection: 'feeds', body: { owner: 'u1', clientUpdatedAt: 5, clientId: 'f1', url: 'https://a.com/f', title: 'A', folderClientId: 'd1', deleted: false } });
  });

  it('nguồn: tuỳ chọn toàn bài chỉ nhận open/prefetch, còn lại gửi rỗng', async () => {
    const on = await toRemote('u1', entry({ payload: { url: 'https://a.com/f', fullText: 'prefetch', updatedAt: 1 } }));
    expect(on?.body.fullText).toBe('prefetch');
    const off = await toRemote('u1', entry({ payload: { url: 'https://a.com/f', fullText: '<script>', updatedAt: 1 } }));
    expect(off?.body.fullText).toBe('');
  });

  it('bỏ qua nguồn không có URL hợp lệ; xoá có URL thì gửi deleted', async () => {
    expect(await toRemote('u1', entry({ op: 'delete', payload: { deleted: true, updatedAt: 1 } }))).toBeUndefined();
    expect(await toRemote('u1', entry({ payload: { url: 'javascript:alert(1)' } }))).toBeUndefined();
    const del = await toRemote('u1', entry({ op: 'delete', payload: { url: 'https://a.com/f', deleted: true, updatedAt: 2 } }));
    expect(del?.body.deleted).toBe(true);
  });

  it('trạng thái bài và cài đặt', async () => {
    const s = await toRemote('u1', entry({ collection: 'item_states', recordId: 'ab12', payload: { read: true, saved: true, savedAt: 3, hidden: false, position: 0.5, updatedAt: 4 } }));
    expect(s?.body).toEqual({ owner: 'u1', clientUpdatedAt: 4, articleId: 'ab12', read: true, saved: true, savedAt: 3, hidden: false, position: 0.5 });
    const st = await toRemote('u1', entry({ collection: 'settings', recordId: 'ui.prefs', payload: { value: { a: 1 }, updatedAt: 1 } }));
    expect(st?.body).toMatchObject({ key: 'ui.prefs', value: { a: 1 } });
  });
});

describe('fromRemote', () => {
  const base = { id: 'x', owner: 'u1', updated: '2026-01-01 00:00:00.000Z', clientUpdatedAt: 7 };
  it('kiểm tra dữ liệu từ server', () => {
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'ftp://x' })).toBeUndefined();
    expect(fromRemote('feeds', { ...base, url: 'https://a.com' })).toBeUndefined();
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'https://a.com', title: '', folderClientId: '' })).toEqual({
      collection: 'feeds', key: 'f1', updatedAt: 7, deleted: false, value: { id: 'f1', url: 'https://a.com', title: 'https://a.com' }
    });
  });

  it('nguồn: tuỳ chọn toàn bài từ server', () => {
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'https://a.com', fullText: 'open' })?.value).toMatchObject({ fullText: 'open' });
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'https://a.com', fullText: 'x' })?.value).not.toHaveProperty('fullText');
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'https://a.com', muted: true })?.value).toMatchObject({ muted: true });
    expect(fromRemote('feeds', { ...base, clientId: 'f1', url: 'https://a.com', muted: 'yes' })?.value).not.toHaveProperty('muted');
  });

  it('trạng thái bài: savedAt chỉ khi đã lưu, position âm bị chặn', () => {
    const r = fromRemote('item_states', { ...base, articleId: 'ab', read: 'yes', saved: true, savedAt: 0, hidden: false, position: -3 });
    expect(r?.value).toEqual({ articleId: 'ab', read: false, saved: true, savedAt: 7, hidden: false, updatedAt: 7 });
  });
});

describe('coalesce', () => {
  it('giữ bản mới nhất mỗi bản ghi, nhớ mọi seq', () => {
    const out = coalesce([
      entry({ seq: 3, recordId: 'a', payload: { v: 2 } }), entry({ seq: 1, recordId: 'a', payload: { v: 1 } }), entry({ seq: 2, recordId: 'b' })
    ]);
    expect(out.map((g) => [g.latest.recordId, g.latest.payload.v, g.seqs])).toEqual([['a', 2, [1, 3]], ['b', undefined, [2]]]);
  });
});

describe('deviceName', () => {
  it('nhận ra trình duyệt và hệ điều hành', () => {
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36').name).toBe('Chrome · Windows');
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')).toEqual({ name: 'Safari · iPhone', platform: 'iPhone' });
  });
});

describe('batchErrorStatus', () => {
  const batchErr = (inner: number) => ({
    status: 400,
    response: { data: { requests: { '20': { code: 'batch_request_failed', response: { status: inner } } } } }
  });
  it('lô bị từ chối vì một request con 429 → 429 (gửi lại sau)', () => {
    expect(batchErrorStatus(batchErr(429))).toBe(429);
  });
  it('request con 400 (dữ liệu hỏng) → giữ 400; lỗi khác giữ nguyên status', () => {
    expect(batchErrorStatus(batchErr(400))).toBe(400);
    expect(batchErrorStatus({ status: 401 })).toBe(401);
    expect(batchErrorStatus(new TypeError('Failed to fetch'))).toBeUndefined();
    expect(batchErrorStatus(null)).toBeUndefined();
  });
});

describe('snapshotToArticle', () => {
  const base = { feedId: 'f1', title: 'T', summary: 'S', publishedAt: 5 };
  it('dựng bài từ tóm tắt hợp lệ', () => {
    expect(snapshotToArticle('ab', { ...base, url: 'https://a.com/p' })).toMatchObject({ id: 'ab', feedId: 'f1', title: 'T', url: 'https://a.com/p', publishedAt: 5 });
  });
  it('bỏ link/ảnh/media không phải http(s), bỏ tóm tắt thiếu tiêu đề hoặc feedId lạ', () => {
    const a = snapshotToArticle('ab', { ...base, url: 'javascript:alert(1)', thumbUrl: 'data:x', media: { type: 'audio', url: 'file:///x' } })!;
    expect(a.url).toBeUndefined();
    expect(a.thumbUrl).toBeUndefined();
    expect(a.media).toBeUndefined();
    expect(snapshotToArticle('ab', { ...base, title: '' })).toBeUndefined();
    expect(snapshotToArticle('ab', { ...base, feedId: '../x' })).toBeUndefined();
    expect(snapshotToArticle('ab', 'chuỗi')).toBeUndefined();
  });
  it('tóm tắt là văn bản thuần: không thành HTML', () => {
    const a = snapshotToArticle('ab', { ...base, summary: '<img src=x onerror=alert(1)>' })!;
    expect(a.contentHtml).not.toContain('<img');
  });
  it('fromRemote: chỉ dựng bài khi còn đang lưu', () => {
    const r = { id: 'x', owner: 'u', updated: '', articleId: 'ab12', saved: false, article: base };
    expect(fromRemote('item_states', r)).not.toHaveProperty('article');
    expect(fromRemote('item_states', { ...r, saved: true })).toHaveProperty('article.title', 'T');
  });
});
