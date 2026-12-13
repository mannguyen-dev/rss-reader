import { useLayoutEffect, useRef } from 'preact/hooks';
import { sanitizeHtml } from '../feed/sanitize';
import { recoverBrokenImage } from './img';

/**
 * Nơi DUY NHẤT đưa HTML từ feed vào DOM. Dù đã sanitize khi lưu, vẫn sanitize lại khi hiển thị
 * (phòng dữ liệu cũ hoặc dữ liệu đồng bộ về từ máy khác).
 */
export function SafeHtml({ html, base, class: cls }: { html: string; base?: string; class?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeHtml(html, base);
  }, [html, base]);
  // Sự kiện error của ảnh không nổi bọt: nghe ở pha capture để thử ảnh gốc hoặc ẩn ảnh hỏng trong bài.
  const onError = (e: Event) => {
    if (e.target instanceof HTMLImageElement) recoverBrokenImage(e.target);
  };
  return <div ref={ref} class={cls} onErrorCapture={onError} />;
}
