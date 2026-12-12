import { computed } from '@preact/signals';
import { prefs, type Lang } from '../prefs';
import { vi, type MessageKey, type Messages } from './vi';
import { en } from './en';

export type { MessageKey } from './vi';

const DICTS: Record<Lang, Messages> = { vi, en };

export const lang = computed(() => prefs.value.lang);

export function translate(l: Lang, key: MessageKey, params?: Record<string, string | number>): string {
  const text = DICTS[l][key] ?? vi[key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** Dịch theo ngôn ngữ hiện tại. Gọi trong render để component tự cập nhật khi đổi ngôn ngữ. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return translate(lang.value, key, params);
}

export const dictionaries = DICTS;
