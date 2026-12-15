import type { AccentId } from '../prefs';

export type ResolvedTheme = 'light' | 'sepia' | 'dark';

export interface ThemeColors {
  bg: string; // nền app
  surface: string; // thẻ, thanh điều hướng
  surface2: string; // nền phụ (segmented, input)
  text: string;
  muted: string;
  line: string;
  readBg: string; // nền nội dung bài (chủ đề đọc)
  readText: string;
  danger: string; // chữ/viền báo lỗi, xoá
  dangerBg: string; // nền ô báo lỗi
}

export const THEMES: Record<ResolvedTheme, ThemeColors> = {
  light: { bg: '#f5f4f0', surface: '#ffffff', surface2: '#f0f1f3', text: '#111827', muted: '#4b5563', line: '#e5e7eb', readBg: '#fbfaf7', readText: '#1f2328', danger: '#b42318', dangerBg: '#fdecea' },
  sepia: { bg: '#f4ecd8', surface: '#fbf6ea', surface2: '#ece2c8', text: '#2f261c', muted: '#5f4f3b', line: '#e3d6b8', readBg: '#f4ecd8', readText: '#3b3024', danger: '#9f1f14', dangerBg: '#f6dccb' },
  dark: { bg: '#15171a', surface: '#1b1e23', surface2: '#101215', text: '#e6e8eb', muted: '#a3aab4', line: '#2a2e34', readBg: '#15171a', readText: '#d7dade', danger: '#fca5a5', dangerBg: '#3b1d1d' }
};

export interface Accent {
  id: AccentId;
  light: string; // dùng trên nền Sáng và Sepia; chữ trắng trên nền này
  dark: string; // dùng trên nền Tối; chữ tối trên nền này
}

// Mọi màu đạt tương phản ≥ 4.5:1 trên nền của chủ đề tương ứng (xem tokens.test.ts).
export const ACCENTS: readonly Accent[] = [
  // Mặc định: cam gần với màu logo (#ea580c), đậm hơn chút để chữ trắng trên nút vẫn đạt 4.5:1.
  { id: 'orange', light: '#b8460f', dark: '#fdba74' },
  { id: 'teal', light: '#0f766e', dark: '#5eead4' },
  { id: 'blue', light: '#1d4ed8', dark: '#93c5fd' },
  { id: 'indigo', light: '#4338ca', dark: '#a5b4fc' },
  { id: 'purple', light: '#7e22ce', dark: '#d8b4fe' },
  { id: 'pink', light: '#be185d', dark: '#f9a8d4' },
  { id: 'green', light: '#15703a', dark: '#86efac' },
  { id: 'graphite', light: '#374151', dark: '#d1d5db' }
];

export function accentById(id: AccentId): Accent {
  return ACCENTS.find((a) => a.id === id) ?? (ACCENTS[0] as Accent);
}

/** Màu chữ trên nền màu chủ đạo. */
export function onAccent(theme: ResolvedTheme): string {
  return theme === 'dark' ? '#15171a' : '#ffffff';
}

// Tỉ lệ tương phản WCAG 2.x giữa hai màu hex.
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
