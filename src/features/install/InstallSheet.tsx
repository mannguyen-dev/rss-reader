import { t } from '../../core/i18n';
import { Icon, Logo } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { install, isIos, offerOpen, snooze } from './install';

export function InstallSheet() {
  if (!offerOpen.value) return null;
  const go = async () => {
    if (await install()) showToast(t('install.done'));
  };
  return (
    <Sheet label={t('install.title')} onClose={() => snooze()}>
      <div class="install-head">
        <Logo size={48} />
        <span>
          <strong>{t('install.title')}</strong>
          <span>{t('install.sub')}</span>
        </span>
      </div>
      <ul class="install-list">
        {(['install.f1', 'install.f2', 'install.f3'] as const).map((k) => (
          <li key={k}>
            <Icon name="check" size={18} />
            {t(k)}
          </li>
        ))}
      </ul>
      {isIos.value && (
        <p class="notice">
          <Icon name="share" size={18} />
          <span>
            <b>{t('install.iosLabel')}</b> {t('install.ios')}
          </span>
        </p>
      )}
      <div class="sheet-actions">
        <button type="button" class="btn btn-outline" onClick={() => snooze()}>
          {t('install.later')}
        </button>
        {!isIos.value && (
          <button type="button" class="btn btn-primary" onClick={() => void go()}>
            <Icon name="download" size={18} />
            {t('install.go')}
          </button>
        )}
      </div>
      <p class="install-note">{t('install.note')}</p>
    </Sheet>
  );
}
