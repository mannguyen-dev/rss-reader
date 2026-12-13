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
