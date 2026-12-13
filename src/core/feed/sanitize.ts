import DOMPurify from 'dompurify';

// Mọi HTML từ feed đi qua đây trước khi lưu. Bước 1: DOMPurify với allowlist chặt.
// Bước 2: chỉnh trên cây DOM đã sạch (chỉ xoá node hoặc đặt thuộc tính an toàn):
// URL tương đối → tuyệt đối, link mở tab mới, iframe chỉ YouTube (qua youtube-nocookie).

const ALLOWED_TAGS = [
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
  'em', 'strong', 'b', 'i', 'u', 's', 'sub', 'sup', 'small', 'mark', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'dl', 'dt', 'dd', 'abbr', 'cite', 'q',
  'time', 'span', 'div', 'iframe', 'video', 'audio', 'source', 'details', 'summary'
];
const ALLOWED_ATTR = [
  'href', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan', 'datetime', 'cite',
  'controls', 'poster', 'type', 'allowfullscreen'
];

const YT_ID = /^[\w-]{11}$/;

/** Lấy ID video từ các dạng URL YouTube phổ biến. */
export function youtubeId(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  let u: URL;
  try {
    u = new URL(raw, 'https://www.youtube.com');
  } catch {
    return undefined;
  }
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id: string | undefined;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v') ?? undefined;
    else id = /^\/(?:embed|shorts|v|live)\/([^/?#]+)/.exec(u.pathname)?.[1];
  }
  return id && YT_ID.test(id) ? id : undefined;
}

export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

/** URL tuyệt đối chỉ với các scheme cho phép; http ảnh/media nâng lên https (CSP chỉ cho https). */
export function safeUrl(raw: string | null | undefined, base: string | undefined, schemes: readonly string[]): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw.trim(), base);
    if (!schemes.includes(u.protocol)) return undefined;
    if (u.username || u.password) return undefined;
    return u.href;
  } catch {
    return undefined;
  }
}

const LINK_SCHEMES = ['http:', 'https:', 'mailto:'];
const MEDIA_SCHEMES = ['https:', 'http:'];

function toHttps(url: string): string {
  return url.startsWith('http:') ? 'https:' + url.slice(5) : url;
}

function fixMedia(el: Element, attr: string, base: string | undefined): boolean {
  const value = el.getAttribute(attr);
  if (value === null) return true;
  if (value.startsWith('data:image/') && el.tagName === 'IMG') return true;
  const url = safeUrl(value, base, MEDIA_SCHEMES);
  if (!url) {
    el.removeAttribute(attr);
    return false;
  }
  el.setAttribute(attr, toHttps(url));
  return true;
}

/** Làm sạch HTML từ feed. `base` là URL bài (hoặc feed) để đổi URL tương đối. */
export function sanitizeHtml(html: string, base?: string): string {
  if (!html) return '';
  const frag = DOMPurify.sanitize(html, {
    ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, RETURN_DOM_FRAGMENT: true
  });
  // Kiểu của DOMPurify cho phép null (khi DOM không hỗ trợ); khi đó không trả gì còn hơn trả HTML thô.
  if (!frag) return '';

  for (const a of frag.querySelectorAll('a')) {
    const href = safeUrl(a.getAttribute('href'), base, LINK_SCHEMES);
    if (href) a.setAttribute('href', href);
    else a.removeAttribute('href');
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer nofollow');
  }
  for (const img of frag.querySelectorAll('img')) {
    if (!fixMedia(img, 'src', base)) {
      img.remove();
      continue;
    }
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('referrerpolicy', 'no-referrer');
  }
  for (const el of frag.querySelectorAll('video, audio, source')) {
    fixMedia(el, 'src', base);
    fixMedia(el, 'poster', base);
  }
  for (const iframe of frag.querySelectorAll('iframe')) {
    const id = youtubeId(iframe.getAttribute('src'));
    if (!id) {
      iframe.remove();
      continue;
    }
    for (const attr of [...iframe.attributes]) iframe.removeAttribute(attr.name);
    iframe.setAttribute('src', youtubeEmbedUrl(id));
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('loading', 'lazy');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
  }

  const box = document.createElement('div');
  box.append(frag);
  return box.innerHTML;
}

/** Văn bản thuần từ HTML (cho tiêu đề, tóm tắt, tìm kiếm). DOMParser không chạy script hay tải ảnh. */
export function htmlToText(html: string, max = Infinity): string {
  if (!html) return '';
  const text = html.includes('<') || html.includes('&')
    ? new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
    : html;
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}

/** Ảnh đầu tiên trong HTML đã sanitize, làm ảnh thu nhỏ khi feed không có. */
export function firstImage(cleanHtml: string): string | undefined {
  if (!cleanHtml.includes('<img')) return undefined;
  const img = new DOMParser().parseFromString(cleanHtml, 'text/html').querySelector('img[src^="https:"]');
  return img?.getAttribute('src') ?? undefined;
}
