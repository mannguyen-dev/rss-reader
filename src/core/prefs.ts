import { signal, effect } from '@preact/signals';

// Tuỳ chọn giao diện. localStorage là bản đệm để đọc đồng bộ khi khởi động (tránh nháy màu);
// IndexedDB (store settings) là nguồn sự thật để đồng bộ tài khoản — xem prefsSync.ts, ADR-010.
export type Lang = 'vi' | 'en';
export type ThemeChoice = 'light' | 'sepia' | 'dark' | 'auto';
export type AccentId = 'teal' | 'blue' | 'indigo' | 'purple' | 'pink' | 'orange' | 'green' | 'graphite';

export interface Prefs {
  lang: Lang;
  theme: ThemeChoice;
  accent: AccentId;
}

const KEY = 'rivo.prefs';
const LANGS: readonly Lang[] = ['vi', 'en'];
const THEMES: readonly ThemeChoice[] = ['light', 'sepia', 'dark', 'auto'];
const ACCENT_IDS: readonly AccentId[] = ['teal', 'blue', 'indigo', 'purple', 'pink', 'orange', 'green', 'graphite'];

export const DEFAULT_PREFS: Prefs = { lang: 'vi', theme: 'auto', accent: 'teal' };

/** Đọc và kiểm tra dữ liệu đã lưu; giá trị lạ thì dùng mặc định. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Prefs, unknown>>;
    return {
      lang: LANGS.includes(v.lang as Lang) ? (v.lang as Lang) : DEFAULT_PREFS.lang,
      theme: THEMES.includes(v.theme as ThemeChoice) ? (v.theme as ThemeChoice) : DEFAULT_PREFS.theme,
      accent: ACCENT_IDS.includes(v.accent as AccentId) ? (v.accent as AccentId) : DEFAULT_PREFS.accent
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
