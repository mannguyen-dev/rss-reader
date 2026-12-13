import { toast, hideToast } from '../core/ui/toast';
import { applyUpdate, updateReady } from '../core/pwa/update';
import { t } from '../core/i18n';

/** Vùng thông báo ngắn; aria-live để trình đọc màn hình đọc lên. */
export function Toaster() {
  const tt = toast.value;
  return (
    <div class="toaster" aria-live="polite" role="status">
      {tt && (
        <div class="toast" key={tt.id}>
          <span>{tt.text}</span>
          {tt.action && (
            <button
              type="button"
              class="toast-action"
              onClick={() => {
                tt.action?.run();
                hideToast();
              }}
            >
              {tt.action.label}
            </button>
          )}
        </div>
      )}
      {!tt && updateReady.value && (
        <div class="toast" key="update">
          <span>{t('update.ready')}</span>
          <button type="button" class="toast-action" onClick={applyUpdate}>
            {t('update.apply')}
          </button>
        </div>
      )}
    </div>
  );
}
