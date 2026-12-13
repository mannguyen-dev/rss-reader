import { signal } from '@preact/signals';
import { getDb } from '../../core/db/db';
import * as repo from '../../core/db/repo';
import type { StreamItem } from '../../core/db/repo';
import { feeds, folders } from '../feeds/store';
import * as list from '../articles/store';
import { resolveStream } from '../articles/streams';

// Bài đang mở trên màn đọc. undefined = đang tải, null = không tìm thấy.
export const reading = signal<StreamItem | null | undefined>(undefined);

let seq = 0;

/** Mở bài: nạp từ IndexedDB và đánh dấu đã đọc. */
export async function openArticle(id: string): Promise<void> {
  const mine = ++seq;
  if (reading.value?.article.id !== id) reading.value = undefined;
  const item = await repo.getStreamItem(await getDb(), id);
  if (mine !== seq) return;
  reading.value = item ?? null;
  if (item && !item.read) await setRead(true);
}

function patch(p: Partial<StreamItem>) {
  if (reading.value) reading.value = { ...reading.value, ...p };
}

export async function setRead(read: boolean): Promise<void> {
  const it = reading.value;
  if (!it) return;
  patch({ read });
  await list.setRead(it.article.id, read);
}

export async function toggleSaved(): Promise<boolean> {
  const it = reading.value;
  if (!it) return false;
  const saved = !it.state?.saved;
  patch({ state: { ...(it.state ?? { articleId: it.article.id, read: it.read, hidden: false, updatedAt: 0 }), saved } });
  await list.setSaved(it.article.id, saved);
  return saved;
}

/** Lưu tỉ lệ đã đọc (0–1). Chỉ ghi khi đổi đáng kể để không làm đầy outbox. */
export async function savePosition(id: string, ratio: number): Promise<void> {
  const it = reading.value;
  // Bài video/podcast lưu vị trí theo giây (saveMediaPosition), không theo tỉ lệ cuộn.
  if (it?.article.id === id && it.article.media) return;
  const old = it?.article.id === id ? (it.state?.position ?? 0) : 0;
  if (Math.abs(ratio - old) < 0.05) return;
  const state = await repo.setPosition(await getDb(), id, Math.min(1, ratio));
  if (reading.value?.article.id === id) patch({ state });
}

/** Lưu vị trí xem/nghe (giây). */
export async function saveMediaPosition(id: string, sec: number): Promise<void> {
  const state = await repo.setPosition(await getDb(), id, Math.floor(sec));
  if (reading.value?.article.id === id) patch({ state });
}

/** Vài video/tập khác của cùng nguồn, mới nhất trước. */
export async function moreFromFeed(feedId: string, exceptId: string, n = 3): Promise<StreamItem[]> {
  const all = await repo.listStream(await getDb(), { feedIds: [feedId], mediaOnly: true, limit: n + 1 });
  return all.filter((i) => i.article.id !== exceptId).slice(0, n);
}

/** Danh sách để chuyển bài: dòng tin đang mở; mở thẳng link bài thì dùng "Tất cả bài". */
export async function ensureList(): Promise<void> {
  if (list.currentStream.value) return;
  const def = resolveStream('', undefined, feeds.value, folders.value);
  if (def) await list.loadStream(def, def.defaultFilter);
}

export function neighbours(id: string): { prev?: string; next?: string; index: number; total: number } {
  const all = list.items.value;
  const i = all.findIndex((x) => x.article.id === id);
  if (i < 0) return { index: -1, total: all.length };
  return {
    ...(i > 0 ? { prev: all[i - 1]!.article.id } : {}),
    ...(i < all.length - 1 ? { next: all[i + 1]!.article.id } : {}),
    index: i,
    total: all.length
  };
}

/** Id bài tiếp theo; nạp thêm trang nếu đang ở cuối danh sách đã tải. */
export async function nextId(id: string): Promise<string | undefined> {
  let n = neighbours(id);
  if (!n.next && n.index >= 0 && list.hasMore.value) {
    await list.loadMore();
    n = neighbours(id);
  }
  return n.next;
}

/** Số phút đọc ước tính (~220 từ/phút), tối thiểu 1. */
export function readMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
