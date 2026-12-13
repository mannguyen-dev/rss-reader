import type { Feed, Folder, FullTextMode, ItemState, OutboxEntry, Setting, SyncCollection, Watermark } from '../db/schema';

// Ánh xạ giữa bản ghi trên máy (IndexedDB) và bản ghi PocketBase (pocketbase/pb_migrations).
// Id trên server suy ra từ (chủ sở hữu, collection, khoá) nên đẩy lên bằng upsert, không cần tra trước.

export const SYNC_COLLECTIONS: readonly SyncCollection[] = ['folders', 'feeds', 'watermarks', 'item_states', 'settings'];

/** Bản ghi PocketBase đã rút gọn: các trường dữ liệu + updated (server) + clientUpdatedAt. */
export interface RemoteRecord {
  id: string;
  owner: string;
  updated: string;
  clientUpdatedAt?: number;
  [field: string]: unknown;
}

export interface RemoteWrite {
  collection: SyncCollection;
  id: string;
  body: Record<string, unknown>;
}

const enc = new TextEncoder();

/** Id 15 ký tự [a-f0-9] (khớp mẫu id mặc định của PocketBase), cố định cho mỗi bản ghi của mỗi người. */
export async function remoteId(owner: string, collection: SyncCollection | 'devices', key: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`${owner}\n${collection}\n${key}`)));
  return [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 15);
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const fullTextMode = (v: unknown): FullTextMode | undefined => (v === 'open' || v === 'prefetch' ? v : undefined);
const int = (v: unknown): number => Math.max(0, Math.round(num(v) ?? 0));

/** Mục outbox → nội dung gửi lên. Trả về undefined nếu mục không đủ dữ liệu để tạo bản ghi (bỏ qua). */
export async function toRemote(owner: string, e: Pick<OutboxEntry, 'collection' | 'recordId' | 'payload' | 'op'>): Promise<RemoteWrite | undefined> {
  const p = e.payload;
  const base = { owner, clientUpdatedAt: int(p.updatedAt) };
  const id = await remoteId(owner, e.collection, e.recordId);
  const deleted = e.op === 'delete' || p.deleted === true;
  switch (e.collection) {
    case 'folders':
      return { collection: 'folders', id, body: { ...base, clientId: e.recordId, name: str(p.name, 100), order: int(p.order), deleted } };
    case 'feeds': {
      const url = str(p.url, 2048);
      // Xoá một nguồn chưa từng lên server mà không có URL: server không tạo được bản ghi, bỏ qua.
      if (!/^https?:\/\/\S+$/.test(url)) return undefined;
      return {
        collection: 'feeds', id,
        body: { ...base, clientId: e.recordId, url, title: str(p.title, 300), folderClientId: str(p.folderId, 64), fullText: fullTextMode(p.fullText) ?? '', muted: p.muted === true, deleted }
      };
    }
    case 'item_states':
      return {
        collection: 'item_states', id,
        body: {
          ...base, articleId: e.recordId, read: p.read === true, saved: p.saved === true, savedAt: int(p.savedAt),
          hidden: p.hidden === true, position: Math.max(0, num(p.position) ?? 0)
        }
      };
    case 'watermarks':
      return { collection: 'watermarks', id, body: { ...base, feedClientId: e.recordId, readBefore: int(p.readBefore), deleted } };
    case 'settings':
      return { collection: 'settings', id, body: { ...base, key: e.recordId, value: p.value ?? null } };
  }
}

/** Bản ghi trên máy dựng từ bản ghi server (chỉ phần được đồng bộ). */
export type LocalFromRemote =
  | { collection: 'folders'; key: string; updatedAt: number; deleted: boolean; value: Pick<Folder, 'id' | 'name' | 'order'> }
  | { collection: 'feeds'; key: string; updatedAt: number; deleted: boolean; value: Pick<Feed, 'id' | 'url' | 'title'> & { folderId?: string; fullText?: FullTextMode; muted?: boolean } }
  | { collection: 'item_states'; key: string; updatedAt: number; deleted: false; value: ItemState }
  | { collection: 'watermarks'; key: string; updatedAt: number; deleted: boolean; value: Watermark }
  | { collection: 'settings'; key: string; updatedAt: number; deleted: false; value: Setting };

