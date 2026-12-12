import { toast, hideToast } from '../core/ui/toast';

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
    </div>
  );
}
