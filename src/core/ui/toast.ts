import { signal } from '@preact/signals';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

export const toast = signal<Toast | null>(null);
let seq = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Hiện thông báo ngắn ở cuối màn hình; có thể kèm nút (vd Hoàn tác). */
export function showToast(text: string, action?: Toast['action'], ms = 4000): void {
  clearTimeout(timer);
  const id = ++seq;
  toast.value = { id, text, ...(action ? { action } : {}) };
  timer = setTimeout(() => {
    if (toast.value?.id === id) toast.value = null;
  }, ms);
}

export function hideToast(): void {
  clearTimeout(timer);
  toast.value = null;
}
