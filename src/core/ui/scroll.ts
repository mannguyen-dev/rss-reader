import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

// Vùng cuộn của app: khung `.content` (overflow: auto trong .shell), không phải cả trang.
// window.scrollY luôn bằng 0 nên mọi chỗ cần vị trí cuộn đều đi qua đây.

/** Phần tử đang cuộn: `.content` nếu nó cuộn được, không thì cả trang. */
export function scroller(): Element {
  const content = document.querySelector('.content');
  return content && content.scrollHeight > content.clientHeight ? content : (document.scrollingElement ?? document.documentElement);
}

/** Tỉ lệ đã cuộn 0–1 (nội dung ngắn hơn màn hình = 1). */
export function scrollRatio(): number {
  const el = scroller();
  const max = el.scrollHeight - el.clientHeight;
  return max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 1;
}

export function scrollToRatio(ratio: number): void {
  const el = scroller();
  el.scrollTop = ratio * (el.scrollHeight - el.clientHeight);
}

export const atTop = (): boolean => scroller().scrollTop <= 0;

// Mọi màn dùng chung một khung cuộn, nên khi đổi màn phải tự đặt lại vị trí:
// quay lại màn cũ (vd. từ bài về danh sách) thì về đúng chỗ đã cuộn, màn mới thì lên đầu.
const memory = new Map<string, number>();

export function useScrollMemory(path: string): void {
  const current = useRef(path);
  useEffect(() => {
    const onScroll = (e: Event) => {
      const el = scroller();
      // Bỏ qua cuộn của phần tử con (hàng chip cuộn ngang, bảng trượt…).
      if (e.target !== el && !(e.target === document && el === document.scrollingElement)) return;
      memory.set(current.current, el.scrollTop);
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
  useLayoutEffect(() => {
    current.current = path;
    // Màn đọc tự khôi phục vị trí đọc của bài.
    if (path.startsWith('/a/')) return;
    const target = memory.get(path) ?? 0;
    let tries = 0;
    let frame = 0;
    // Danh sách có thể vẽ xong sau vài khung hình: thử lại tới khi cuộn được tới đích.
    const apply = () => {
      const el = scroller();
      el.scrollTop = target;
      if (Math.abs(el.scrollTop - target) > 1 && ++tries < 30) frame = requestAnimationFrame(apply);
    };
    apply();
    return () => cancelAnimationFrame(frame);
  }, [path]);
}

// Đích của lần cuộn mượt gần nhất: bấm liên tiếp khi đang cuộn thì cộng dồn từ đích, không từ vị trí đang chạy dở.
let pending: { el: Element; top: number; at: number } | undefined;

/** Bước cuộn của phím mũi tên trong trình duyệt (Chrome, Safari: 40 px). */
export const ARROW_STEP = 40;

/** Cuộn mượt khung đọc thêm `delta` px; bấm (hoặc giữ) liên tiếp thì cộng dồn từ đích của lần trước. */
function scrollByAmount(delta: number): void {
  const el = scroller();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const from = pending && pending.el === el && performance.now() - pending.at < 500 ? pending.top : el.scrollTop;
  const top = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, from + delta));
  pending = { el, top, at: performance.now() };
  el.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}

/** Cuộn khung đọc một trang (85% chiều cao, chừa vài dòng để không mất mạch). dir: 1 xuống, -1 lên. */
export function scrollPage(dir: 1 | -1): void {
  scrollByAmount(dir * Math.round(scroller().clientHeight * 0.85));
}

/** Cuộn khung đọc một bước như phím mũi tên lên/xuống. dir: 1 xuống, -1 lên. */
export function scrollStep(dir: 1 | -1): void {
  scrollByAmount(dir * ARROW_STEP);
}
