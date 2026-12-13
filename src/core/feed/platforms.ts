import type { Platform } from '../db/schema';

// Quy tắc đổi URL trang của 12 nền tảng (ADR-008) thành URL RSS, và nhận diện nền tảng của một feed.

export type InputResult =
  | { ok: true; url: string }
  | { ok: false; error: 'invalid-url' };

/** Chuẩn hoá chuỗi người dùng nhập: thêm https:// khi thiếu, chỉ http/https, không kèm mật khẩu. */
export function normalizeUserUrl(input: string): InputResult {
  let raw = input.trim();
  if (!raw || raw.length > 2048 || /\s/.test(raw)) return { ok: false, error: 'invalid-url' };
  raw = raw.replace(/^feed:(\/\/)?/i, 'https://');
  if (!/^[a-z][a-z\d+.-]*:/i.test(raw)) raw = `https://${raw.replace(/^\/+/, '')}`;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'invalid-url' };
    if (u.username || u.password || !u.hostname.includes('.')) return { ok: false, error: 'invalid-url' };
    u.hash = '';
    return { ok: true, url: u.href };
  } catch {
    return { ok: false, error: 'invalid-url' };
  }
}

export interface PlatformMatch {
  platform?: Platform;
  /** URL RSS suy ra trực tiếp; không có thì cần tải trang để dò. */
  feedUrl?: string;
  /** Nền tảng chưa hỗ trợ trong v1 (cần RSSHub). */
  unsupported?: 'facebook' | 'instagram' | 'x' | 'threads' | 'telegram' | 'tiktok';
}

const UNSUPPORTED: Record<string, NonNullable<PlatformMatch['unsupported']>> = {
  'facebook.com': 'facebook', 'fb.com': 'facebook', 'instagram.com': 'instagram',
  'x.com': 'x', 'twitter.com': 'x', 'threads.net': 'threads', 'threads.com': 'threads',
  't.me': 'telegram', 'telegram.me': 'telegram', 'tiktok.com': 'tiktok'
};

const host = (u: URL) => u.hostname.toLowerCase().replace(/^(www|m|mobile|old|new)\./, '');
const segs = (u: URL) => u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
const isHandle = (s: string | undefined) => !!s && /^@[\w.-]+$/.test(s);

