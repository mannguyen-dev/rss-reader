import { signal } from '@preact/signals';

/** Trạng thái mạng theo trình duyệt. navigator.onLine=false là chắc chắn offline; true chỉ là "có thể có mạng". */
export const online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => (online.value = true));
  window.addEventListener('offline', () => (online.value = false));
}
