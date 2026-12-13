import { PROXY_URL } from '../../core/config';
import { fetchDoc } from '../../core/feed/fetcher';
import { parseFeed } from '../../core/feed/parse';
import { parseComments, redditCommentsFeed, type Comment } from '../../core/feed/social';

// Bình luận Reddit: tải RSS của bài lúc mở (trực tiếp, lỗi CORS thì qua proxy). Không lưu vào máy:
// bình luận thay đổi liên tục và có thể rất nhiều.

export type CommentsResult = { ok: true; comments: Comment[] } | { ok: false };

const cache = new Map<string, { at: number; comments: Comment[] }>();
const FRESH_MS = 5 * 60_000;

export async function loadComments(postUrl: string, sort: 'new' | 'top', now = Date.now()): Promise<CommentsResult> {
  const url = redditCommentsFeed(postUrl, sort);
  if (!url) return { ok: false };
  const hit = cache.get(url);
  if (hit && now - hit.at < FRESH_MS) return { ok: true, comments: hit.comments };
  try {
    const doc = await fetchDoc(url, PROXY_URL ? { proxyUrl: PROXY_URL } : {});
    const comments = parseComments(parseFeed(doc.body, doc.contentType), postUrl);
    cache.set(url, { at: now, comments });
    return { ok: true, comments };
  } catch {
    return { ok: false };
  }
}
