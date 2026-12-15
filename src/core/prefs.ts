import { signal, effect } from '@preact/signals';

// Tuỳ chọn giao diện. localStorage là bản đệm để đọc đồng bộ khi khởi động (tránh nháy màu);
// IndexedDB (store settings) là nguồn sự thật để đồng bộ tài khoản — xem prefsSync.ts, ADR-010.
export type Lang = 'vi' | 'en';
export type ThemeChoice = 'light' | 'sepia' | 'dark' | 'auto';
export type AccentId = 'orange' | 'teal' | 'blue' | 'indigo' | 'purple' | 'pink' | 'green' | 'graphite';

/** Chủ đề riêng cho màn đọc; 'auto' = theo chủ đề app. */
export type ReaderTheme = 'auto' | 'light' | 'sepia' | 'dark';
export type ReaderFont = 'serif' | 'sans';

export interface Prefs {
  lang: Lang;
  theme: ThemeChoice;
  accent: AccentId;
  readerTheme: ReaderTheme;
  readerFont: ReaderFont;
  /** Cỡ chữ nội dung bài, px. */
  fontSize: number;
  /** Tải bài mới mỗi lần mở app. */
  autoRefresh: boolean;
  /** Số ngày giữ bài đã đọc trên máy. */
  keepDays: KeepDays;
  /** Hiện icon thật của nguồn (favicon, logo kênh); tắt thì dùng chữ cái đầu. */
  feedIcons: boolean;
}

export type KeepDays = 7 | 30 | 90;
export const KEEP_DAYS: readonly KeepDays[] = [7, 30, 90];

export const FONT_SIZE_MIN = 15;
export const FONT_SIZE_MAX = 22;

const KEY = 'rivo.prefs';
const LANGS: readonly Lang[] = ['vi', 'en'];
const THEMES: readonly ThemeChoice[] = ['light', 'sepia', 'dark', 'auto'];
const READER_THEMES: readonly ReaderTheme[] = ['auto', 'light', 'sepia', 'dark'];
const READER_FONTS: readonly ReaderFont[] = ['serif', 'sans'];
const ACCENT_IDS: readonly AccentId[] = ['orange', 'teal', 'blue', 'indigo', 'purple', 'pink', 'green', 'graphite'];

export const DEFAULT_PREFS: Prefs = { lang: 'vi', theme: 'auto', accent: 'orange', readerTheme: 'auto', readerFont: 'serif', fontSize: 17, autoRefresh: true, keepDays: 30, feedIcons: true };

function pick<T>(list: readonly T[], v: unknown, fallback: T): T {
  return list.includes(v as T) ? (v as T) : fallback;
}

/** Đọc và kiểm tra dữ liệu đã lưu; giá trị lạ thì dùng mặc định. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Prefs, unknown>>;
    return {
      lang: pick(LANGS, v.lang, DEFAULT_PREFS.lang),
      theme: pick(THEMES, v.theme, DEFAULT_PREFS.theme),
      accent: pick(ACCENT_IDS, v.accent, DEFAULT_PREFS.accent),
      readerTheme: pick(READER_THEMES, v.readerTheme, DEFAULT_PREFS.readerTheme),
      readerFont: pick(READER_FONTS, v.readerFont, DEFAULT_PREFS.readerFont),
      fontSize:
        typeof v.fontSize === 'number' && Number.isInteger(v.fontSize) && v.fontSize >= FONT_SIZE_MIN && v.fontSize <= FONT_SIZE_MAX
          ? v.fontSize
          : DEFAULT_PREFS.fontSize,
      autoRefresh: typeof v.autoRefresh === 'boolean' ? v.autoRefresh : DEFAULT_PREFS.autoRefresh,
      keepDays: pick(KEEP_DAYS, v.keepDays, DEFAULT_PREFS.keepDays),
      feedIcons: typeof v.feedIcons === 'boolean' ? v.feedIcons : DEFAULT_PREFS.feedIcons
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

/** true nếu khi khởi động đã có tuỳ chọn trong localStorage. */
export let hadLocalPrefs = false;

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    hadLocalPrefs = raw !== null;
    return parsePrefs(raw);
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export const prefs = signal<Prefs>(load());

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  prefs.value = { ...prefs.value, [key]: value };
}

effect(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs.value));
  } catch {
    // Chế độ riêng tư hoặc hết dung lượng: vẫn dùng được trong phiên này.
  }
});
