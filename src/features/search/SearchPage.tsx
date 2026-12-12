import { t } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';

export function SearchPage() {
  return (
    <>
      <header class="search-bar">
        <a class="btn-icon" href="/" aria-label={t('notFound.back')}>
          <Icon name="back" />
        </a>
        <label class="search-field">
          <Icon name="search" size={18} />
          <input type="search" aria-label={t('nav.search')} placeholder={t('nav.search')} autoFocus />
        </label>
      </header>
      <p class="hint">{t('empty.search.text')}</p>
    </>
  );
}
