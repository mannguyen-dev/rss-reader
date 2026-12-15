import type { ComponentChildren } from 'preact';
import { useLocation } from 'preact-iso';
import { ShortcutsSheet, shortcutsOpen, useNavShortcuts } from './shortcuts';
import { t } from '../core/i18n';
import { Icon, Logo } from '../core/ui/Icon';
import { MOBILE_NAV, STREAMS, activeMobileTab, activeStream } from './nav';
import { Toaster } from './Toaster';
import { InstallSheet } from '../features/install/InstallSheet';
import { MiniPlayer } from '../features/player/MiniPlayer';
import { VideoHost } from '../features/player/VideoHost';
import { feeds, folders, stats } from '../features/feeds/store';
import { resolveStream, streamUnread } from '../features/articles/streams';
import { syncShort } from '../features/account/status';
import { useScrollMemory } from '../core/ui/scroll';
import { SideFeeds } from './SideFeeds';
import { useEffect } from 'preact/hooks';
import { exitFocus, focusMode, onFullscreenChange } from '../features/reader/focus';

/** Số chưa đọc của mục điều hướng (Đã lưu: số bài đã lưu). */
function navCount(id: string): number {
  if (id === 'saved') return stats.value.saved;
  const def = resolveStream(id === 'all' ? '' : id, undefined, feeds.value, folders.value);
  return def ? streamUnread(def, stats.value) : 0;
}

function Count({ n }: { n: number }) {
  return n > 0 ? <span class="count">{n > 999 ? '999+' : n}</span> : null;
}

function Sidebar({ path }: { path: string }) {
  const active = activeStream(path);
  return (
    <aside class="sidebar" aria-label={t('nav.main')}>
      <a class="brand" href="/">
        <Logo size={28} />
        <span>RSS Reader</span>
      </a>
      <nav class="side-list">
        {STREAMS.map((s, i) => (
          <a key={s.id} href={s.href} class="side-item" aria-current={active === s.id ? 'page' : undefined} aria-keyshortcuts={String(i + 1)}>
            <Icon name={s.icon} size={18} />
            <span>{t(s.label)}</span>
            <Count n={navCount(s.id)} />
            <kbd class="side-key" aria-hidden="true">
              {i + 1}
            </kbd>
          </a>
        ))}
      </nav>
      <div class="side-section">
        <span>{t('nav.feeds')}</span>
        <a href="/feeds">{t('nav.manage')}</a>
      </div>
      <SideFeeds path={path} />
      {/* Desktop: thẻ "Đang phát" ở mọi màn, kể cả màn đọc (thanh chân màn đọc khi đó ẩn trình phát của nó). */}
      <MiniPlayer path={path} variant="side" />
      <div class="side-foot">
        <div class="side-foot-top">
          <span class="sync">{syncShort.value}</span>
          <button type="button" class="side-keys" aria-label={t('keys.title')} title={`${t('keys.title')} (?)`} aria-keyshortcuts="?" onClick={() => (shortcutsOpen.value = true)}>
            <Icon name="keyboard" size={18} />
          </button>
        </div>
        <div class="side-actions">
          <a class="btn btn-outline" href="/feeds/add">
            <Icon name="plus" size={18} />
            {t('nav.addFeed')}
          </a>
          <a class="btn-icon" href="/settings" aria-label={t('nav.settings')} aria-current={path.startsWith('/settings') ? 'page' : undefined}>
            <Icon name="settings" size={20} />
          </a>
        </div>
      </div>
    </aside>
  );
}

function Rail({ path }: { path: string }) {
  const active = activeStream(path);
  return (
    <nav class="rail" aria-label={t('nav.main')}>
      <a class="rail-logo" href="/" aria-label="RSS Reader">
        <Logo size={34} />
      </a>
      {STREAMS.map((s) => (
        <a key={s.id} href={s.href} class="rail-item" aria-current={active === s.id ? 'page' : undefined}>
          <span class="rail-icon">
            <Icon name={s.icon} size={20} />
          </span>
          <span>{t(s.short ?? s.label)}</span>
        </a>
      ))}
      <a href="/feeds" class="rail-item" aria-current={path.startsWith('/feeds') ? 'page' : undefined}>
        <span class="rail-icon">
          <Icon name="folder" size={20} />
        </span>
        <span>{t('nav.feeds')}</span>
      </a>
      <span class="rail-spacer" />
      <a href="/feeds/add" class="rail-add" aria-label={t('nav.addFeed')}>
        <Icon name="plus" size={20} />
      </a>
      <a href="/settings" class="rail-item" aria-current={path.startsWith('/settings') ? 'page' : undefined}>
        <span class="rail-icon">
          <Icon name="settings" size={20} />
        </span>
        <span>{t('nav.settings')}</span>
      </a>
    </nav>
  );
}

function BottomNav({ path }: { path: string }) {
  const active = activeMobileTab(path);
  return (
    <nav class="bottom-nav" aria-label={t('nav.main')}>
      {MOBILE_NAV.map((n) => (
        <a key={n.id} href={n.href} aria-current={active === n.id ? 'page' : undefined}>
          <Icon name={n.icon} />
          <span>{t(n.label)}</span>
        </a>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ComponentChildren }) {
  const { path, route } = useLocation();
  useScrollMemory(path);
  useNavShortcuts(route);
  const reading = path.startsWith('/a/');
  // Rời màn đọc (quay lại danh sách, mở cài đặt...) thì tắt chế độ tập trung.
  useEffect(() => {
    if (!reading) exitFocus();
  }, [reading]);
  useEffect(() => {
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);
  // Màn chào mừng chiếm toàn màn hình, không có điều hướng.
  if (path === '/welcome' || path === '/login') {
    return (
      <div class="shell shell-bare">
        <main class="content">{children}</main>
        <Toaster />
      </div>
    );
  }
  return (
    <div class={`shell${reading && focusMode.value ? ' focus-mode' : ''}`}>
      <Sidebar path={path} />
      <Rail path={path} />
      <main class="content">{children}</main>
      {/* Màn đọc tự đặt trình phát trong thanh chân của nó. */}
      {!path.startsWith('/a/') && <MiniPlayer path={path} />}
      {/* Video đang phát: phủ lên ô video của màn bài, hoặc thành thẻ nổi khi rời màn đó. */}
      <VideoHost />
      <BottomNav path={path} />
      <Toaster />
      <InstallSheet />
      <ShortcutsSheet />
    </div>
  );
}
