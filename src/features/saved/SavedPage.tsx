import { t } from '../../core/i18n';
import { EmptyState, PageHeader } from '../../core/ui/parts';

export function SavedPage() {
  return (
    <>
      <PageHeader title={t('nav.saved')} />
      <EmptyState icon="saved" title={t('empty.saved.title')} text={t('empty.saved.text')}>
        <a class="btn btn-primary" href="/">
          {t('nav.all')}
        </a>
      </EmptyState>
    </>
  );
}
