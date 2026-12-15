import { t } from '../../core/i18n';
import { Icon, type IconName } from '../../core/ui/Icon';

const BENEFITS: [IconName, 'welcome.sync.b1' | 'welcome.sync.b2' | 'welcome.sync.b3'][] = [
  ['laptop', 'welcome.sync.b1'],
  ['saved', 'welcome.sync.b2'],
  ['cloud', 'welcome.sync.b3']
];

/** Bước 2 của màn bắt đầu: mời tạo tài khoản để đồng bộ. Không bắt buộc, "Để sau" vào thẳng app. */
export function SyncInvite({ onCreate, onLogin, onLater }: { onCreate: () => void; onLogin: () => void; onLater: () => void }) {
  return (
    <div class="welcome sync-invite">
      <div class="welcome-main">
        <div class="sync-hero" aria-hidden="true">
          <Icon name="phone" size={30} />
          <Icon name="refresh" size={22} />
          <Icon name="laptop" size={34} />
        </div>
        <div>
          <h1 class="welcome-title">{t('welcome.sync.title')}</h1>
          <p class="welcome-lead">{t('welcome.sync.text')}</p>
        </div>
        <ul class="sync-benefits">
          {BENEFITS.map(([icon, key]) => (
            <li key={key}>
              <span class="sync-benefit-icon" aria-hidden="true">
                <Icon name={icon} size={20} />
              </span>
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <footer class="welcome-foot">
        <button type="button" class="btn btn-primary btn-block" onClick={onCreate}>
          {t('welcome.sync.create')}
        </button>
        <button type="button" class="btn btn-outline btn-block" onClick={onLogin}>
          {t('welcome.sync.login')}
        </button>
        <button type="button" class="btn btn-link" onClick={onLater}>
          {t('welcome.sync.later')}
        </button>
        <span class="choice-meta">{t('auth.skipHint')}</span>
      </footer>
    </div>
  );
}
