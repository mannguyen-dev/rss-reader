import { signal } from '@preact/signals';

/** Chế độ đọc tập trung (desktop): ẩn khung app, chỉ còn cột bài. Giữ nguyên khi chuyển bài, tắt khi rời màn đọc. */
export const focusMode = signal(false);

// Chỉ thoát toàn màn hình nếu chính chế độ tập trung đã bật nó, để không đóng fullscreen người dùng tự mở.
let ownFullscreen = false;

export function enterFocus(): void {
  if (focusMode.value) return;
  focusMode.value = true;
  const root = document.documentElement;
  if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
    // Trình duyệt có thể từ chối (không có cử chỉ người dùng, iframe...): khung app vẫn ẩn như thường.
    root.requestFullscreen().then(
      () => {
        ownFullscreen = true;
      },
      () => undefined
    );
  }
}

export function exitFocus(): void {
  if (!focusMode.value) return;
  focusMode.value = false;
  if (ownFullscreen && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  ownFullscreen = false;
}

export function toggleFocus(): void {
  if (focusMode.value) exitFocus();
  else enterFocus();
}

/** Esc trong toàn màn hình do trình duyệt xử lý (không tới keydown): bắt qua fullscreenchange để thoát luôn chế độ tập trung. */
export function onFullscreenChange(): void {
  if (!document.fullscreenElement && ownFullscreen) {
    ownFullscreen = false;
    exitFocus();
  }
}
