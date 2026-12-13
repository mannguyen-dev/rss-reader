import { computed, signal } from '@preact/signals';
import { online } from '../../core/net';
import { PROXY_URL } from '../../core/config';
import { getDb } from '../../core/db/db';
import * as repo from '../../core/db/repo';
import type { Feed, Folder } from '../../core/db/schema';
import { buildOpml, parseOpml } from '../../core/feed/opml';
import * as service from '../../core/feed/service';
import type { AddResult, FeedDeps, RefreshResult } from '../../core/feed/service';
import { t } from '../../core/i18n';
import { showToast } from '../../core/ui/toast';
import { prefetchFullText } from '../../core/feed/fulltext';

// Store dùng chung cho nguồn tin và thư mục. Component đọc signal, gọi hàm ở đây; không gọi IndexedDB trực tiếp.

export const feeds = signal<Feed[]>([]);
export const folders = signal<Folder[]>([]);
export const stats = signal<repo.LibraryStats>({ total: 0, saved: 0, unreadByFeed: {}, unreadMediaByFeed: {} });
export const unread = computed(() => stats.value.unreadByFeed);
/** Lần làm mới thành công gần nhất (để hiện "Cập nhật … trước" và giờ kiểm tra tiếp theo). */
export const lastRefreshAt = signal<number | undefined>(undefined);
export const libraryReady = signal(false);
export const refreshing = signal(false);
/** Tăng mỗi khi bài hoặc trạng thái đọc đổi, để danh sách bài tải lại. */
export const articlesVersion = signal(0);

export const feedById = computed(() => new Map(feeds.value.map((f) => [f.id, f])));
export const totalUnread = computed(() => Object.values(unread.value).reduce((a, b) => a + b, 0));

async function deps(): Promise<FeedDeps> {
  return { db: await getDb(), ...(PROXY_URL ? { proxyUrl: PROXY_URL } : {}) };
}

export async function reloadLibrary(): Promise<void> {
  const db = await getDb();
  const [f, d, st] = await Promise.all([repo.listFeeds(db), repo.listFolders(db), repo.libraryStats(db)]);
  feeds.value = f;
  folders.value = d;
  stats.value = st;
  // Sau khi mở lại app: lấy lần tải thành công gần nhất làm mốc "Cập nhật …".
  lastRefreshAt.value ??= Math.max(0, ...f.map((x) => x.lastOkAt ?? 0)) || undefined;
  libraryReady.value = true;
}

/** Sau khi bài/trạng thái đọc đổi: đếm lại chưa đọc và báo danh sách tải lại. */
export async function articlesChanged(): Promise<void> {
  stats.value = await repo.libraryStats(await getDb());
  articlesVersion.value++;
}

async function afterWrite(): Promise<void> {
  await reloadLibrary();
  articlesVersion.value++;
}

export async function addFromInput(input: string, folderId?: string): Promise<AddResult> {
  const r = await service.addFeedFromInput(await deps(), input, folderId);
  if (r.type === 'added') await afterWrite();
  return r;
}

export async function addChosen(url: string, folderId?: string): Promise<AddResult> {
  const r = await service.addFeedUrl(await deps(), url, folderId);
  if (r.type === 'added') await afterWrite();
  return r;
}

export async function createFolder(name: string): Promise<Folder> {
  const folder = await repo.saveFolder(await getDb(), { name });
  await reloadLibrary();
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  await repo.saveFolder(await getDb(), { id, name: name.slice(0, 100) });
  await reloadLibrary();
}

/** Xoá thư mục; nguồn bên trong chuyển ra "Chưa xếp thư mục" (repo lo việc chuyển + outbox). */
export async function removeFolder(id: string): Promise<void> {
  await repo.deleteFolder(await getDb(), id);
  await reloadLibrary();
}

export async function updateFeed(feed: Feed, patch: Partial<Pick<Feed, 'title' | 'folderId' | 'fullText' | 'muted'>>): Promise<void> {
  const next = { ...feed, ...patch };
  if (patch.title !== undefined) next.title = patch.title.trim().slice(0, 200) || feed.title;
  if ('folderId' in patch && !patch.folderId) delete next.folderId;
  if ('fullText' in patch && !patch.fullText) delete next.fullText;
  if ('muted' in patch && !patch.muted) delete next.muted;
  await repo.saveFeed(await getDb(), next);
  await reloadLibrary();
}

/** Ẩn/hiện bài của nguồn trong các dòng gộp; báo kèm nút hoàn tác. */
export async function setFeedMuted(feed: Feed, muted: boolean): Promise<void> {
  await updateFeed(feed, { muted });
  showToast(t(muted ? 'feed.mutedToast' : 'feed.unmutedToast', { title: feed.title }), {
    label: t('common.undo'),
    run: () => void updateFeed({ ...feed, ...(muted ? { muted: true } : {}) }, { muted: !muted })
  });
}

export async function removeFeed(id: string): Promise<void> {
  await repo.deleteFeed(await getDb(), id);
  await afterWrite();
}

export async function refreshOne(feed: Feed): Promise<RefreshResult> {
  const r = await service.refreshFeed(await deps(), feed);
  await afterWrite();
  return r;
}

export async function changeUrl(feed: Feed, url: string) {
  const r = await service.changeFeedUrl(await deps(), feed, url);
  await afterWrite();
  return r;
}

export async function suggestNewUrl(feed: Feed) {
  return service.rediscover(await deps(), feed);
}

/** Làm mới mọi nguồn. Trả về số bài mới. Bỏ qua nếu đang làm mới. */
export async function refreshAllFeeds(force = false): Promise<number | undefined> {
  // Offline: không tải để khỏi ghi lỗi "mất mạng" cho mọi nguồn.
  if (refreshing.value || !online.value) return undefined;
  refreshing.value = true;
  try {
    const results = await service.refreshAll(await deps(), { force });
    lastRefreshAt.value = Date.now();
    await afterWrite();
    // Tải sẵn toàn bài cho nguồn bật "tải trước" (chạy nền, không giữ trạng thái đang làm mới).
    void deps().then((d) => prefetchFullText(d, feeds.value)).then(async (n) => {
      if (n) await articlesChanged();
    });
    return results.reduce((n, r) => n + ('newArticles' in r ? r.newArticles : 0), 0);
  } finally {
    refreshing.value = false;
  }
}

const DAY = 86_400_000;
/** Bài chưa đọc vẫn bị dọn sau chừng này ngày để máy không đầy dần. */
const MAX_KEEP_DAYS = 180;

/** Dọn bài cũ theo hạn trong Cài đặt (giữ bài đã lưu). Trả về số bài đã xoá. */
export async function pruneOld(keepDays: number, now = Date.now()): Promise<number> {
  const removed = await repo.pruneArticles(await getDb(), { readBefore: now - keepDays * DAY, anyBefore: now - Math.max(MAX_KEEP_DAYS, keepDays) * DAY });
  if (removed) await articlesChanged();
  return removed;
}

export async function importOpmlText(text: string): Promise<{ added: number; skipped: number }> {
  const r = await service.importOpml(await deps(), parseOpml(text));
  await reloadLibrary();
  if (r.added) void refreshAllFeeds(true);
  return r;
}

export function exportOpml(): string {
  return buildOpml(feeds.value, folders.value);
}

export async function isOnboarded(): Promise<boolean> {
  return (await repo.getMeta<boolean>(await getDb(), 'onboarded')) === true;
}

export async function setOnboarded(): Promise<void> {
  await repo.setMeta(await getDb(), 'onboarded', true);
}
