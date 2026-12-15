import type { DBSchema } from 'idb';

// Kiểu dữ liệu lưu trong IndexedDB. Xem docs/ARCHITECTURE.md (Data model).
// Thời gian đều là epoch milliseconds.

export type FeedKind = 'rss' | 'atom' | 'json';
export type Platform =
  | 'reddit' | 'youtube' | 'mastodon' | 'bluesky' | 'medium' | 'substack'
  | 'wordpress' | 'blogger' | 'tumblr' | 'github' | 'hackernews' | 'dev';

export interface Folder {
  id: string;
  name: string;
  order: number;
  updatedAt: number;
  deletedAt?: number;
}

/** Lỗi tải nguồn, dùng để hiện màn lỗi nguồn và giãn lịch thử lại. */
export type FeedErrorCode = 'network' | 'timeout' | 'http' | 'gone' | 'too-large' | 'not-feed' | 'parse' | 'proxy' | 'blocked';

export interface Feed {
  id: string;
  url: string;
  title: string;
  siteUrl?: string;
  iconUrl?: string;
  folderId?: string;
  kind: FeedKind;
  platform?: Platform;
  // Trạng thái tải: chỉ ở máy này, không đồng bộ.
  lastFetchedAt?: number;
  lastOkAt?: number;
  errorCount: number;
  lastError?: FeedErrorCode;
  viaProxy: boolean;
  /** Tải toàn bài từ trang gốc (đồng bộ): 'open' = khi mở bài, 'prefetch' = tải sẵn khi làm mới. Không có = chỉ khi bấm. */
  fullText?: FullTextMode;
  /** Ẩn bài của nguồn khỏi các dòng gộp (Tất cả, Chưa đọc, Media, MXH, thư mục); dòng riêng của nguồn vẫn đọc được. Đồng bộ. */
  muted?: boolean;
  updatedAt: number;
  deletedAt?: number;
}

export type FullTextMode = 'open' | 'prefetch';

export interface Media {
  type: 'video' | 'audio';
  url: string;
  mime?: string;
  duration?: number;
  /** ID video YouTube, để nhúng qua youtube-nocookie. */
  youtubeId?: string;
}

export interface Article {
  id: string;
  feedId: string;
  guid: string;
  url?: string;
  title: string;
  author?: string;
  publishedAt: number;
  /** Văn bản thuần, đã cắt ngắn, cho danh sách và tìm kiếm. */
  summary: string;
  /** HTML đã qua DOMPurify. Không bao giờ lưu HTML chưa sanitize. */
  contentHtml: string;
  media?: Media;
  thumbUrl?: string;
  fetchedAt: number;
  /** Toàn bài tách từ trang gốc (Readability), đã qua DOMPurify. Chỉ ở máy. */
  fullHtml?: string;
  fullAt?: number;
}

export interface ItemState {
  articleId: string;
  read: boolean;
  saved: boolean;
  savedAt?: number;
  hidden: boolean;
  /** Giây đã nghe/xem, hoặc tỉ lệ 0–1 đã đọc. */
  position?: number;
  updatedAt: number;
}

export interface Watermark {
  feedId: string;
  /** Bài đăng trước thời điểm này coi như đã đọc. */
  readBefore: number;
  updatedAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
  updatedAt: number;
}

export type SyncCollection = 'folders' | 'feeds' | 'item_states' | 'watermarks' | 'settings';

export interface OutboxEntry {
  seq?: number;
  collection: SyncCollection;
  recordId: string;
  op: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: number;
  tries: number;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

export interface RivoDB extends DBSchema {
  folders: { key: string; value: Folder };
  feeds: { key: string; value: Feed; indexes: { by_url: string } };
  articles: {
    key: string;
    value: Article;
    indexes: { by_feed_published: [string, number]; by_published: number };
  };
  states: { key: string; value: ItemState; indexes: { by_saved: number } };
  watermarks: { key: string; value: Watermark };
  settings: { key: string; value: Setting };
  outbox: { key: number; value: OutboxEntry };
  meta: { key: string; value: MetaEntry };
}