/** Nhận diện URL người dùng dán vào; trả về URL RSS nếu suy ra được. */
export function matchPlatform(input: string): PlatformMatch | undefined {
  let u: URL;
  try {
    u = new URL(input);
  } catch {
    return undefined;
  }
  const h = host(u);
  const p = segs(u);
  const enc = encodeURIComponent;

  const unsupported = UNSUPPORTED[h];
  if (unsupported) return { unsupported };

  if (h === 'reddit.com') {
    if ((p[0] === 'r' || p[0] === 'user' || p[0] === 'u') && p[1]) {
      const kind = p[0] === 'r' ? 'r' : 'user';
      return { platform: 'reddit', feedUrl: `https://www.reddit.com/${kind}/${enc(p[1])}/.rss` };
    }
    return { platform: 'reddit', feedUrl: 'https://www.reddit.com/.rss' };
  }
  if (h === 'youtube.com' || h === 'youtu.be') {
    if (p[0] === 'feeds') return { platform: 'youtube', feedUrl: u.href };
    const list = u.searchParams.get('list');
    if (p[0] === 'playlist' && list) return { platform: 'youtube', feedUrl: `https://www.youtube.com/feeds/videos.xml?playlist_id=${enc(list)}` };
    if (p[0] === 'channel' && p[1]?.startsWith('UC')) return { platform: 'youtube', feedUrl: `https://www.youtube.com/feeds/videos.xml?channel_id=${enc(p[1])}` };
    // @handle, /c/…, /user/…: cần tải trang kênh để lấy channel_id (trang có <link rel="alternate">).
    return { platform: 'youtube' };
  }
  if (h === 'bsky.app' && p[0] === 'profile' && p[1]) {
    return { platform: 'bluesky', feedUrl: `https://bsky.app/profile/${enc(p[1])}/rss` };
  }
  if (h === 'medium.com') {
    if (p[0] === 'feed') return { platform: 'medium', feedUrl: u.href };
    if (p[0]) return { platform: 'medium', feedUrl: `https://medium.com/feed/${enc(p[0]).replace('%40', '@')}` };
  }
  if (h.endsWith('.medium.com')) return { platform: 'medium', feedUrl: `https://${h}/feed` };
  if (h.endsWith('.substack.com')) return { platform: 'substack', feedUrl: `https://${h}/feed` };
  if (h.endsWith('.wordpress.com')) return { platform: 'wordpress', feedUrl: `https://${h}/feed/` };
  if (h.endsWith('.blogspot.com')) return { platform: 'blogger', feedUrl: `https://${h}/feeds/posts/default` };
  if (h.endsWith('.tumblr.com')) return { platform: 'tumblr', feedUrl: `https://${h}/rss` };
  if (h === 'tumblr.com' && p[0] && !['dashboard', 'explore', 'tagged', 'search'].includes(p[0])) {
    return { platform: 'tumblr', feedUrl: `https://${enc(p[0])}.tumblr.com/rss` };
  }
  if (h === 'github.com' && p[0]) {
    const [owner, repo, section] = p;
    if (!repo) return { platform: 'github', feedUrl: `https://github.com/${enc(owner)}.atom` };
    const base = `https://github.com/${enc(owner)}/${enc(repo)}`;
    if (section === 'commits') return { platform: 'github', feedUrl: `${base}/commits.atom` };
    if (section === 'tags') return { platform: 'github', feedUrl: `${base}/tags.atom` };
    return { platform: 'github', feedUrl: `${base}/releases.atom` };
  }
  if (h === 'news.ycombinator.com') return { platform: 'hackernews', feedUrl: 'https://news.ycombinator.com/rss' };
  if (h === 'hnrss.org') return { platform: 'hackernews', feedUrl: u.href };
  if (h === 'dev.to') {
    if (p[0] === 'feed') return { platform: 'dev', feedUrl: u.href };
    return { platform: 'dev', feedUrl: p[0] ? `https://dev.to/feed/${enc(p[0])}` : 'https://dev.to/feed' };
  }
  // Mastodon và các máy chủ fediverse tương thích: https://máy-chủ/@tên → /@tên.rss
  if (p.length === 1 && isHandle(p[0]) && !p[0]!.endsWith('.rss')) {
    return { platform: 'mastodon', feedUrl: `${u.origin}/${p[0]}.rss` };
  }
  return undefined;
}

/** Nền tảng của một URL feed đã chốt (để hiện biểu tượng và gom vào dòng Mạng xã hội/Media). */
export function detectPlatform(feedUrl: string): Platform | undefined {
  let u: URL;
  try {
    u = new URL(feedUrl);
  } catch {
    return undefined;
  }
  const h = host(u);
  if (h === 'reddit.com') return 'reddit';
  if (h === 'youtube.com') return 'youtube';
  if (h === 'bsky.app') return 'bluesky';
  if (h === 'medium.com' || h.endsWith('.medium.com')) return 'medium';
  if (h.endsWith('.substack.com')) return 'substack';
  if (h.endsWith('.wordpress.com')) return 'wordpress';
  if (h.endsWith('.blogspot.com')) return 'blogger';
  if (h.endsWith('.tumblr.com')) return 'tumblr';
  if (h === 'github.com') return 'github';
  if (h === 'news.ycombinator.com' || h === 'hnrss.org') return 'hackernews';
  if (h === 'dev.to') return 'dev';
  if (/^\/@[\w.-]+\.rss$/.test(u.pathname)) return 'mastodon';
  return undefined;
}
