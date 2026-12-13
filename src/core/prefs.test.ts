import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, parsePrefs } from './prefs';

describe('parsePrefs', () => {
  it('trả mặc định khi chưa có hoặc JSON hỏng', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{oops')).toEqual(DEFAULT_PREFS);
  });

  it('giữ giá trị hợp lệ, thay giá trị lạ bằng mặc định', () => {
    expect(parsePrefs(JSON.stringify({ lang: 'en', theme: 'sepia', accent: 'pink' }))).toEqual({ ...DEFAULT_PREFS, lang: 'en', theme: 'sepia', accent: 'pink' });
    expect(parsePrefs(JSON.stringify({ readerTheme: 'dark', readerFont: 'sans', fontSize: 20 }))).toEqual({ ...DEFAULT_PREFS, readerTheme: 'dark', readerFont: 'sans', fontSize: 20 });
    expect(parsePrefs(JSON.stringify({ lang: 'fr', theme: 'neon', accent: '<script>' }))).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ readerTheme: 'x', readerFont: 1, fontSize: 99 }))).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ fontSize: 16.5 }))).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ autoRefresh: 'no', keepDays: 45 }))).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ autoRefresh: false, keepDays: 7 }))).toEqual({ ...DEFAULT_PREFS, autoRefresh: false, keepDays: 7 });
    expect(parsePrefs(JSON.stringify({ feedIcons: false })).feedIcons).toBe(false);
    expect(parsePrefs(JSON.stringify({ feedIcons: 'no' })).feedIcons).toBe(true);
  });
});
