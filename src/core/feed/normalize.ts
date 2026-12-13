import type { Article, Media } from '../db/schema';
import type { ParsedFeed, ParsedItem } from './parse';
import { firstImage, htmlToText, safeUrl, sanitizeHtml, youtubeId } from './sanitize';

const HTTP = ['http:', 'https:'];
const SUMMARY_MAX = 300;
const TITLE_MAX = 300;

/** ID bài giống nhau trên mọi máy: SHA-256(feedUrl + "\n" + guid), 32 ký tự hex đầu. */
export async function articleId(feedUrl: string, guid: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${feedUrl}\n${guid}`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toMedia(item: ParsedItem, base: string): Media | undefined {
  const yt = item.youtubeId ?? youtubeId(item.url);
  if (yt) return { type: 'video', url: `https://www.youtube.com/watch?v=${yt}`, youtubeId: yt };
  const m = item.media;
  const url = m && safeUrl(m.url, base, HTTP);
  if (!m || !url) return undefined;
  const type = m.mime?.startsWith('video/') || /\.(mp4|webm|m4v|mov)(\?|$)/i.test(url) ? 'video' : 'audio';
  return { type, url: url.replace(/^http:/, 'https:'), ...(m.mime ? { mime: m.mime } : {}), ...(m.duration ? { duration: m.duration } : {}) };
}

/**
 * Đổi feed đã parse thành Article để lưu: sanitize HTML, URL tuyệt đối, ID ổn định.
 * Bài thiếu ngày đăng lấy `now` trừ thứ tự để giữ đúng thứ tự trong feed.
 */
export async function toArticles(feed: ParsedFeed, feedId: string, feedUrl: string, now: number): Promise<Article[]> {
  const out: Article[] = [];
  const seen = new Set<string>();
  for (const [i, item] of feed.items.entries()) {
    const url = safeUrl(item.url, feedUrl, HTTP);
    const base = url ?? feedUrl;
    const title = htmlToText(item.title ?? '', TITLE_MAX);
    const guid = item.guid ?? url ?? (title ? `${title}|${item.publishedAt ?? ''}` : undefined);
    if (!guid) continue;
    const id = await articleId(feedUrl, guid);
    if (seen.has(id)) continue;
    seen.add(id);

    const contentHtml = sanitizeHtml(item.contentHtml ?? item.summaryHtml ?? '', base);
    const summary = htmlToText(item.summaryHtml ?? item.contentHtml ?? '', SUMMARY_MAX);
    const media = toMedia(item, base);
    const thumb = safeUrl(item.thumbUrl, base, HTTP)?.replace(/^http:/, 'https:')
      ?? (media?.youtubeId ? `https://i.ytimg.com/vi/${media.youtubeId}/hqdefault.jpg` : undefined)
      ?? firstImage(contentHtml);

    out.push({
      id, feedId, guid,
      ...(url ? { url } : {}),
      title: title || summary.slice(0, 80) || url || '',
      ...(item.author ? { author: htmlToText(item.author, 100) } : {}),
      publishedAt: item.publishedAt ?? now - i,
      summary,
      contentHtml,
      ...(media ? { media } : {}),
      ...(thumb ? { thumbUrl: thumb } : {}),
      fetchedAt: now
    });
  }
  return out;
}
