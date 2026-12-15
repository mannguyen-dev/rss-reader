import type { Db } from './db';
import type { Feed, ItemState, OutboxEntry, SyncCollection } from './schema';
import { clock, feedPayload, getMeta } from './repo';
import { articleSnapshot, type LocalFromRemote } from '../sync/remote';

// Ghi dữ liệu nhận từ server vào máy. Khác repo.ts: KHÔNG tạo mục outbox (tránh đẩy ngược lại),
// trừ khi gộp lần đầu tạo ra giá trị mới cần gửi lên.

export interface ApplyResult {
  changed: number;
  /** Nguồn mới nhận từ tài khoản: cần tải bài. */
  newFeeds: string[];
  /** Có đổi cài đặt (ui.prefs…): cần nạp lại tuỳ chọn. */
  settings: string[];
}

const STORES = ['folders', 'feeds', 'states', 'watermarks', 'settings', 'outbox', 'articles'] as const;

function outboxEntry(collection: SyncCollection, recordId: string, payload: Record<string, unknown>): OutboxEntry {
  return { collection, recordId, op: 'upsert', payload, createdAt: clock.now(), tries: 0 };
}

/**
 * Áp các bản ghi từ server. Luật: bản sửa sau thắng (clientUpdatedAt so với updatedAt trên máy, kể cả thay đổi
 * chưa gửi trong outbox); hoà thì giữ bản trên máy.
 * union = gộp lần đầu: đã đọc / đã lưu / mốc đã đọc ở bên nào cũng giữ. Sau đó gọi snapshotToOutbox để đẩy phần gộp lên.
 * Nguồn trùng URL nhưng khác id (thêm trên hai máy) luôn được gộp làm một, dùng id của tài khoản.
 */
