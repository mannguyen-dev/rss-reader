import type { MessageKey } from '../core/i18n';
import type { IconName } from '../core/ui/Icon';

export interface NavItem {
  id: string;
  href: string;
  icon: IconName;
  label: MessageKey;
  short?: MessageKey;
}

// Mobile: 4 tab, cài đặt luôn ở cuối.
export const MOBILE_NAV: readonly NavItem[] = [
  { id: 'articles', href: '/', icon: 'list', label: 'nav.articles' },
  { id: 'feeds', href: '/feeds', icon: 'feeds', label: 'nav.feeds' },
  { id: 'saved', href: '/saved', icon: 'saved', label: 'nav.saved' },
  { id: 'settings', href: '/settings', icon: 'settings', label: 'nav.settings' }
];

// Dòng tin: dùng cho sidebar (desktop), rail (tablet) và bảng chọn dòng tin (mobile).
export const STREAMS: readonly NavItem[] = [
  { id: 'all', href: '/', icon: 'list', label: 'nav.all', short: 'nav.allShort' },
  { id: 'unread', href: '/s/unread', icon: 'unread', label: 'nav.unread' },
  { id: 'saved', href: '/saved', icon: 'saved', label: 'nav.saved' },
  { id: 'media', href: '/s/media', icon: 'media', label: 'nav.media', short: 'nav.mediaShort' },
  { id: 'social', href: '/s/social', icon: 'social', label: 'nav.social', short: 'nav.socialShort' }
];

/** Mục nào đang được chọn theo đường dẫn hiện tại. */
export function activeMobileTab(path: string): string {
  if (path.startsWith('/feeds')) return 'feeds';
  if (path.startsWith('/saved')) return 'saved';
  if (path.startsWith('/settings') || path.startsWith('/account')) return 'settings';
  return 'articles';
}

export function activeStream(path: string): string | null {
  if (path === '/') return 'all';
  const m = /^\/s\/([\w-]+)/.exec(path);
  if (m) return m[1] ?? null;
  if (path.startsWith('/saved')) return 'saved';
  return null;
}
