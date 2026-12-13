import { useEffect } from 'preact/hooks';
import { useRoute } from 'preact-iso';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { Icon } from '../../core/ui/Icon';
import { EmptyState, PageHeader } from '../../core/ui/parts';
import { articlesVersion, feedById, libraryReady } from '../feeds/store';
import { ArticleCard, mediaProgress } from '../articles/ArticleCard';
import { items, loadStream, loading } from '../articles/store';
import { SAVED_STREAM } from '../articles/streams';

type Kind = 'all' | 'text' | 'media';
const KINDS: readonly Kind[] = ['all', 'text', 'media'];

export function SavedPage() {
  const { query } = useRoute();
  const kind: Kind = KINDS.includes(query.kind as Kind) ? (query.kind as Kind) : 'all';
  const version = articlesVersion.value;
  useEffect(() => {
    if (libraryReady.value) void loadStream(SAVED_STREAM, 'saved');
  }, [version, libraryReady.value]);

  // items có thể còn của dòng khác trong lúc nạp: chỉ lấy bài đang lưu.
  const all = items.value.filter((i) => i.state?.saved);
  const shown = all.filter((i) => kind === 'all' || (kind === 'media') === !!i.article.media);

  return (
    <div class="articles">
      <PageHeader
        title={t('nav.saved')}
        sub={t('saved.count', { n: all.length })}
        actions={
          <a class="btn-icon" href="/search?filter=saved" aria-label={t('nav.search')}>
            <Icon name="search" />
          </a>
        }
      />
      {!all.length && !loading.value ? (
        <EmptyState icon="saved" title={t('empty.saved.title')} text={t('empty.saved.text')}>
          <a class="btn btn-primary" href="/">
            {t('nav.all')}
          </a>
        </EmptyState>
      ) : (
        <>
          <div class="list-tools">
            <nav class="chips" aria-label={t('list.filters')}>
              {KINDS.map((k) => (
                <a key={k} class="chip" href={k === 'all' ? '/saved' : `/saved?kind=${k}`} aria-current={k === kind ? 'true' : undefined}>
                  {k === 'all' ? t('saved.filter.all', { n: all.length }) : t(`saved.filter.${k}`)}
                </a>
              ))}
            </nav>
          </div>
          <p class="list-status">{t('saved.hint')}</p>
          {!shown.length ? (
            <p class="list-empty">{t('saved.emptyFilter')}</p>
          ) : (
            <div class="article-list">
              {shown.map((it) => {
                const mp = mediaProgress(it);
                // Bài chữ lưu tỉ lệ đã cuộn (0–1); media lưu giây → tính qua mediaProgress.
                const pos = it.article.media ? (mp?.pct ?? 0) / 100 : (it.state?.position ?? 0);
                return (
                  <ArticleCard
                    key={it.article.id}
                    item={it}
                    feed={feedById.value.get(it.article.feedId)}
                    note={
                      <span class="card-note">
                        <span class="badge-offline">
                          <Icon name="download" size={12} />
                          {t('saved.offline')}
                        </span>
                        {it.state?.savedAt ? `· ${t('saved.savedAt', { time: relativeTime(it.state.savedAt) })}` : ''}
                        {pos > 0.02 && pos < 0.98 && (
                          <span class="card-progress" role="img" aria-label={`${t('reader.progressLabel')} ${Math.round(pos * 100)}%`}>
                            <span style={{ width: `${Math.round(pos * 100)}%` }} />
                          </span>
                        )}
                      </span>
                    }
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
