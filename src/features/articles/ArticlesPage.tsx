import { useEffect } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { feeds, isOnboarded, libraryReady } from '../feeds/store';
import { t, type MessageKey } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';
import { EmptyState, PageHeader } from '../../core/ui/parts';

const STREAM_TITLES: Record<string, MessageKey> = { unread: 'nav.unread', media: 'nav.media', social: 'nav.social' };

// S0: chưa có dữ liệu, chỉ hiện trạng thái trống. Danh sách thật ở S5.
export function ArticlesPage() {
  const { params } = useRoute();
  const { route } = useLocation();
  const empty = libraryReady.value && !feeds.value.length;
  useEffect(() => {
    // Lần đầu mở app (chưa có nguồn, chưa qua màn chào mừng) → màn chào mừng.
    if (empty) void isOnboarded().then((done) => !done && route('/welcome', true));
  }, [empty]);
  const key = (params.stream && STREAM_TITLES[params.stream]) || 'nav.all';
  return (
    <>
      <PageHeader
        title={t(key)}
        sub={t('sync.local')}
        actions={
          <a class="btn-icon" href="/search" aria-label={t('nav.search')}>
            <Icon name="search" />
          </a>
        }
      />
      <EmptyState icon="feeds" title={t('empty.noFeeds.title')} text={t('empty.noFeeds.text')}>
        <a class="btn btn-primary" href="/feeds/add">
          <Icon name="plus" size={18} />
          {t('nav.addFeed')}
        </a>
      </EmptyState>
    </>
  );
}