export async function applyRemote(db: Db, items: LocalFromRemote[], opts: { union?: boolean } = {}): Promise<ApplyResult> {
  const res: ApplyResult = { changed: 0, newFeeds: [], settings: [] };
  if (!items.length) return res;
  const tx = db.transaction(STORES, 'readwrite') as Tx;
  const outbox = tx.objectStore('outbox');
  const pending = new Map<string, number>();
  const pendingSeqs = new Map<string, number[]>();
  for (const e of (await outbox.getAll()) as OutboxEntry[]) {
    const k = `${e.collection}\n${e.recordId}`;
    pending.set(k, Math.max(pending.get(k) ?? 0, Number(e.payload.updatedAt) || e.createdAt));
    pendingSeqs.set(k, [...(pendingSeqs.get(k) ?? []), e.seq!]);
  }
  // Bản server thắng: thay đổi cũ hơn đang chờ gửi phải bỏ, nếu không nó sẽ đè bản mới trên server.
  const applied = async (it: LocalFromRemote) => {
    res.changed++;
    const k = `${it.collection}\n${it.key}`;
    for (const seq of pendingSeqs.get(k) ?? []) await outbox.delete(seq);
    pendingSeqs.delete(k);
    pending.delete(k);
  };
  const localWins = (it: LocalFromRemote, localUpdatedAt = 0): boolean => {
    const p = pending.get(`${it.collection}\n${it.key}`);
    // Bằng nhau = chính bản đã có (thường là bản máy này vừa đẩy, quay về qua realtime): bỏ qua.
    return Math.max(localUpdatedAt, p ?? 0) >= it.updatedAt;
  };

  for (const it of items) {
    switch (it.collection) {
      case 'folders': {
        const store = tx.objectStore('folders');
        const local = await store.get(it.key);
        if (local && localWins(it, local.updatedAt)) break;
        if (it.deleted) {
          if (!local || local.deletedAt) break;
          await store.put({ ...local, deletedAt: it.updatedAt, updatedAt: it.updatedAt });
        } else {
          await store.put({ ...it.value, updatedAt: it.updatedAt });
        }
        await applied(it);
        break;
      }
      case 'feeds': {
        const store = tx.objectStore('feeds');
        let local = await store.get(it.key);
        if ((!local || local.deletedAt) && !it.deleted) {
          const twin = (await store.index('by_url').getAll(it.value.url)).find((f: Feed) => !f.deletedAt && f.id !== it.key);
          if (twin) {
            local = await rekeyFeed(tx, twin, it.key);
            if (twin.updatedAt > it.updatedAt) {
              // Bản trên máy mới hơn: giữ, và đẩy lên dưới id của tài khoản.
              await outbox.add(outboxEntry('feeds', it.key, feedPayload(local)));
              break;
            }
          }
        }
        if (local && localWins(it, local.updatedAt)) break;
        if (it.deleted) {
          if (!local || local.deletedAt) break;
          await store.put({ ...local, deletedAt: it.updatedAt, updatedAt: it.updatedAt });
          await dropUnsavedArticles(tx, it.key);
        } else {
          const alive = local && !local.deletedAt ? local : undefined;
          const next: Feed = {
            ...(alive ?? { id: it.key, kind: 'rss', errorCount: 0, viaProxy: false }),
            id: it.key, url: it.value.url, title: it.value.title, updatedAt: it.updatedAt
          };
          if (it.value.folderId) next.folderId = it.value.folderId;
          else delete next.folderId;
          if (it.value.fullText) next.fullText = it.value.fullText;
          else delete next.fullText;
          if (it.value.muted) next.muted = true;
          else delete next.muted;
          delete next.deletedAt;
          if (!alive) res.newFeeds.push(it.key);
          await store.put(next);
        }
        await applied(it);
        break;
      }
      case 'item_states': {
        const store = tx.objectStore('states');
        const local = await store.get(it.key);
        // Bài đã lưu ở máy khác mà máy này không có (feed đã đẩy bài ra): dựng từ tóm tắt. Không áp khi máy này
        // vừa bỏ lưu (mới hơn). Áp cả khi trạng thái hoà, vì tóm tắt có thể được gửi bù sau trạng thái.
        const stillSaved = !local || local.saved || local.updatedAt <= it.updatedAt;
        if (it.article && stillSaved && !(await tx.objectStore('articles').get(it.key))) {
          await tx.objectStore('articles').put(it.article);
          res.changed++;
        }
        if (opts.union && local) {
          await store.put(unionState(local, it.value));
        } else {
          if (local && localWins(it, local.updatedAt)) break;
          await store.put(it.value);
        }
        await applied(it);
        break;
      }
      case 'watermarks': {
        if (it.deleted) break;
        const store = tx.objectStore('watermarks');
        const local = await store.get(it.key);
        if (local && (opts.union ? local.readBefore >= it.value.readBefore : localWins(it, local.updatedAt))) break;
        await store.put(it.value);
        await applied(it);
        break;
      }
      case 'settings': {
        const store = tx.objectStore('settings');
        const local = await store.get(it.key);
        if (local && localWins(it, local.updatedAt)) break;
        await store.put(it.value);
        res.settings.push(it.key);
        await applied(it);
        break;
      }
    }
  }
  await tx.done;
  return res;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- transaction nhiều store của idb khó gõ kiểu gọn; chỉ dùng nội bộ file này
type Tx = any;

/** Đổi id nguồn trên máy sang id của tài khoản: chuyển bài và mốc đã đọc, xoá bản id cũ (cả trên server nếu đã lên). */
async function rekeyFeed(tx: Tx, feed: Feed, newId: string): Promise<Feed> {
  const oldId = feed.id;
  const moved: Feed = { ...feed, id: newId };
  const feeds = tx.objectStore('feeds');
  await feeds.delete(oldId);
  await feeds.put(moved);
  let cur = await tx.objectStore('articles').index('by_feed_published').openCursor(IDBKeyRange.bound([oldId, -Infinity], [oldId, Infinity]));
  while (cur) {
    await cur.update({ ...cur.value, feedId: newId });
    cur = await cur.continue();
  }
  const wms = tx.objectStore('watermarks');
  const wm = await wms.get(oldId);
  if (wm) {
    await wms.delete(oldId);
    await wms.put({ ...wm, feedId: newId });
  }
  const outbox = tx.objectStore('outbox');
  let oc = await outbox.openCursor();
  while (oc) {
    const e = oc.value as OutboxEntry;
    if ((e.collection === 'feeds' || e.collection === 'watermarks') && e.recordId === oldId) await oc.delete();
    oc = await oc.continue();
  }
  const now = clock.now();
  await outbox.add(outboxEntry('feeds', oldId, { url: feed.url, title: feed.title, deleted: true, updatedAt: now }));
  if (wm) await outbox.add(outboxEntry('watermarks', newId, { readBefore: wm.readBefore, updatedAt: wm.updatedAt }));
  return moved;
}

async function dropUnsavedArticles(tx: Tx, feedId: string): Promise<void> {
  const states = tx.objectStore('states');
  let cur = await tx.objectStore('articles').index('by_feed_published').openCursor(IDBKeyRange.bound([feedId, -Infinity], [feedId, Infinity]));
  while (cur) {
    if (!(await states.get(cur.value.id))?.saved) await cur.delete();
    cur = await cur.continue();
  }
}

/** Gộp trạng thái một bài từ hai phía: đã đọc / đã lưu / đã ẩn ở bên nào cũng giữ, vị trí xa hơn thắng. */
export function unionState(a: ItemState, b: ItemState): ItemState {
  const saved = a.saved || b.saved;
  const out: ItemState = {
    articleId: a.articleId,
    read: a.read || b.read,
    saved,
    hidden: a.hidden || b.hidden,
    updatedAt: Math.max(a.updatedAt, b.updatedAt)
  };
  if (saved) out.savedAt = Math.max(a.savedAt ?? 0, b.savedAt ?? 0) || out.updatedAt;
  const pos = Math.max(a.position ?? 0, b.position ?? 0);
  if (pos) out.position = pos;
  return out;
}

/** Xếp toàn bộ dữ liệu cần đồng bộ trên máy vào outbox (thay outbox cũ): dùng khi gộp lần đầu. */
export async function snapshotToOutbox(db: Db): Promise<number> {
  const tx = db.transaction(['folders', 'feeds', 'states', 'watermarks', 'settings', 'outbox'], 'readwrite');
  const outbox = tx.objectStore('outbox');
  await outbox.clear();
  let n = 0;
  const add = async (e: OutboxEntry) => {
    await outbox.add(e);
    n++;
  };
  for (const f of await tx.objectStore('folders').getAll()) {
    if (!f.deletedAt) await add(outboxEntry('folders', f.id, { name: f.name, order: f.order, updatedAt: f.updatedAt }));
  }
  for (const f of await tx.objectStore('feeds').getAll()) {
    if (!f.deletedAt) await add(outboxEntry('feeds', f.id, feedPayload(f)));
  }
  for (const s of await tx.objectStore('states').getAll()) {
    const payload: Record<string, unknown> = { ...s };
    delete payload.articleId;
    await add(outboxEntry('item_states', s.articleId, payload));
  }
  for (const w of await tx.objectStore('watermarks').getAll()) {
    await add(outboxEntry('watermarks', w.feedId, { readBefore: w.readBefore, updatedAt: w.updatedAt }));
  }
  for (const s of await tx.objectStore('settings').getAll()) {
    await add(outboxEntry('settings', s.key, { value: s.value, updatedAt: s.updatedAt }));
  }
  await tx.done;
  return n;
}

/** "Dùng dữ liệu tài khoản": xoá dữ liệu đồng bộ trên máy (giữ nội dung bài đã tải) trước khi kéo về. */
export async function wipeSyncable(db: Db): Promise<void> {
  const tx = db.transaction(['folders', 'feeds', 'states', 'watermarks', 'settings', 'outbox'], 'readwrite');
  await Promise.all([
    tx.objectStore('folders').clear(), tx.objectStore('feeds').clear(), tx.objectStore('states').clear(),
    tx.objectStore('watermarks').clear(), tx.objectStore('settings').clear(), tx.objectStore('outbox').clear(), tx.done
  ]);
}

export async function clearOutbox(db: Db): Promise<void> {
  await db.clear('outbox');
}

export async function countOutbox(db: Db): Promise<number> {
  return db.count('outbox');
}

/** Số liệu để so trên màn gộp. */
export async function localCounts(db: Db): Promise<{ feeds: number; saved: number; read: number }> {
  const [feeds, states] = await Promise.all([db.getAll('feeds'), db.getAll('states')]);
  return {
    feeds: feeds.filter((f) => !f.deletedAt).length,
    saved: states.filter((s) => s.saved).length,
    read: states.filter((s) => s.read).length
  };
}

/** Bản sao dữ liệu trên máy (JSON) để khôi phục khi cần. */
export async function backupJson(db: Db): Promise<string> {
  const [folders, feeds, states, watermarks, settings] = await Promise.all([
    db.getAll('folders'), db.getAll('feeds'), db.getAll('states'), db.getAll('watermarks'), db.getAll('settings')
  ]);
  return JSON.stringify({ app: 'rivo', version: 1, exportedAt: new Date(clock.now()).toISOString(), folders, feeds, states, watermarks, settings }, null, 1);
}

/** Đính tóm tắt bài vào mục outbox của bài đã lưu (nếu máy có bài), để máy khác dựng lại được thẻ bài. */
export async function withSavedSnapshot(db: Db, e: OutboxEntry): Promise<OutboxEntry> {
  if (e.collection !== 'item_states' || e.payload.saved !== true || e.payload.article) return e;
  const a = await db.get('articles', e.recordId);
  return a ? { ...e, payload: { ...e.payload, article: articleSnapshot(a) } } : e;
}

const SNAPSHOT_BACKFILL_KEY = 'sync.savedSnapshot.v1';

/**
 * Một lần sau khi cập nhật: xếp lại các bài đã lưu (máy có bài) vào outbox để server có tóm tắt.
 * Giữ nguyên updatedAt: không đổi trạng thái, chỉ bổ sung tóm tắt.
 */
export async function backfillSavedSnapshots(db: Db): Promise<number> {
  if (await getMeta(db, SNAPSHOT_BACKFILL_KEY)) return 0;
  const tx = db.transaction(['states', 'articles', 'outbox', 'meta'], 'readwrite');
  let n = 0;
  for (const s of await tx.objectStore('states').index('by_saved').getAll()) {
    if (!s.saved || !(await tx.objectStore('articles').get(s.articleId))) continue;
    const payload: Record<string, unknown> = { ...s };
    delete payload.articleId;
    await tx.objectStore('outbox').add(outboxEntry('item_states', s.articleId, payload));
    n++;
  }
  await tx.objectStore('meta').put({ key: SNAPSHOT_BACKFILL_KEY, value: clock.now() });
  await tx.done;
  return n;
}
