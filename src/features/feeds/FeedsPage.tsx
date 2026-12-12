import { t } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';
import { EmptyState, PageHeader } from '../../core/ui/parts';

export function FeedsPage() {
  return (
    <>
      <PageHeader title={t('nav.feeds')} />
      <EmptyState icon="feeds" title={t('empty.noFeeds.title')} text={t('empty.noFeeds.text')}>
        <a class="btn btn-primary" href="/feeds/add">
          <Icon name="plus" size={18} />
          {t('nav.addFeed')}
        </a>
      </EmptyState>
    </>
  );
}

export function AddFeedPage() {
  return (
    <>
      <PageHeader title={t('nav.addFeed')} />
      <EmptyState icon="plus" title={t('nav.addFeed')} text={t('empty.comingSoon')} />
    </>
  );
}
