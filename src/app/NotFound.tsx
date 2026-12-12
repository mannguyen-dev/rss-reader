import { t } from '../core/i18n';
import { EmptyState } from '../core/ui/parts';

export function NotFound() {
  return (
    <EmptyState icon="search" title={t('notFound.title')} text="">
      <a class="btn btn-primary" href="/">
        {t('notFound.back')}
      </a>
    </EmptyState>
  );
}
