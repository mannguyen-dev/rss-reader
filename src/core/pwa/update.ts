import { signal } from '@preact/signals';

// Cập nhật PWA: service worker mới cài xong thì chờ (không tự tải lại giữa lúc đang đọc),
// hiện "Đã có bản mới · Cập nhật"; người dùng bấm mới kích hoạt và tải lại.
// Trình duyệt chỉ tự hỏi bản mới khi tải trang, nên app tự hỏi thêm khi mở lại từ nền và định kỳ.

/** Có bản mới đang chờ kích hoạt. */
export const updateReady = signal(false);

export const UPDATE_CHECK_MS = 60 * 60 * 1000;
/** Không hỏi lại quá dày khi người dùng chuyển qua lại giữa các app. */
const MIN_GAP_MS = 60 * 1000;

let apply: (() => Promise<void>) | undefined;

/** Kích hoạt bản mới rồi tải lại trang. */
export function applyUpdate(): void {
  updateReady.value = false;
  void apply?.();
}

export interface UpdateDeps {
  /** registerSW của vite-plugin-pwa (truyền vào để test không cần service worker thật). */
  register: (opts: {
    immediate: boolean;
    onNeedRefresh: () => void;
    onRegisteredSW: (url: string, reg: ServiceWorkerRegistration | undefined) => void;
  }) => (reload?: boolean) => Promise<void>;
  now?: () => number;
}

/** Đăng ký service worker và lịch hỏi bản mới. Trả về hàm hỏi ngay (dùng cho test). */
export function startUpdates({ register, now = Date.now }: UpdateDeps): () => void {
  let reg: ServiceWorkerRegistration | undefined;
  let lastCheck = now();
  const check = () => {
    if (!reg || reg.installing || !navigator.onLine || now() - lastCheck < MIN_GAP_MS) return;
    lastCheck = now();
    // Lỗi mạng khi hỏi: bỏ qua, lần sau hỏi lại.
    reg.update().catch(() => undefined);
  };
  const update = register({
    immediate: true,
    onNeedRefresh: () => {
      updateReady.value = true;
    },
    onRegisteredSW: (_url, r) => {
      reg = r;
    }
  });
  apply = () => update(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, UPDATE_CHECK_MS);
  return check;
}
