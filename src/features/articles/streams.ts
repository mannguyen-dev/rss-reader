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
  // Nguồn đã ẩn không góp bài vào các dòng gộp; chỉ dòng riêng của nguồn còn hiện bài của nó.
  const shown = feeds.filter((f) => !f.muted);
  const allShown = shown.length === feeds.length ? {} : { feedIds: shown.map((f) => f.id) };
  switch (stream) {
    case undefined:
    case '':
      return { id: 'all', titleKey: 'nav.all', defaultFilter: 'all', href: '/', ...allShown };
    case 'unread':
      return { id: 'unread', titleKey: 'nav.unread', defaultFilter: 'unread', href: '/s/unread', ...allShown };
    case 'media':
      return { id: 'media', titleKey: 'nav.media', mediaOnly: true, defaultFilter: 'all', href: '/s/media', ...allShown };
    case 'social':
      return {
        id: 'social', titleKey: 'nav.social', defaultFilter: 'all', href: '/s/social',
        feedIds: shown.filter((f) => f.platform && SOCIAL_PLATFORMS.has(f.platform)).map((f) => f.id)
      };
    case 'folder': {
      const folder = folders.find((f) => f.id === id);
      if (!folder) return undefined;
      return { id: `folder:${folder.id}`, title: folder.name, defaultFilter: 'all', href: `/s/folder/${folder.id}`, feedIds: shown.filter((f) => f.folderId === folder.id).map((f) => f.id) };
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

/** Nền tảng có mặt trong dòng Mạng xã hội, để hiện hàng lọc theo nền tảng. */
export function socialPlatforms(def: StreamDef, feeds: Feed[]): Platform[] {
  if (def.id !== 'social') return [];
  const ids = new Set(def.feedIds);
  const found = new Set(feeds.filter((f) => ids.has(f.id) && f.platform).map((f) => f.platform!));
  return [...SOCIAL_PLATFORMS].filter((p) => found.has(p));
}

/** Dòng Mạng xã hội thu hẹp theo một nền tảng (?p=reddit). Nền tảng lạ → giữ nguyên. */
export function narrowPlatform(def: StreamDef, feeds: Feed[], platform: string | undefined): StreamDef {
  if (def.id !== 'social' || !platform || !SOCIAL_PLATFORMS.has(platform as Platform)) return def;
  const ids = new Set(def.feedIds);
  return { ...def, href: `${def.href}?p=${platform}`, feedIds: feeds.filter((f) => ids.has(f.id) && f.platform === platform).map((f) => f.id) };
}

/** Số bài chưa đọc của một dòng tin. */
export function streamUnread(def: Pick<StreamDef, 'feedIds' | 'mediaOnly'>, stats: LibraryStats): number {
  const source = def.mediaOnly ? stats.unreadMediaByFeed : stats.unreadByFeed;
  const ids = def.feedIds ?? Object.keys(source);
  return ids.reduce((n, id) => n + (source[id] ?? 0), 0);
}
