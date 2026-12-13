import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { lang, t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import type { StreamFilter } from '../../core/db/repo';
import { online } from '../../core/net';
import { maybeOffer } from '../install/install';
import { Icon } from '../../core/ui/Icon';
import { EmptyState } from '../../core/ui/parts';
import { showToast } from '../../core/ui/toast';
import { atTop } from '../../core/ui/scroll';
import {
  articlesVersion, feedById, feeds, folders, isOnboarded, lastRefreshAt, libraryReady, refreshAllFeeds, refreshing, setFeedMuted, stats
} from '../feeds/store';
import { ArticleCard } from './ArticleCard';
import { selectedId, useListShortcuts } from './listKeys';
import { StreamPicker } from './StreamPicker';
import { hasMore, items, loadMore, loadStream, loading, markStreamRead } from './store';
import { narrowPlatform, resolveStream, socialPlatforms, streamUnread, type StreamDef } from './streams';
import { PLATFORM_NAMES } from '../social/parts';
import { syncShort } from '../account/status';

const FILTERS: readonly StreamFilter[] = ['all', 'unread', 'saved'];
const REFRESH_EVERY = 30 * 60_000;
const PULL_AT = 70;

function isFilter(v: string | undefined): v is StreamFilter {
  return !!v && (FILTERS as readonly string[]).includes(v);
}

function title(def: StreamDef): string {
  return def.titleKey ? t(def.titleKey) : (def.title ?? '');
}

function filterHref(def: StreamDef, f: StreamFilter): string {
  return f === def.defaultFilter ? def.href : `${def.href}${def.href.includes('?') ? '&' : '?'}filter=${f}`;
}

/** Kéo xuống ở đầu trang để làm mới (chỉ màn cảm ứng). */
function usePullToRefresh(onRefresh: () => void) {
  const [pull, setPull] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    const down = (e: TouchEvent) => {
      start.current = atTop() && e.touches.length === 1 ? e.touches[0]!.clientY : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const d = e.touches[0]!.clientY - start.current;
      setPull(d > 0 ? Math.min(d * 0.5, PULL_AT + 30) : 0);
    };
    const up = () => {
      setPull((p) => {
        if (p >= PULL_AT) onRefresh();
        return 0;
      });
      start.current = null;
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  }, [onRefresh]);
  return pull;
}

function refreshNow() {
  void refreshAllFeeds(true);
}

function clock(ts: number): string {
  return new Intl.DateTimeFormat(lang.value, { hour: '2-digit', minute: '2-digit' }).format(ts);
}

function CaughtUp({ def }: { def: StreamDef }) {
  const n = def.feedIds?.length ?? feeds.value.length;
  const next = (lastRefreshAt.value ?? Date.now()) + REFRESH_EVERY;
  const time = clock(next);
  return (
    <EmptyState icon="check" title={t('caught.title')} text={t('caught.text', { n, time })}>
      <a class="btn btn-primary" href={filterHref(def, 'all')}>
        {t('caught.all')}
      </a>
      <a class="btn btn-outline" href="/feeds/add">
        <Icon name="plus" size={18} />
        {t('nav.addFeed')}
      </a>
    </EmptyState>
  );
}

