import { computed, effect, signal } from '@preact/signals';
import { prefs, type ThemeChoice } from '../prefs';
import { THEMES, accentById, onAccent, type ResolvedTheme } from './tokens';
import type { AccentId } from '../prefs';
import { logoDataUrl } from './logo';

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
const systemDark = signal(media?.matches ?? false);
media?.addEventListener('change', (e) => (systemDark.value = e.matches));

export function resolveTheme(choice: ThemeChoice, isSystemDark: boolean): ResolvedTheme {
  if (choice === 'auto') return isSystemDark ? 'dark' : 'light';
  return choice;
}

export const resolvedTheme = computed(() => resolveTheme(prefs.value.theme, systemDark.value));

/** Ghi biến CSS lên <html>; mọi component chỉ dùng var(--…). */
export function applyTheme(root: HTMLElement, theme: ResolvedTheme, accentId: AccentId): void {
  const c = THEMES[theme];
  const a = accentById(accentId);
  const accent = theme === 'dark' ? a.dark : a.light;
  root.dataset.theme = theme;
  const vars: Record<string, string> = {
    '--bg': c.bg,
    '--surface': c.surface,
    '--surface-2': c.surface2,
    '--text': c.text,
    '--muted': c.muted,
    '--line': c.line,
    '--read-bg': c.readBg,
    '--read-text': c.readText,
    '--danger': c.danger,
    '--danger-bg': c.dangerBg,
    '--accent': accent,
    '--on-accent': onAccent(theme),
    '--logo-tile': a.light
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.surface);
  // Favicon trên tab theo màu chủ đạo. Icon trên màn hình chính (manifest) là ảnh cố định, không đổi được lúc chạy.
  document.querySelector('link[rel="icon"]')?.setAttribute('href', logoDataUrl(a.light));
}

export function startTheme(): void {
  effect(() => applyTheme(document.documentElement, resolvedTheme.value, prefs.value.accent));
  effect(() => {
    document.documentElement.lang = prefs.value.lang;
  });
}
