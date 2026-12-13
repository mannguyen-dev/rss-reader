import { useState } from 'preact/hooks';
import { t, type MessageKey } from '../../core/i18n';
import type { Feed, FeedErrorCode } from '../../core/db/schema';
import type { AddResult } from '../../core/feed/service';
import { ACCENTS } from '../../core/ui/tokens';
import { resolvedTheme } from '../../core/ui/theme';
import { prefs } from '../../core/prefs';

/** Ảnh đã thử mà hỏng (404, không phải ảnh, quá dẹt): bỏ qua trong phiên này để khỏi tải lại mãi. */
const badIcons = new Set<string>();

function httpsUrl(raw: string | undefined, base?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw, base);
    return u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Các ảnh có thể làm icon cho nguồn, theo thứ tự thử: ảnh của kênh trong feed (logo, bìa podcast),
 * rồi favicon.ico của trang. Chỉ https (trang chạy https, ảnh http bị chặn).
 */
export function feedIconCandidates(feed: Pick<Feed, 'url'> & Partial<Pick<Feed, 'siteUrl' | 'iconUrl'>>): string[] {
  const out: string[] = [];
  const icon = httpsUrl(feed.iconUrl);
  if (icon) out.push(icon);
  const site = httpsUrl(feed.siteUrl, feed.url) ?? httpsUrl(feed.url);
  if (site) out.push(new URL('/favicon.ico', site).href);
  return [...new Set(out)];
}

/**
 * Icon nguồn: ảnh thật nếu tải được, không thì chữ cái đầu + màu cố định theo tên
 * (lấy từ bảng màu chủ đạo để luôn đủ tương phản).
 */
export function FeedAvatar({ feed, size = 28 }: { feed: Pick<Feed, 'title' | 'url'> & Partial<Pick<Feed, 'siteUrl' | 'iconUrl'>>; size?: number }) {
  const candidates = prefs.value.feedIcons ? feedIconCandidates(feed).filter((u) => !badIcons.has(u)) : [];
  const [failed, setFailed] = useState<string[]>([]);
  const src = candidates.find((u) => !failed.includes(u));
  const drop = (url: string) => {
    // Mất mạng thì chưa kết luận ảnh hỏng: lần sau có mạng thử lại.
    if (navigator.onLine) badIcons.add(url);
    setFailed((f) => [...f, url]);
  };
  if (src) {
    return (
      <img
        key={src}
        class="feed-avatar feed-icon"
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerpolicy="no-referrer"
        style={{ width: `${size}px`, height: `${size}px` }}
        onError={() => drop(src)}
        onLoad={(e) => {
          const img = e.currentTarget;
          // Logo ngang (vd. banner báo) hay ảnh 1 px theo dõi không làm icon được: thử ảnh kế tiếp.
          const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
          if (img.naturalWidth < 8 || ratio < 0.6 || ratio > 1.7) drop(src);
        }}
      />
    );
  }
  return <LetterAvatar feed={feed} size={size} />;
}

function LetterAvatar({ feed, size }: { feed: Pick<Feed, 'title' | 'url'>; size: number }) {
  const name = feed.title || feed.url;
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const accent = ACCENTS[h % ACCENTS.length]!;
  const dark = resolvedTheme.value === 'dark';
  const initial = [...name.replace(/^(https?:\/\/)?(www\.)?/, '')][0]?.toUpperCase() ?? '?';
  return (
    <span
      class="feed-avatar"
      aria-hidden="true"
      style={{ width: `${size}px`, height: `${size}px`, background: dark ? accent.dark : accent.light, color: 'var(--on-accent)', fontSize: `${Math.round(size * 0.46)}px` }}
    >
      {initial}
    </span>
  );
}

const PLATFORM_NAMES = { facebook: 'Facebook', instagram: 'Instagram', x: 'X (Twitter)', threads: 'Threads', telegram: 'Telegram', tiktok: 'TikTok' } as const;

export function errorText(code: FeedErrorCode | 'invalid-url' | 'unsupported', unsupported?: keyof typeof PLATFORM_NAMES): string {
  if (code === 'unsupported') return t('error.unsupported', { platform: unsupported ? PLATFORM_NAMES[unsupported] : '' });
  return t(`error.${code}` as MessageKey);
}

export function addResultError(r: AddResult): string | undefined {
  return r.type === 'error' ? errorText(r.error, r.unsupported) : undefined;
}

/** Hiện URL gọn: bỏ https:// và www. */
export function shortUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}
