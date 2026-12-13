import type { Db } from './db';
import type {
  Article, Feed, Folder, ItemState, OutboxEntry, Setting, SyncCollection, Watermark
} from './schema';

// Mọi ghi dữ liệu cần đồng bộ đi qua đây: bản ghi và mục outbox được ghi trong cùng một transaction,
// nên không bao giờ có thay đổi bị "quên" đẩy lên server.

export const clock = { now: (): number => Date.now() };

/** Báo có thay đổi chờ đồng bộ (sync engine hẹn giờ đẩy lên). Gọi sau khi dựng mục outbox, trước khi transaction xong: người nghe phải tự chờ. */
export const outboxListeners = new Set<() => void>();

function outboxEntry(
  collection: SyncCollection, recordId: string, payload: Record<string, unknown>, op: OutboxEntry['op'] = 'upsert'
): OutboxEntry {
  for (const fn of outboxListeners) fn();
  return { collection, recordId, op, payload, createdAt: clock.now(), tries: 0 };
}

// ---------- Thư mục ----------

export async function listFolders(db: Db): Promise<Folder[]> {
  const all = await db.getAll('folders');
  return all.filter((f) => !f.deletedAt).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export async function saveFolder(db: Db, input: { id?: string; name: string; order?: number }): Promise<Folder> {
  const name = input.name.trim().slice(0, 100);
  if (!name) throw new Error('folder-name-empty');
  const existing = input.id ? await db.get('folders', input.id) : undefined;
  const folder: Folder = {
    id: input.id ?? crypto.randomUUID(),
    name,
    order: input.order ?? existing?.order ?? (await db.count('folders')),
    updatedAt: clock.now()
  };
  const tx = db.transaction(['folders', 'outbox'], 'readwrite');
  await Promise.all([
    tx.objectStore('folders').put(folder),
    tx.objectStore('outbox').add(outboxEntry('folders', folder.id, { name: folder.name, order: folder.order, updatedAt: folder.updatedAt })),
    tx.done
  ]);
  return folder;
}

/** Xoá mềm thư mục; nguồn bên trong chuyển ra ngoài (không mất nguồn). */
export async function deleteFolder(db: Db, id: string): Promise<void> {
  const now = clock.now();
  const tx = db.transaction(['folders', 'feeds', 'outbox'], 'readwrite');
  const folders = tx.objectStore('folders');
  const outbox = tx.objectStore('outbox');
  const folder = await folders.get(id);
  if (folder) {
    await folders.put({ ...folder, deletedAt: now, updatedAt: now });
    await outbox.add(outboxEntry('folders', id, { deleted: true, updatedAt: now }, 'delete'));
  }
  for (const feed of await tx.objectStore('feeds').getAll()) {
    if (feed.folderId !== id) continue;
    const moved = { ...feed, updatedAt: now };
    delete moved.folderId;
    await tx.objectStore('feeds').put(moved);
    await outbox.add(outboxEntry('feeds', feed.id, feedPayload(moved)));
  }
  await tx.done;
}

// ---------- Nguồn ----------

/** Phần cấu hình được đồng bộ; trạng thái tải (lỗi, qua proxy…) chỉ ở máy. */
export function feedPayload(f: Feed): Record<string, unknown> {
  return { url: f.url, title: f.title, folderId: f.folderId ?? null, fullText: f.fullText ?? null, muted: f.muted === true, updatedAt: f.updatedAt };
}

export async function listFeeds(db: Db): Promise<Feed[]> {
  const all = await db.getAll('feeds');
  return all.filter((f) => !f.deletedAt).sort((a, b) => a.title.localeCompare(b.title));
}

export function getFeed(db: Db, id: string): Promise<Feed | undefined> {
  return db.get('feeds', id);
}

export async function findFeedByUrl(db: Db, url: string): Promise<Feed | undefined> {
  const matches = await db.getAllFromIndex('feeds', 'by_url', url);
  return matches.find((f) => !f.deletedAt);
}

/** Thêm hoặc sửa cấu hình nguồn (tên, thư mục, URL) — có đồng bộ. */
export async function saveFeed(db: Db, feed: Feed): Promise<Feed> {
  const saved: Feed = { ...feed, updatedAt: clock.now() };
  const tx = db.transaction(['feeds', 'outbox'], 'readwrite');
  await Promise.all([
    tx.objectStore('feeds').put(saved),
    tx.objectStore('outbox').add(outboxEntry('feeds', saved.id, feedPayload(saved))),
    tx.done
  ]);
  return saved;
}

type FeedStatus = Pick<Feed, 'lastFetchedAt' | 'lastOkAt' | 'errorCount' | 'lastError' | 'viaProxy' | 'siteUrl' | 'iconUrl' | 'kind'>;

/** Cập nhật trạng thái tải nguồn — chỉ ở máy, không vào outbox. */
export async function updateFeedStatus(db: Db, id: string, patch: Partial<FeedStatus>): Promise<Feed | undefined> {
  const tx = db.transaction('feeds', 'readwrite');
  const feed = await tx.store.get(id);
  if (!feed) return undefined;
  const next: Feed = { ...feed, ...patch };
  // Partial cho phép undefined: xoá hẳn khoá để không lưu giá trị rỗng.
  for (const k of Object.keys(patch) as (keyof FeedStatus)[]) if (patch[k] === undefined) delete next[k];
  await tx.store.put(next);
  await tx.done;
  return next;
}

/** Xoá mềm nguồn và xoá bài của nó trên máy, trừ bài đã lưu. */
export async function deleteFeed(db: Db, id: string): Promise<void> {
  const now = clock.now();
  const tx = db.transaction(['feeds', 'articles', 'states', 'outbox'], 'readwrite');
  const feed = await tx.objectStore('feeds').get(id);
  if (feed) {
    await tx.objectStore('feeds').put({ ...feed, deletedAt: now, updatedAt: now });
    // Gửi kèm URL: server cần URL hợp lệ để tạo bản ghi xoá nếu nguồn chưa từng lên server.
    await tx.objectStore('outbox').add(outboxEntry('feeds', id, { url: feed.url, title: feed.title, deleted: true, updatedAt: now }, 'delete'));
  }
  const range = IDBKeyRange.bound([id, -Infinity], [id, Infinity]);
  let cursor = await tx.objectStore('articles').index('by_feed_published').openCursor(range);
  while (cursor) {
    const state = await tx.objectStore('states').get(cursor.value.id);
    if (!state?.saved) await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

// ---------- Bài viết (chỉ ở máy) ----------

/**
 * Ghi bài mới, cập nhật bài cũ. Giữ fetchedAt và publishedAt lần đầu để bài không nhảy vị trí
 * khi nguồn sửa ngày hoặc bài không có ngày. Trả về số bài mới.
 */
export async function putArticles(db: Db, articles: Article[]): Promise<number> {
  const tx = db.transaction('articles', 'readwrite');
  let added = 0;
  for (const a of articles) {
    const old = await tx.store.get(a.id);
    if (!old) added++;
    // Giữ toàn bài đã tải: feed chỉ gửi lại phần tóm tắt.
    const kept = old?.fullHtml ? { fullHtml: old.fullHtml, ...(old.fullAt ? { fullAt: old.fullAt } : {}) } : {};
    await tx.store.put(old ? { ...a, ...kept, fetchedAt: old.fetchedAt, publishedAt: old.publishedAt } : a);
  }
  await tx.done;
  return added;
}

/** Lưu toàn bài đã tách (HTML đã sanitize). Chỉ ở máy, không đồng bộ. */
export async function setFullText(db: Db, id: string, fullHtml: string): Promise<Article | undefined> {
  const tx = db.transaction('articles', 'readwrite');
  const a = await tx.store.get(id);
  if (!a) return undefined;
  const next: Article = { ...a, fullHtml, fullAt: clock.now() };
  await tx.store.put(next);
  await tx.done;
  return next;
}

export function getArticle(db: Db, id: string): Promise<Article | undefined> {
  return db.get('articles', id);
}

/** Bài mới nhất trước. `before` để phân trang theo publishedAt. */
export async function listArticles(
  db: Db, opts: { feedId?: string; before?: number; limit?: number } = {}
): Promise<Article[]> {
  const limit = opts.limit ?? 50;
  const before = opts.before ?? Infinity;
  const tx = db.transaction('articles');
  const cursorReq = opts.feedId
    ? tx.store.index('by_feed_published').openCursor(IDBKeyRange.bound([opts.feedId, -Infinity], [opts.feedId, before], false, true), 'prev')
    : tx.store.index('by_published').openCursor(IDBKeyRange.upperBound(before, true), 'prev');
  const out: Article[] = [];
  let cursor = await cursorReq;
  while (cursor && out.length < limit) {
    out.push(cursor.value);
    cursor = await cursor.continue();
  }
  return out;
}

/**
 * Dọn bài theo ngày đăng: bài đã đọc cũ hơn `readBefore`, mọi bài cũ hơn `anyBefore`.
 * Không bao giờ xoá bài đã lưu. Trả về số bài đã xoá.
 */
export async function pruneArticles(db: Db, opts: { readBefore: number; anyBefore: number }): Promise<number> {
  const tx = db.transaction(['articles', 'states', 'watermarks'], 'readwrite');
  const wms = new Map((await tx.objectStore('watermarks').getAll()).map((w) => [w.feedId, w]));
  const until = Math.max(opts.readBefore, opts.anyBefore);
  let removed = 0;
  let cursor = await tx.objectStore('articles').index('by_published').openCursor(IDBKeyRange.upperBound(until, true));
  while (cursor) {
    const a = cursor.value;
    const state = await tx.objectStore('states').get(a.id);
    // Trạng thái đọc (states) được giữ lại: nếu feed còn bài này, lần tải sau vẫn nhớ đã đọc/ẩn.
    const old = a.publishedAt < opts.anyBefore || (a.publishedAt < opts.readBefore && isRead(a, state, wms.get(a.feedId)));
    if (!state?.saved && old) {
      await cursor.delete();
      removed++;
    }
    cursor = await cursor.continue();
  }
  await tx.done;
  return removed;
}

// ---------- Trạng thái đọc / lưu ----------

function stateDefaults(articleId: string): ItemState {
  return { articleId, read: false, saved: false, hidden: false, updatedAt: 0 };
}

async function patchState(db: Db, articleId: string, patch: Partial<Omit<ItemState, 'articleId'>>): Promise<ItemState> {
  const tx = db.transaction(['states', 'outbox'], 'readwrite');
  const old = (await tx.objectStore('states').get(articleId)) ?? stateDefaults(articleId);
  const next: ItemState = { ...old, ...patch, updatedAt: clock.now() };
  if (!next.saved) delete next.savedAt;
  const payload: Record<string, unknown> = { ...next };
  delete payload.articleId;
  await tx.objectStore('states').put(next);
  await tx.objectStore('outbox').add(outboxEntry('item_states', articleId, payload));
  await tx.done;
  return next;
}

export function getState(db: Db, articleId: string): Promise<ItemState | undefined> {
  return db.get('states', articleId);
}

export function setRead(db: Db, articleId: string, read: boolean): Promise<ItemState> {
  return patchState(db, articleId, { read });
}

export function setSaved(db: Db, articleId: string, saved: boolean): Promise<ItemState> {
  return patchState(db, articleId, saved ? { saved, savedAt: clock.now() } : { saved });
}

export function setPosition(db: Db, articleId: string, position: number): Promise<ItemState> {
  return patchState(db, articleId, { position: Math.max(0, position) });
}

/** Bài đã lưu, mới lưu trước. */
export async function listSavedIds(db: Db): Promise<string[]> {
  const states = await db.getAllFromIndex('states', 'by_saved');
  return states.filter((s) => s.saved).sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0)).map((s) => s.articleId);
}

/** "Đánh dấu tất cả đã đọc" cho một nguồn: lưu một mốc thay vì ghi từng bài. */
export async function markFeedRead(db: Db, feedId: string, readBefore = clock.now()): Promise<Watermark> {
  const wm: Watermark = { feedId, readBefore, updatedAt: clock.now() };
  const tx = db.transaction(['watermarks', 'outbox'], 'readwrite');
  await Promise.all([
    tx.objectStore('watermarks').put(wm),
    tx.objectStore('outbox').add(outboxEntry('watermarks', feedId, { readBefore, updatedAt: wm.updatedAt })),
    tx.done
  ]);
  return wm;
}

export function getWatermark(db: Db, feedId: string): Promise<Watermark | undefined> {
  return db.get('watermarks', feedId);
}

/**
 * Bài đã đọc nếu có cờ read, hoặc đăng trước mốc "đã đọc hết" của nguồn.
 * Cờ read=false đặt SAU mốc (đánh dấu chưa đọc lại) thắng mốc.
 */
export function isRead(article: Pick<Article, 'publishedAt'>, state?: ItemState, wm?: Watermark): boolean {
  if (state?.read) return true;
  if (!wm || article.publishedAt >= wm.readBefore) return false;
  return !(state && state.updatedAt > wm.updatedAt);
}

export type StreamFilter = 'all' | 'unread' | 'saved';

export interface StreamQuery {
  /** Chỉ các nguồn này; bỏ trống = mọi nguồn. */
  feedIds?: readonly string[];
  /** Chỉ bài có video/audio. */
  mediaOnly?: boolean;
  filter?: StreamFilter;
  /** Phân trang: lấy bài đăng trước thời điểm này. */
  before?: number;
  limit?: number;
}

export interface StreamItem {
  article: Article;
  state?: ItemState;
  read: boolean;
}

/** Một bài kèm trạng thái đọc/lưu (cho màn đọc). */
export async function getStreamItem(db: Db, id: string): Promise<StreamItem | undefined> {
  const article = await db.get('articles', id);
  if (!article) return undefined;
  const [state, wm] = await Promise.all([db.get('states', id), getWatermark(db, article.feedId)]);
  return { article, ...(state ? { state } : {}), read: isRead(article, state, wm) };
}

/** Bài của một dòng tin, mới nhất trước, kèm trạng thái đọc. Bài đã ẩn chỉ hiện trong bộ lọc Đã lưu. */
export async function listStream(db: Db, q: StreamQuery = {}): Promise<StreamItem[]> {
  const limit = q.limit ?? 30;
  const filter = q.filter ?? 'all';
  const feedSet = q.feedIds ? new Set(q.feedIds) : undefined;
  const tx = db.transaction(['articles', 'states', 'watermarks']);
  const wms = new Map((await tx.objectStore('watermarks').getAll()).map((w) => [w.feedId, w]));
  const states = tx.objectStore('states');
  const out: StreamItem[] = [];
  let cursor = await tx.objectStore('articles').index('by_published').openCursor(
    q.before !== undefined ? IDBKeyRange.upperBound(q.before, true) : null, 'prev'
  );
  while (cursor && out.length < limit) {
    const a = cursor.value;
    if ((!feedSet || feedSet.has(a.feedId)) && (!q.mediaOnly || a.media)) {
      const state = await states.get(a.id);
      const read = isRead(a, state, wms.get(a.feedId));
      const keep = filter === 'saved' ? !!state?.saved : !state?.hidden && (filter === 'all' || !read);
      if (keep) out.push({ article: a, ...(state ? { state } : {}), read });
    }
    cursor = await cursor.continue();
  }
  return out;
}

/** Bài đã lưu, mới lưu trước (gồm cả bài đã ẩn khỏi dòng tin). */
export async function listSaved(db: Db): Promise<StreamItem[]> {
  const tx = db.transaction(['articles', 'states', 'watermarks']);
  const states = (await tx.objectStore('states').index('by_saved').getAll()).filter((s) => s.saved);
  states.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  const wms = new Map((await tx.objectStore('watermarks').getAll()).map((w) => [w.feedId, w]));
  const out: StreamItem[] = [];
  for (const state of states) {
    const article = await tx.objectStore('articles').get(state.articleId);
    if (article) out.push({ article, state, read: isRead(article, state, wms.get(article.feedId)) });
  }
  return out;
}

export interface SearchQuery {
  /** Trả true nếu bài khớp truy vấn (logic so khớp nằm ở core/search để test riêng). */
  match: (a: Article) => boolean;
  filter?: StreamFilter;
  feedIds?: string[];
  limit?: number;
}

/** Quét bài trên máy, mới nhất trước. Bài đã ẩn vẫn tìm được nếu đã lưu. */
export async function searchArticles(db: Db, q: SearchQuery): Promise<{ items: StreamItem[]; scanned: number }> {
  const limit = q.limit ?? 100;
  const filter = q.filter ?? 'all';
  const feedSet = q.feedIds ? new Set(q.feedIds) : undefined;
  const tx = db.transaction(['articles', 'states', 'watermarks']);
  const wms = new Map((await tx.objectStore('watermarks').getAll()).map((w) => [w.feedId, w]));
  const states = tx.objectStore('states');
  const items: StreamItem[] = [];
  let scanned = 0;
  let cursor = await tx.objectStore('articles').index('by_published').openCursor(null, 'prev');
  while (cursor) {
    const a = cursor.value;
    scanned++;
    if (items.length < limit && (!feedSet || feedSet.has(a.feedId)) && q.match(a)) {
      const state = await states.get(a.id);
      const read = isRead(a, state, wms.get(a.feedId));
      const keep = filter === 'saved' ? !!state?.saved : (!state?.hidden || !!state?.saved) && (filter === 'all' || !read);
      if (keep) items.push({ article: a, ...(state ? { state } : {}), read });
    }
    cursor = await cursor.continue();
  }
  return { items, scanned };
}

export interface LibraryStats {
  total: number;
  saved: number;
  unreadByFeed: Record<string, number>;
  unreadMediaByFeed: Record<string, number>;
}

/** Số liệu cho sidebar, bảng chọn dòng tin và màn Nguồn tin, tính trong một lượt. */
export async function libraryStats(db: Db): Promise<LibraryStats> {
  const tx = db.transaction(['articles', 'states', 'watermarks']);
  const [articles, states, wms] = await Promise.all([
    tx.objectStore('articles').getAll(), tx.objectStore('states').getAll(), tx.objectStore('watermarks').getAll()
  ]);
  const stateById = new Map(states.map((s) => [s.articleId, s]));
  const wmByFeed = new Map(wms.map((w) => [w.feedId, w]));
  const stats: LibraryStats = { total: 0, saved: states.filter((s) => s.saved).length, unreadByFeed: {}, unreadMediaByFeed: {} };
  for (const a of articles) {
    const st = stateById.get(a.id);
    if (st?.hidden) continue;
    stats.total++;
    if (isRead(a, st, wmByFeed.get(a.feedId))) continue;
    stats.unreadByFeed[a.feedId] = (stats.unreadByFeed[a.feedId] ?? 0) + 1;
    if (a.media) stats.unreadMediaByFeed[a.feedId] = (stats.unreadMediaByFeed[a.feedId] ?? 0) + 1;
  }
  return stats;
}

export function setHidden(db: Db, articleId: string, hidden: boolean): Promise<ItemState> {
  return patchState(db, articleId, { hidden });
}

// ---------- Cài đặt ----------

export async function getSetting<T>(db: Db, key: string): Promise<T | undefined> {
  return (await db.get('settings', key))?.value as T | undefined;
}

/** Ghi cài đặt; bỏ qua nếu giá trị không đổi để không tạo mục outbox thừa. Trả về true nếu có ghi. */
export async function saveSetting(db: Db, key: string, value: unknown): Promise<boolean> {
  const tx = db.transaction(['settings', 'outbox'], 'readwrite');
  const old = await tx.objectStore('settings').get(key);
  if (old && JSON.stringify(old.value) === JSON.stringify(value)) {
    await tx.done;
    return false;
  }
  const setting: Setting = { key, value, updatedAt: clock.now() };
  await tx.objectStore('settings').put(setting);
  await tx.objectStore('outbox').add(outboxEntry('settings', key, { value, updatedAt: setting.updatedAt }));
  await tx.done;
  return true;
}

// ---------- Meta & outbox ----------

export async function getMeta<T>(db: Db, key: string): Promise<T | undefined> {
  return (await db.get('meta', key))?.value as T | undefined;
}

export async function setMeta(db: Db, key: string, value: unknown): Promise<void> {
  await db.put('meta', { key, value });
}

export async function peekOutbox(db: Db, limit = 100): Promise<OutboxEntry[]> {
  return db.getAll('outbox', undefined, limit);
}

export async function removeOutbox(db: Db, seqs: number[]): Promise<void> {
  const tx = db.transaction('outbox', 'readwrite');
  await Promise.all([...seqs.map((s) => tx.store.delete(s)), tx.done]);
}
