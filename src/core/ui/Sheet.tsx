import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../i18n';
import { Icon } from './Icon';

/**
 * Bảng trượt từ dưới lên (mobile) / hộp thoại giữa màn (desktop), dựa trên <dialog> có sẵn:
 * trình duyệt lo bẫy focus, phím Esc và nền mờ.
 */
export function Sheet({ title, onClose, children, label, wide }: { title?: string; label?: string; onClose: () => void; children: ComponentChildren; /** Rộng hơn trên tablet/desktop (bảng nhiều cột). */ wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      class={wide ? 'sheet sheet-wide' : 'sheet'}
      aria-label={label ?? title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Bấm ra nền mờ (chính phần tử dialog) thì đóng.
        if (e.target === ref.current) onClose();
      }}
    >
      <div class="sheet-body">
        <span class="sheet-grip" aria-hidden="true" />
        {title && (
          <div class="sheet-head">
            <h2>{title}</h2>
            <button type="button" class="btn-icon" aria-label={t('common.close')} onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
