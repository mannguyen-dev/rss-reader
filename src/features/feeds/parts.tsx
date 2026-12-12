import { t, type MessageKey } from '../../core/i18n';
import type { Feed, FeedErrorCode } from '../../core/db/schema';
import type { AddResult } from '../../core/feed/service';
import { ACCENTS } from '../../core/ui/tokens';
import { resolvedTheme } from '../../core/ui/theme';

/** Chữ cái đầu + màu cố định theo tên nguồn (lấy từ bảng màu chủ đạo để luôn đủ tương phản). */
export function FeedAvatar({ feed, size = 28 }: { feed: Pick<Feed, 'title' | 'url'>; size?: number }) {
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
