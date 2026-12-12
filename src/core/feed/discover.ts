// Dò feed từ một trang HTML: <link rel="alternate" type="…rss/atom/json…">, rồi đoán đường dẫn phổ biến.

const FEED_TYPES = /^application\/(rss|atom|feed|rdf)\+(xml|json)$|^application\/(rss|atom|xml)$|^text\/xml$/i;

export interface FeedLink {
  url: string;
  title?: string;
}

export function discoverFeedLinks(html: string, pageUrl: string): FeedLink[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // <base href> của trang được tôn trọng, nhưng chỉ khi là http(s).
  let base = pageUrl;
  const baseHref = doc.querySelector('base[href]')?.getAttribute('href');
  if (baseHref) {
    try {
      const b = new URL(baseHref, pageUrl);
      if (b.protocol === 'https:' || b.protocol === 'http:') base = b.href;
    } catch { /* bỏ qua base hỏng */ }
  }
  const out: FeedLink[] = [];
  const seen = new Set<string>();
  for (const link of doc.querySelectorAll('link[rel][href]')) {
    const rel = (link.getAttribute('rel') ?? '').toLowerCase().split(/\s+/);
    const type = (link.getAttribute('type') ?? '').trim();
    if (!rel.includes('alternate') || !FEED_TYPES.test(type)) continue;
    let url: string;
    try {
      const u = new URL(link.getAttribute('href') ?? '', base);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
      url = u.href;
    } catch {
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    const title = link.getAttribute('title')?.trim();
    out.push({ url, ...(title ? { title } : {}) });
  }
  // Feed bình luận (WordPress…) ít khi là thứ người dùng muốn: đưa xuống cuối.
  return out.sort((a, b) => Number(/comments?/i.test(a.url)) - Number(/comments?/i.test(b.url)));
}

const COMMON_PATHS = ['/feed', '/rss', '/feed.xml', '/rss.xml', '/atom.xml', '/index.xml'];

/** Đường dẫn feed hay gặp, thử khi trang không khai báo <link rel="alternate">. */
export function commonFeedUrls(pageUrl: string): string[] {
  const origin = new URL(pageUrl).origin;
  return COMMON_PATHS.map((p) => origin + p);
}
