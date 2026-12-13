import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import type { Comment } from '../../core/feed/social';
import { online } from '../../core/net';
import { Icon } from '../../core/ui/Icon';
import { loadComments } from './store';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; comments: Comment[] };

/** Bình luận của bài Reddit, chỉ đọc. Trả lời thì mở Reddit. */
export function RedditComments({ postUrl }: { postUrl: string }) {
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const isOnline = online.value;

  useEffect(() => {
    if (!isOnline) return;
    let alive = true;
    setState({ kind: 'loading' });
    void loadComments(postUrl, sort).then((r) => alive && setState(r.ok ? { kind: 'ok', comments: r.comments } : { kind: 'error' }));
    return () => {
      alive = false;
    };
  }, [postUrl, sort, attempt, isOnline]);

  // Mở từ nút "Xem bình luận" trên thẻ: cuộn tới phần bình luận.
  useEffect(() => {
    if (location.hash === '#comments') ref.current?.scrollIntoView({ block: 'start' });
  }, []);

  const sortLabel = sort === 'top' ? t('social.sortTop') : t('social.sortNew');
  return (
    <section id="comments" class="comments" ref={ref} aria-labelledby="comments-title">
      <div class="comments-head">
        <h2 id="comments-title">{t('social.comments')}</h2>
        <button type="button" class="btn btn-outline btn-s" aria-label={t('social.sortBy', { sort: sortLabel })} onClick={() => setSort(sort === 'top' ? 'new' : 'top')}>
          {sortLabel}
        </button>
      </div>
      <p class="comments-hint">{t('social.commentsHint')}</p>
      {!isOnline ? (
        <p class="notice">{t('social.commentsOffline')}</p>
      ) : state.kind === 'loading' ? (
        <p class="list-status" aria-live="polite">
          {t('common.loading')}
        </p>
      ) : state.kind === 'error' ? (
        <div class="notice" role="alert">
          <p>{t('social.commentsError')}</p>
          <button type="button" class="btn btn-outline btn-s" onClick={() => setAttempt(attempt + 1)}>
            <Icon name="refresh" size={16} />
            {t('common.retry')}
          </button>
        </div>
      ) : !state.comments.length ? (
        <p class="list-empty">{t('social.noComments')}</p>
      ) : (
        <ul class="comment-list">
          {state.comments.map((c) => (
            <li key={c.id} class="comment">
              <span class="comment-avatar" aria-hidden="true">
                {[...c.user.replace(/^u\//, '')][0]?.toUpperCase() ?? '?'}
              </span>
              <div class="comment-body">
                <span class="comment-meta">
                  <strong>{c.user}</strong>
                  {c.publishedAt ? ` · ${relativeTime(c.publishedAt)}` : ''}
                </span>
                <p>{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <a class="btn btn-outline btn-block" href={postUrl} target="_blank" rel="noopener noreferrer">
        {t('social.replyOnReddit')}
        <Icon name="external" size={16} />
      </a>
    </section>
  );
}
