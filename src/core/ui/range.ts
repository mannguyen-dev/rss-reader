import type { CSSProperties } from 'preact';

// Trình duyệt WebKit không tô phần đã kéo của thanh trượt; CSS đọc biến này để tô màu nhấn tới vị trí núm.
export function rangeFill(value: number, min: number, max: number): CSSProperties {
  const span = max - min;
  const pct = span > 0 ? Math.min(100, Math.max(0, ((value - min) / span) * 100)) : 0;
  return { '--range-fill': `${pct}%` } as CSSProperties;
}
