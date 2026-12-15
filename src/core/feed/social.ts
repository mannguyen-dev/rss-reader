import type { Article, Feed, Platform } from '../db/schema';
import type { ParsedFeed } from './parse';
import { htmlToText, sanitizeHtml } from './sanitize';

// Bài đăng mạng xã hội (Reddit, Mastodon, Bluesky): dựng URL RSS từ ô nhập theo nền tảng,
// tên/handle hiển thị trên thẻ, và bình luận Reddit lấy từ RSS của bài. Không có số like/upvote (PRD).

/** Nền tảng hiện bài dạng thẻ mạng xã hội. */
export const SOCIAL_CARD_PLATFORMS: ReadonlySet<Platform> = new Set(['reddit', 'mastodon', 'bluesky']);

export type RedditSort = 'hot' | 'new' | 'top';
export type HnSection = 'front' | 'newest' | 'best' | 'ask' | 'show';
export const HN_SECTIONS: readonly HnSection[] = ['front', 'newest', 'best', 'ask', 'show'];

/** Nền tảng có trong bảng "Thêm từ nền tảng phổ biến", theo thứ tự của mock. */
export const ADD_PLATFORMS: readonly Platform[] = [
  'reddit', 'youtube', 'mastodon', 'bluesky', 'medium', 'substack',
  'wordpress', 'blogger', 'tumblr', 'github', 'hackernews', 'dev'
];

export interface BuildOptions {
  redditSort?: RedditSort;
  hnSection?: HnSection;
}

export interface BuiltUrl {
  url: string;
  /** URL là trang (kênh YouTube @tên), cần tải trang để dò feed. */
  discover?: boolean;
}

