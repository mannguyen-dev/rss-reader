import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { getDb } from '../../core/db/db';
import * as repo from '../../core/db/repo';
import type { StreamFilter, StreamItem } from '../../core/db/repo';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { foldQuery, matchRanges, matchesAll, snippet } from '../../core/search';
import { Icon } from '../../core/ui/Icon';
import { EmptyState } from '../../core/ui/parts';
import { feedById, feeds, stats } from '../feeds/store';
import { FeedAvatar } from '../feeds/parts';
import { currentStream, adoptList } from '../articles/store';

type SearchFilter = StreamFilter | 'feeds';
const FILTERS: readonly SearchFilter[] = ['all', 'unread', 'saved', 'feeds'];
const LIMIT = 100;

/** Tô sáng chỗ khớp bằng <mark>; văn bản thuần, không dùng HTML. */
function Highlight({ text, words }: { text: string; words: string[] }) {
  const parts: preact.ComponentChildren[] = [];
  let at = 0;
  for (const [a, b] of matchRanges(text, words)) {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(<mark key={a}>{text.slice(a, b)}</mark>);
    at = b;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

function Result({ item, words }: { item: StreamItem; words: string[] }) {
  const a = item.article;
  const feed = feedById.value.get(a.feedId);
  return (
    <a class={`result${item.read ? ' is-read' : ''}`} href={`/a/${a.id}`}>
      <span class="card-meta">
        {feed && <FeedAvatar feed={feed} size={16} />}
        <span class="card-source">{feed?.title}</span>
        <span>· {relativeTime(a.publishedAt)}</span>
        {item.state?.saved && <span class="tag">{t('nav.saved')}</span>}
      </span>
      <span class="result-title">
        <Highlight text={a.title} words={words} />
      </span>
      {a.summary && (
        <span class="result-excerpt">
          <Highlight text={snippet(a.summary, words)} words={words} />
        </span>
      )}
    </a>
  );
}

export function SearchPage() {
  const { query } = useRoute();
  const { route } = useLocation();
  const [text, setText] = useState(query.q ?? '');
  const filter: SearchFilter = FILTERS.includes(query.filter as SearchFilter) ? (query.filter as SearchFilter) : 'all';
  const [result, setResult] = useState<{ items: StreamItem[]; scanned: number } | undefined>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const q = query.q ?? '';
  const words = foldQuery(q);

  const href = (nq: string, f: SearchFilter) => {
    const p = new URLSearchParams();
    if (nq) p.set('q', nq);
    if (f !== 'all') p.set('filter', f);
    const s = p.toString();
    return s ? `/search?${s}` : '/search';
  };

  // Gõ → cập nhật URL sau 200 ms (giữ được khi quay lại từ màn đọc).
  const onInput = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => route(href(v.trim(), filter), true), 200);
  };

  useEffect(() => {
    if (!words.length || filter === 'feeds') {
      setResult(undefined);
      return;
    }
    let live = true;
    void (async () => {
      const r = await repo.searchArticles(await getDb(), {
        filter,
        limit: LIMIT,
        match: (a) => matchesAll(words, a.title, a.summary, a.author ?? '', feedById.value.get(a.feedId)?.title ?? '')
      });
      if (!live) return;
      setResult(r);
      adoptList({ id: 'search', titleKey: 'nav.search', defaultFilter: 'all', href: href(q, filter) }, r.items);
    })();
    return () => {
      live = false;
    };
  }, [q, filter]);

  const matchedFeeds = filter === 'feeds' && words.length ? feeds.value.filter((f) => matchesAll(words, f.title, f.url)) : [];
  const back = currentStream.value && currentStream.value.def.id !== 'search' ? currentStream.value.def.href : '/';
  const total = stats.value.total;

  return (
    <div class="articles">
      <header class="search-bar">
        <a class="btn-icon" href={back} aria-label={t('notFound.back')}>
          <Icon name="back" />
        </a>
        <label class="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label={t('nav.search')}
            placeholder={t('search.placeholder')}
            value={text}
            autoFocus
            enterKeyHint="search"
            onInput={(e) => onInput((e.target as HTMLInputElement).value)}
          />
          {text && (
            <button type="button" class="btn-icon search-clear" aria-label={t('search.clear')} onClick={() => onInput('')}>
              <Icon name="close" size={18} />
            </button>
          )}
        </label>
      </header>
      <div class="list-tools">
        <nav class="chips" aria-label={t('list.filters')}>
          {FILTERS.map((f) => (
            <a key={f} class="chip" href={href(q, f)} aria-current={f === filter ? 'true' : undefined}>
              {f === 'feeds' ? t('search.filter.feeds') : f === 'unread' ? t('nav.unread') : t(`list.filter.${f === 'saved' ? 'saved' : 'all'}`)}
            </a>
          ))}
        </nav>
      </div>

      {!words.length ? (
        <p class="hint">{t('empty.search.text')}</p>
      ) : filter === 'feeds' ? (
        <>
          <p class="list-status">{t('search.feedCount', { n: matchedFeeds.length })}</p>
          <div class="article-list">
            {matchedFeeds.map((f) => (
              <a key={f.id} class="result result-feed" href={`/s/feed/${f.id}`}>
                <FeedAvatar feed={f} size={28} />
                <span class="result-title">
                  <Highlight text={f.title} words={words} />
                </span>
              </a>
            ))}
          </div>
        </>
      ) : !result ? (
        <p class="list-status">{t('common.loading')}</p>
      ) : !result.items.length ? (
        <EmptyState icon="search" title={t('search.noResult', { q })} text={t('search.noResultText', { total })}>
          <a class="btn btn-outline" href="/feeds/add">
            <Icon name="plus" size={18} />
            {t('search.addFeed')}
          </a>
        </EmptyState>
      ) : (
        <>
          <p class="list-status" aria-live="polite">
            {t('search.count', { n: result.items.length, total: result.scanned })}
          </p>
          <div class="article-list">
            {result.items.map((it) => (
              <Result key={it.article.id} item={it} words={words} />
            ))}
            {result.items.length >= LIMIT && <p class="hint">{t('search.limited', { n: LIMIT })}</p>}
          </div>
        </>
      )}
    </div>
  );
}
