import type { MessageKey } from '../../core/i18n';
import type { Feed, Folder, Platform } from '../../core/db/schema';
import type { LibraryStats, StreamFilter } from '../../core/db/repo';

// Dòng tin: cách chọn tập nguồn/bài cho danh sách. Dùng chung cho trang bài, sidebar và bảng chọn dòng tin.

export type StreamId = 'all' | 'unread' | 'saved' | 'search' | 'media' | 'social' | `folder:${string}` | `feed:${string}`;

/** Nền tảng có bài dạng "bài đăng mạng xã hội", gom vào dòng Mạng xã hội. */
export const SOCIAL_PLATFORMS: ReadonlySet<Platform> = new Set(['reddit', 'mastodon', 'bluesky', 'tumblr', 'hackernews']);

export interface StreamDef {
  id: StreamId;
  /** Tên hiển thị: khoá i18n cho dòng có sẵn, tên thư mục/nguồn cho dòng riêng. */
  titleKey?: MessageKey;
  title?: string;
  feedIds?: string[];
  mediaOnly?: boolean;
  /** Bộ lọc mặc định khi vào dòng (Chưa đọc mở sẵn bộ lọc chưa đọc). */
  defaultFilter: StreamFilter;
  href: string;
}

/** Dòng "Đã lưu" (trang /saved). */
export const SAVED_STREAM: StreamDef = { id: 'saved', titleKey: 'nav.saved', defaultFilter: 'saved', href: '/saved' };

/** Từ tham số URL /s/:stream/:id → định nghĩa dòng tin. Nguồn/thư mục không tồn tại → undefined. */
export function resolveStream(stream: string | undefined, id: string | undefined, feeds: Feed[], folders: Folder[]): StreamDef | undefined {
  switch (stream) {
    case undefined:
    case '':
      return { id: 'all', titleKey: 'nav.all', defaultFilter: 'all', href: '/' };
    case 'unread':
      return { id: 'unread', titleKey: 'nav.unread', defaultFilter: 'unread', href: '/s/unread' };
    case 'media':
      return { id: 'media', titleKey: 'nav.media', mediaOnly: true, defaultFilter: 'all', href: '/s/media' };
    case 'social':
      return {
        id: 'social', titleKey: 'nav.social', defaultFilter: 'all', href: '/s/social',
        feedIds: feeds.filter((f) => f.platform && SOCIAL_PLATFORMS.has(f.platform)).map((f) => f.id)
      };
    case 'folder': {
      const folder = folders.find((f) => f.id === id);
      if (!folder) return undefined;
      return { id: `folder:${folder.id}`, title: folder.name, defaultFilter: 'all', href: `/s/folder/${folder.id}`, feedIds: feeds.filter((f) => f.folderId === folder.id).map((f) => f.id) };
    }
    case 'feed': {
      const feed = feeds.find((f) => f.id === id);
      if (!feed) return undefined;
      return { id: `feed:${feed.id}`, title: feed.title, defaultFilter: 'all', href: `/s/feed/${feed.id}`, feedIds: [feed.id] };
    }
    default:
      return undefined;
  }
}

/** Số bài chưa đọc của một dòng tin. */
export function streamUnread(def: Pick<StreamDef, 'feedIds' | 'mediaOnly'>, stats: LibraryStats): number {
  const source = def.mediaOnly ? stats.unreadMediaByFeed : stats.unreadByFeed;
  const ids = def.feedIds ?? Object.keys(source);
  return ids.reduce((n, id) => n + (source[id] ?? 0), 0);
}