export function ArticlesPage() {
  const { params, query } = useRoute();
  const { route } = useLocation();
  const [picker, setPicker] = useState(false);
  const noFeeds = libraryReady.value && !feeds.value.length;

  useEffect(() => {
    // Lần đầu mở app (chưa có nguồn, chưa qua màn chào mừng) → màn chào mừng.
    if (noFeeds) void isOnboarded().then((done) => !done && route('/welcome', true));
  }, [noFeeds]);

  const base = resolveStream(params.stream, params.id, feeds.value, folders.value);
  const def = base && narrowPlatform(base, feeds.value, query.p);
  const platforms = base ? socialPlatforms(base, feeds.value) : [];
  const filter: StreamFilter = isFilter(query.filter) ? query.filter : (def?.defaultFilter ?? 'all');
  const version = articlesVersion.value;
  const defKey = def ? `${def.id}|${def.feedIds?.join(',') ?? ''}` : '';

  useEffect(() => {
    if (def && libraryReady.value) void loadStream(def, filter);
  }, [defKey, filter, version, libraryReady.value]);

  const pull = usePullToRefresh(refreshNow);
  const openArticle = useCallback((id: string) => route(`/a/${id}`), [route]);
  const markAllRef = useRef<() => void>(() => undefined);
  const markAllKey = useCallback(() => markAllRef.current(), []);
  useListShortcuts(openArticle, markAllKey);

  // Quay về danh sách sau vài bài đã đọc: lúc phù hợp để mời cài app.
  useEffect(() => maybeOffer(), []);

  if (!libraryReady.value) return <p class="list-status">{t('common.loading')}</p>;
  if (!def) {
    return <EmptyState icon="alert" title={t('list.notFound')} text="" />;
  }
  const unreadN = streamUnread(def, stats.value);
  const name = title(def);
  // Đang xem một nguồn trong thư mục: hiện tên thư mục phía trước để biết mình đang ở đâu.
  const ownFeed = def.id.startsWith('feed:') ? feeds.value.find((f) => `feed:${f.id}` === def.id) : undefined;
  const parent = def.id.startsWith('feed:') ? folders.value.find((d) => d.id === feeds.value.find((f) => `feed:${f.id}` === def.id)?.folderId)?.name : undefined;

  const markAll = async () => {
    const n = unreadN;
    const undo = await markStreamRead(def);
    showToast(t('list.markedAll', { n }), { label: t('common.undo'), run: () => void undo() });
  };
  markAllRef.current = () => {
    if (unreadN) void markAll();
  };

  return (
    <div class="articles">
      <header class="page-header list-header">
        <div class="page-title">
          <span class="page-sub">
            {online.value ? (
              <>
                {parent && `${parent} › `}
                {t('list.unreadCount', { n: unreadN })} · {syncShort.value}
              </>
            ) : (
              <>
                <span class="offline-dot" aria-hidden="true" />
                {lastRefreshAt.value ? t('offline.sub', { time: clock(lastRefreshAt.value) }) : t('offline.short')}
              </>
            )}
          </span>
          <h1>
            <button type="button" class="stream-title" aria-haspopup="dialog" aria-label={t('list.pickStream', { title: name })} onClick={() => setPicker(true)}>
              <span>{name}</span>
              <Icon name="chevronDown" size={20} />
            </button>
          </h1>
        </div>
        <div class="page-actions">
          {ownFeed && (
            <button
              type="button"
              class="btn-icon"
              aria-label={t(ownFeed.muted ? 'feed.unmute' : 'feed.mute')}
              title={t(ownFeed.muted ? 'feed.unmute' : 'feed.mute')}
              aria-pressed={!!ownFeed.muted}
              onClick={() => void setFeedMuted(ownFeed, !ownFeed.muted)}
            >
              <Icon name={ownFeed.muted ? 'eye' : 'eyeOff'} />
            </button>
          )}
          <a class="btn-icon" href="/search" aria-label={t('nav.search')} title={t('search.shortcut')}>
            <Icon name="search" />
          </a>
          <button type="button" class="btn-icon mark-all-icon" aria-label={t('list.markAll')} title={t('list.markAll')} disabled={!unreadN} onClick={() => void markAll()}>
            <Icon name="check" />
          </button>
        </div>
      </header>

      {noFeeds ? (
        <EmptyState icon="feeds" title={t('empty.noFeeds.title')} text={t('empty.noFeeds.text')}>
          <a class="btn btn-primary" href="/feeds/add">
            <Icon name="plus" size={18} />
            {t('nav.addFeed')}
          </a>
        </EmptyState>
      ) : (
        <>
          {ownFeed?.muted && (
            <div class="notice muted-banner" role="status">
              <Icon name="eyeOff" size={18} />
              <span>{t('feed.mutedBanner')}</span>
              <button type="button" class="btn btn-outline btn-small" onClick={() => void setFeedMuted(ownFeed, false)}>
                {t('feed.unmute')}
              </button>
            </div>
          )}
          {platforms.length > 1 && base && (
            <div class="list-tools platform-row">
              <nav class="chips" aria-label={t('social.byPlatform')}>
                <a class="chip" href={base.href} aria-current={def === base ? 'true' : undefined}>
                  {t('social.allPlatforms')}
                </a>
                {platforms.map((p) => (
                  <a key={p} class="chip" href={`${base.href}?p=${p}`} aria-current={query.p === p ? 'true' : undefined}>
                    {PLATFORM_NAMES[p]}
                  </a>
                ))}
              </nav>
            </div>
          )}
          <div class="list-tools">
            <nav class="chips" aria-label={t('list.filters')}>
              {FILTERS.map((f) => (
                <a key={f} class="chip" href={filterHref(def, f)} aria-current={f === filter ? 'true' : undefined}>
                  {f === 'unread' ? t('list.filter.unread', { n: unreadN }) : t(`list.filter.${f}`)}
                </a>
              ))}
            </nav>
            <button type="button" class="list-mark-all btn btn-outline" disabled={!unreadN} onClick={() => void markAll()}>
              <Icon name="check" size={18} />
              {t('list.markAll')}
            </button>
          </div>
          {!online.value && (
            <div class="offline-banner" role="status">
              <Icon name="alert" size={20} />
              <span>
                <strong>{t('offline.title')}</strong>
                {t('offline.text')}
              </span>
            </div>
          )}
          <div class="pull" style={{ height: `${pull}px` }} aria-hidden="true">
            {pull > 0 && (pull >= PULL_AT ? t('list.release') : t('list.pull'))}
          </div>
          <p class="list-status" aria-live="polite">
            {refreshing.value ? (
              <>
                <Icon name="refresh" size={14} /> {t('common.loading')}
              </>
            ) : (
              <>
                {online.value && <span class="touch-only">{t('list.pull')} · </span>}
                {lastRefreshAt.value ? t('list.updated', { time: relativeTime(lastRefreshAt.value) }) : ''}
              </>
            )}
          </p>
          {!items.value.length && !loading.value ? (
            filter === 'unread' ? (
              <CaughtUp def={def} />
            ) : (
              <p class="list-empty">{filter === 'saved' ? t('list.emptySaved') : t('list.empty')}</p>
            )
          ) : (
            <div class="article-list" aria-busy={loading.value}>
              {items.value.map((it) => (
                <ArticleCard key={it.article.id} item={it} feed={feedById.value.get(it.article.feedId)} selected={it.article.id === selectedId.value} />
              ))}
              {hasMore.value && (
                <button type="button" class="btn btn-outline list-more" disabled={loading.value} onClick={() => void loadMore()}>
                  {t('list.loadMore')}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {picker && <StreamPicker current={def} onClose={() => setPicker(false)} />}
    </div>
  );
}
