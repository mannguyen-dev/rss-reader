import type { ComponentChildren } from 'preact';
import { useLocation } from 'preact-iso';
import { t } from '../core/i18n';
import { Icon, Logo } from '../core/ui/Icon';
import { MOBILE_NAV, STREAMS, activeMobileTab, activeStream } from './nav';
import { Toaster } from './Toaster';

function Sidebar({ path }: { path: string }) {
  const active = activeStream(path);
  return (
    <aside class="sidebar" aria-label={t('nav.main')}>
      <a class="brand" href="/">
        <Logo size={28} />
        <span>Rivo</span>
      </a>
      <nav class="side-list">
        {STREAMS.map((s) => (
          <a key={s.id} href={s.href} class="side-item" aria-current={active === s.id ? 'page' : undefined}>
            <Icon name={s.icon} size={18} />
            <span>{t(s.label)}</span>
          </a>
        ))}
      </nav>
      <div class="side-section">
        <span>{t('nav.feeds')}</span>
        <a href="/feeds">{t('nav.manage')}</a>
      </div>
      <div class="side-foot">
        <span class="sync">{t('sync.local')}</span>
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
      <a class="rail-logo" href="/" aria-label="Rivo">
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
  const { path } = useLocation();
  // Màn chào mừng chiếm toàn màn hình, không có điều hướng.
  if (path === '/welcome') {
    return (
      <div class="shell shell-bare">
        <main class="content">{children}</main>
        <Toaster />
      </div>
    );
  }
  return (
    <div class="shell">
      <Sidebar path={path} />
      <Rail path={path} />
      <main class="content">{children}</main>
      <BottomNav path={path} />
      <Toaster />
    </div>
  );
}