const enc = encodeURIComponent;
const LABEL = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i;
const DOMAIN = /^(?=.{4,253}$)([a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i;

/** Bỏ khoảng trắng, https://, www. và dấu / ở cuối. */
function tidy(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
}

/** Dựng URL RSS từ ô nhập của bảng thêm theo nền tảng. Ô nhập không hợp lệ → undefined. */
export function buildPlatformUrl(platform: Platform, raw: string, opts: BuildOptions = {}): BuiltUrl | undefined {
  const v = tidy(raw);
  if (platform === 'hackernews') {
    const s = opts.hnSection ?? 'front';
    return { url: s === 'front' ? 'https://news.ycombinator.com/rss' : `https://hnrss.org/${s}` };
  }
  if (!v || v.length > 200 || /\s/.test(v)) return undefined;

  switch (platform) {
    case 'reddit': {
      const name = v.replace(/^(reddit\.com\/)?\/?r\//i, '');
      // Tên subreddit: chữ, số, gạch dưới; cho phép gộp nhiều subreddit bằng dấu +.
      if (!/^[a-z\d_]{2,21}(\+[a-z\d_]{2,21})*$/i.test(name)) return undefined;
      const path = { hot: '.rss', new: 'new/.rss', top: 'top/.rss?t=week' }[opts.redditSort ?? 'hot'];
      return { url: `https://www.reddit.com/r/${name}/${path}` };
    }
    case 'youtube': {
      if (/^@[\w.-]{3,100}$/.test(v)) return { url: `https://www.youtube.com/${v}`, discover: true };
      if (/^(m\.)?(youtube\.com|youtu\.be)\//i.test(v)) return { url: `https://${v.replace(/^m\./i, 'www.').replace(/^youtube/i, 'www.youtube')}`, discover: true };
      return undefined;
    }
    case 'mastodon': {
      const m = /^@?([\w.]{1,64})@([^@/]+)$/.exec(v);
      if (!m || !DOMAIN.test(m[2]!)) return undefined;
      return { url: `https://${m[2]!.toLowerCase()}/@${m[1]}.rss` };
    }
    case 'bluesky': {
      let handle = v.replace(/^(bsky\.app\/profile\/)/i, '').replace(/^@/, '').toLowerCase();
      if (LABEL.test(handle)) handle = `${handle}.bsky.social`;
      if (!DOMAIN.test(handle)) return undefined;
      return { url: `https://bsky.app/profile/${handle}/rss` };
    }
    case 'medium': {
      const name = v.replace(/^medium\.com\//i, '').replace(/^@/, '');
      if (!/^[\w.-]{1,100}$/.test(name)) return undefined;
      return { url: `https://medium.com/feed/@${enc(name)}` };
    }
    case 'substack': {
      const name = v.replace(/\.substack\.com$/i, '').toLowerCase();
      if (LABEL.test(name)) return { url: `https://${name}.substack.com/feed` };
      // Bản tin dùng tên miền riêng.
      return DOMAIN.test(v) ? { url: `https://${v.toLowerCase()}/feed` } : undefined;
    }
    case 'wordpress': {
      // Blog có thể nằm trong thư mục con của site (vd wordpress.org/news): giữ lại đường dẫn.
      const [rawHost = '', ...rest] = v.split('/');
      const path = rest.filter(Boolean).join('/');
      if (path && !/^[\w\-./%~]{1,150}$/.test(path)) return undefined;
      const host = LABEL.test(rawHost) && !path ? `${rawHost.toLowerCase()}.wordpress.com` : rawHost.toLowerCase();
      return DOMAIN.test(host) ? { url: `https://${host}/${path ? `${path}/` : ''}feed/` } : undefined;
    }
    case 'blogger': {
      const name = v.replace(/\.blogspot\.com$/i, '').toLowerCase();
      if (LABEL.test(name)) return { url: `https://${name}.blogspot.com/feeds/posts/default` };
      // Blog Blogger dùng tên miền riêng: feed nằm ở cùng đường dẫn.
      return DOMAIN.test(name) ? { url: `https://${name}/feeds/posts/default` } : undefined;
    }
    case 'tumblr': {
      const name = v.replace(/\.tumblr\.com$/i, '').replace(/^tumblr\.com\//i, '').toLowerCase();
      return LABEL.test(name) ? { url: `https://${name}.tumblr.com/rss` } : undefined;
    }
    case 'github': {
      const m = /^(?:github\.com\/)?([a-z\d](?:[a-z\d-]{0,38}))(?:\/([\w.-]{1,100}))?$/i.exec(v);
      if (!m) return undefined;
      return { url: m[2] ? `https://github.com/${m[1]}/${m[2]}/releases.atom` : `https://github.com/${m[1]}.atom` };
    }
    case 'dev': {
      const tag = /^#([a-z\d]{1,30})$/i.exec(v);
      if (tag) return { url: `https://dev.to/feed/tag/${tag[1]!.toLowerCase()}` };
      const name = v.replace(/^dev\.to\//i, '').replace(/^@/, '');
      return /^[\w-]{1,50}$/.test(name) ? { url: `https://dev.to/feed/${name}` } : undefined;
    }
    default:
      return undefined;
  }
}

export interface SocialHeader {
  /** Chữ trong ảnh đại diện ("r/" với Reddit). */
  initial: string;
  name: string;
  /** Dòng phụ: u/tên (Reddit) hoặc @tên@máy-chủ. */
  handle?: string;
}

/** "/u/minh_dev" → "u/minh_dev". */
export function redditUser(author: string | undefined): string | undefined {
  const m = /^\/?u(?:ser)?\/([\w-]{1,40})$/.exec(author?.trim() ?? '');
  return m ? `u/${m[1]}` : author?.trim() || undefined;
}

function firstLetter(s: string): string {
  return [...s.replace(/^[@#/]+/, '')][0]?.toUpperCase() ?? '?';
}

/** Tên và handle hiển thị trên thẻ bài mạng xã hội. */
export function socialHeader(article: Pick<Article, 'author'>, feed: Pick<Feed, 'url' | 'title' | 'platform'>): SocialHeader {
  let u: URL | undefined;
  try {
    u = new URL(feed.url);
  } catch {
    u = undefined;
  }
  if (feed.platform === 'reddit') {
    const sub = /^\/r\/([\w+]+)/i.exec(u?.pathname ?? '')?.[1];
    const user = redditUser(article.author);
    return sub ? { initial: 'r/', name: `r/${sub}`, ...(user ? { handle: user } : {}) } : { initial: 'r/', name: user ?? feed.title };
  }
  if (feed.platform === 'mastodon' && u) {
    const user = /^\/@([\w.-]+)\.rss$/.exec(u.pathname)?.[1];
    return { initial: firstLetter(feed.title || user || '?'), name: feed.title || `@${user}`, ...(user ? { handle: `@${user}@${u.hostname}` } : {}) };
  }
  if (feed.platform === 'bluesky' && u) {
    const handle = /^\/profile\/([^/]+)\/rss$/.exec(u.pathname)?.[1];
    const h = handle ? decodeURIComponent(handle) : undefined;
    return { initial: firstLetter(feed.title || h || '?'), name: feed.title || `@${h}`, ...(h ? { handle: `@${h}` } : {}) };
  }
  return { initial: firstLetter(feed.title), name: feed.title };
}

/** Bài không có tiêu đề riêng (Mastodon, Bluesky): tiêu đề lúc lưu chỉ là đoạn đầu của nội dung. */
export function hasOwnTitle(a: Pick<Article, 'title' | 'summary' | 'url'>): boolean {
  if (!a.title || a.title === a.url) return false;
  const head = a.title.replace(/…$/, '').trim();
  return !(a.summary && a.summary.startsWith(head));
}

/** Tóm tắt bài Reddit bỏ dòng "submitted by /u/… [link] [comments]" mà RSS Reddit tự thêm. */
export function socialText(a: Pick<Article, 'summary'>, platform: Platform | undefined): string {
  if (platform !== 'reddit') return a.summary;
  return a.summary.replace(/\s*(&#32;)?\s*submitted by\s+\/?u\/[\w-]+.*$/i, '').trim();
}

/** URL bài trên Reddit → URL RSS bình luận của bài. Không phải bài Reddit → undefined. */
export function redditCommentsFeed(postUrl: string | undefined, sort: 'new' | 'top' = 'top'): string | undefined {
  if (!postUrl) return undefined;
  let u: URL;
  try {
    u = new URL(postUrl);
  } catch {
    return undefined;
  }
  if (u.protocol !== 'https:' || !/^(www\.|old\.|new\.)?reddit\.com$/i.test(u.hostname)) return undefined;
  const m = /^\/r\/([\w]+)\/comments\/([a-z\d]{1,12})(?:\/[^/?#]*)?/i.exec(u.pathname);
  if (!m) return undefined;
  return `https://www.reddit.com/r/${m[1]}/comments/${m[2]}/.rss?sort=${sort}`;
}

export interface Comment {
  id: string;
  user: string;
  publishedAt?: number;
  text: string;
}

const COMMENT_MAX = 2000;
const COMMENTS_MAX = 100;

/** Bình luận từ RSS bài Reddit: bỏ mục đầu là chính bài viết, chỉ giữ văn bản thuần. */
export function parseComments(feed: ParsedFeed, postUrl: string): Comment[] {
  const post = postUrl.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/^https:\/\/(old|new)\./, 'https://www.');
  const out: Comment[] = [];
  for (const it of feed.items) {
    const link = (it.url ?? '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    if (!link || link === post || link === post.replace('https://www.', 'https://')) continue;
    const text = htmlToText(sanitizeHtml(it.contentHtml ?? it.summaryHtml ?? ''), COMMENT_MAX);
    if (!text) continue;
    out.push({
      id: it.guid ?? link,
      user: redditUser(it.author) ?? '?',
      ...(it.publishedAt ? { publishedAt: it.publishedAt } : {}),
      text
    });
    if (out.length >= COMMENTS_MAX) break;
  }
  return out;
}