const KEY_FIELD: Record<SyncCollection, string> = {
  folders: 'clientId', feeds: 'clientId', item_states: 'articleId', watermarks: 'feedClientId', settings: 'key'
};

/** Bản ghi server → bản ghi trên máy. Dữ liệu từ server cũng được kiểm tra như dữ liệu ngoài. */
export function fromRemote(collection: SyncCollection, r: RemoteRecord): LocalFromRemote | undefined {
  const key = str(r[KEY_FIELD[collection]], 64);
  if (!key) return undefined;
  const updatedAt = int(r.clientUpdatedAt);
  const deleted = r.deleted === true;
  switch (collection) {
    case 'folders':
      return { collection, key, updatedAt, deleted, value: { id: key, name: str(r.name, 100) || '…', order: int(r.order) } };
    case 'feeds': {
      const url = str(r.url, 2048);
      if (!/^https?:\/\/\S+$/.test(url)) return undefined;
      const folderId = str(r.folderClientId, 64);
      const fullText = fullTextMode(r.fullText);
      return {
        collection, key, updatedAt, deleted,
        value: { id: key, url, title: str(r.title, 300) || url, ...(folderId ? { folderId } : {}), ...(fullText ? { fullText } : {}), ...(r.muted === true ? { muted: true } : {}) }
      };
    }
    case 'item_states': {
      const saved = r.saved === true;
      const value: ItemState = {
        articleId: key, read: r.read === true, saved, hidden: r.hidden === true, updatedAt,
        ...(saved ? { savedAt: int(r.savedAt) || updatedAt } : {}),
        ...((num(r.position) ?? 0) > 0 ? { position: num(r.position)! } : {})
      };
      return { collection, key, updatedAt, deleted: false, value };
    }
    case 'watermarks':
      return { collection, key, updatedAt, deleted, value: { feedId: key, readBefore: int(r.readBefore), updatedAt } };
    case 'settings':
      return { collection, key, updatedAt, deleted: false, value: { key, value: r.value ?? null, updatedAt } };
  }
}

/** Gộp các mục outbox của cùng một bản ghi: chỉ gửi bản mới nhất, nhớ mọi seq để xoá sau khi gửi. */
export function coalesce(entries: OutboxEntry[]): { latest: OutboxEntry; seqs: number[] }[] {
  const byKey = new Map<string, { latest: OutboxEntry; seqs: number[] }>();
  for (const e of [...entries].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))) {
    const k = `${e.collection}\n${e.recordId}`;
    const g = byKey.get(k);
    if (g) {
      g.latest = e;
      g.seqs.push(e.seq!);
    } else {
      byKey.set(k, { latest: e, seqs: [e.seq!] });
    }
  }
  return [...byKey.values()];
}

/** Thiết bị: "Chrome · Windows" từ user agent (chỉ để người dùng nhận ra máy, không dùng để định danh). */
export function deviceName(ua: string): { name: string; platform: string } {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const platform = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Web';
  return { name: `${browser} · ${platform}`, platform };
}

/**
 * Lỗi của /api/batch: cả lô trả 400 nhưng lý do nằm ở từng request con.
 * Có request con bị 429 (rate limit) thì trả 429 để engine chờ rồi gửi lại thay vì coi là dữ liệu hỏng.
 */
export function batchErrorStatus(e: unknown): number | undefined {
  const err = e as { status?: unknown; response?: { data?: { requests?: Record<string, { response?: { status?: unknown } }> } } } | null;
  const status = typeof err?.status === 'number' ? err.status : undefined;
  const inner = Object.values(err?.response?.data?.requests ?? {}).map((r) => r?.response?.status);
  return inner.includes(429) ? 429 : status;
}
