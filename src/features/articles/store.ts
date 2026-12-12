import { signal } from '@preact/signals';
import { getDb } from '../../core/db/db';
import * as repo from '../../core/db/repo';
import type { StreamFilter, StreamItem } from '../../core/db/repo';
import { articlesChanged, feeds } from '../feeds/store';
import type { StreamDef } from './streams';

// Danh sách bài của dòng tin đang mở. Component đọc signal, gọi hàm ở đây.

const PAGE = 30;

export const items = signal<StreamItem[]>([]);
export const loading = signal(false);
export const hasMore = signal(false);

let current: { key: string; def: StreamDef; filter: StreamFilter } | undefined;
/** Dòng tin đang mở gần nhất: để màn đọc biết bài trước/tiếp và quay lại đúng chỗ. */
export const currentStream = signal<{ def: StreamDef; filter: StreamFilter } | undefined>(undefined);
let seq = 0;

function query(def: StreamDef, filter: StreamFilter, extra: Partial<repo.StreamQuery> = {}): repo.StreamQuery {
  return {
    filter,
    ...(def.feedIds ? { feedIds: def.feedIds } : {}),
    ...(def.mediaOnly ? { mediaOnly: true } : {}),
    ...extra
  };
}

/** Nạp (hoặc nạp lại) dòng tin. Khi nạp lại cùng dòng thì giữ số bài đã cuộn. */
export async function loadStream(def: StreamDef, filter: StreamFilter): Promise<void> {
  const key = `${def.id}|${filter}|${def.feedIds?.join(',') ?? ''}`;
  const same = current?.key === key;
  current = { key, def, filter };
  currentStream.value = { def, filter };
  const limit = same ? Math.max(PAGE, items.value.length) : PAGE;
  const mine = ++seq;
  if (!same) loading.value = true;
  const db = await getDb();
  // Đã lưu: sắp theo thời điểm lưu, lấy hết một lần (giữ cho tới khi bỏ lưu nên số lượng nhỏ).
  const list = def.id === 'saved' ? await repo.listSaved(db) : await repo.listStream(db, query(def, filter, { limit }));
  if (mine !== seq) return; // đã chuyển sang dòng khác trong lúc chờ
  items.value = list;
  hasMore.value = def.id !== 'saved' && list.length === limit;
  loading.value = false;
}

/** Dùng một danh sách có sẵn (vd kết quả tìm kiếm) làm dòng tin hiện tại, để màn đọc chuyển bài trong đó. */
export function adoptList(def: StreamDef, list: StreamItem[]): void {
  seq++;
  current = { key: `${def.id}|${def.href}`, def, filter: 'all' };
  currentStream.value = { def, filter: 'all' };
  items.value = list;
  hasMore.value = false;
  loading.value = false;
}

export async function loadMore(): Promise<void> {
  const last = items.value.at(-1);
  if (!current || !last || loading.value || !hasMore.value) return;
  loading.value = true;
  const mine = seq;
  const more = await repo.listStream(await getDb(), query(current.def, current.filter, { before: last.article.publishedAt, limit: PAGE }));
  if (mine === seq) {
    items.value = [...items.value, ...more];
    hasMore.value = more.length === PAGE;
  }
  loading.value = false;
}

function patchLocal(id: string, patch: Partial<StreamItem>) {
  items.value = items.value.map((i) => (i.article.id === id ? { ...i, ...patch } : i));
}

export async function setRead(id: string, read: boolean): Promise<void> {
  patchLocal(id, { read });
  await repo.setRead(await getDb(), id, read);
  await articlesChanged();
}

export async function setSaved(id: string, saved: boolean): Promise<void> {
  const it = items.value.find((i) => i.article.id === id);
  if (it) patchLocal(id, { state: { ...(it.state ?? { articleId: id, read: it.read, hidden: false, updatedAt: 0 }), saved } });
  await repo.setSaved(await getDb(), id, saved);
  await articlesChanged();
}

export async function setHidden(id: string, hidden: boolean): Promise<void> {
  if (hidden) items.value = items.value.filter((i) => i.article.id !== id);
  await repo.setHidden(await getDb(), id, hidden);
  await articlesChanged();
}

/**
 * Đánh dấu cả dòng tin là đã đọc. Dòng theo nguồn: đặt mốc "đã đọc hết" cho từng nguồn (nhẹ, đồng bộ gọn).
 * Dòng Video & Podcast: chỉ đánh dấu từng bài media, không đụng bài chữ của cùng nguồn.
 * Trả về hàm hoàn tác.
 */
export async function markStreamRead(def: StreamDef): Promise<() => Promise<void>> {
  const db = await getDb();
  if (def.mediaOnly) {
    const unread = await repo.listStream(db, query(def, 'unread', { limit: 5000 }));
    for (const it of unread) await repo.setRead(db, it.article.id, true);
    await articlesChanged();
    return async () => {
      for (const it of unread) await repo.setRead(db, it.article.id, false);
      await articlesChanged();
    };
  }
  const ids = def.feedIds ?? feeds.value.map((f) => f.id);
  const now = Date.now();
  const before = new Map<string, number>();
  for (const id of ids) {
    before.set(id, (await repo.getWatermark(db, id))?.readBefore ?? 0);
    await repo.markFeedRead(db, id, now);
  }
  await articlesChanged();
  return async () => {
    for (const [id, readBefore] of before) await repo.markFeedRead(db, id, readBefore);
    await articlesChanged();
  };
}
