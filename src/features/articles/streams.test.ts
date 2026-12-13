import { describe, expect, it } from 'vitest';
import type { Feed, Folder } from '../../core/db/schema';
import { narrowPlatform, resolveStream, socialPlatforms, streamUnread } from './streams';

const base = { kind: 'rss' as const, errorCount: 0, viaProxy: false, updatedAt: 0, title: 't' };
const feeds: Feed[] = [
  { ...base, id: 'r', url: 'https://www.reddit.com/r/x/.rss', platform: 'reddit', folderId: 'd' },
  { ...base, id: 'b', url: 'https://blog.example.com/feed', folderId: 'd' },
  { ...base, id: 'y', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC1', platform: 'youtube' }
];
const folders: Folder[] = [{ id: 'd', name: 'Công nghệ', order: 0, updatedAt: 0 }];
const stats = { total: 9, saved: 1, unreadByFeed: { r: 2, b: 3, y: 4 }, unreadMediaByFeed: { y: 4 } };

describe('streams', () => {
  it('dòng có sẵn và dòng theo thư mục/nguồn', () => {
    expect(resolveStream(undefined, undefined, feeds, folders)).toMatchObject({ id: 'all', defaultFilter: 'all' });
    expect(resolveStream('unread', undefined, feeds, folders)).toMatchObject({ defaultFilter: 'unread' });
    expect(resolveStream('social', undefined, feeds, folders)?.feedIds).toEqual(['r']);
    expect(resolveStream('folder', 'd', feeds, folders)).toMatchObject({ title: 'Công nghệ', feedIds: ['r', 'b'] });
    expect(resolveStream('feed', 'y', feeds, folders)?.feedIds).toEqual(['y']);
    expect(resolveStream('folder', 'nope', feeds, folders)).toBeUndefined();
    expect(resolveStream('lạ', undefined, feeds, folders)).toBeUndefined();
  });

  it('đếm chưa đọc theo dòng', () => {
    expect(streamUnread({}, stats)).toBe(9);
    expect(streamUnread({ mediaOnly: true }, stats)).toBe(4);
    expect(streamUnread({ feedIds: ['r', 'b'] }, stats)).toBe(5);
  });

  it('dòng Mạng xã hội lọc theo nền tảng', () => {
    const list: Feed[] = [...feeds, { ...base, id: 'm', url: 'https://mastodon.example/@a.rss', platform: 'mastodon' }];
    const social = resolveStream('social', undefined, list, folders)!;
    expect(socialPlatforms(social, list)).toEqual(['reddit', 'mastodon']);
    expect(narrowPlatform(social, list, 'mastodon')).toMatchObject({ feedIds: ['m'], href: '/s/social?p=mastodon' });
    expect(narrowPlatform(social, list, 'youtube')).toBe(social);
    expect(narrowPlatform(social, list, undefined)).toBe(social);
    const all = resolveStream(undefined, undefined, list, folders)!;
    expect(socialPlatforms(all, list)).toEqual([]);
  });

  it('nguồn đã ẩn: không góp bài/số chưa đọc vào dòng gộp, dòng riêng vẫn còn', () => {
    const muted = feeds.map((f) => (f.id === 'b' || f.id === 'r' ? { ...f, muted: true } : f));
    const all = resolveStream('', undefined, muted, folders)!;
    expect(all.feedIds).toEqual(['y']);
    expect(streamUnread(all, stats)).toBe(4);
    expect(resolveStream('unread', undefined, muted, folders)?.feedIds).toEqual(['y']);
    expect(resolveStream('social', undefined, muted, folders)?.feedIds).toEqual([]);
    const folder = resolveStream('folder', 'd', muted, folders)!;
    expect(folder.feedIds).toEqual([]);
    expect(streamUnread(folder, stats)).toBe(0);
    expect(resolveStream('feed', 'b', muted, folders)?.feedIds).toEqual(['b']);
    // Không nguồn nào ẩn: giữ nguyên "mọi nguồn" (không liệt kê).
    expect(resolveStream('', undefined, feeds, folders)?.feedIds).toBeUndefined();
  });
});
