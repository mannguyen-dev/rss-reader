import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, parsePrefs } from './prefs';

describe('parsePrefs', () => {
  it('trả mặc định khi chưa có hoặc JSON hỏng', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{oops')).toEqual(DEFAULT_PREFS);
  });

  it('giữ giá trị hợp lệ, thay giá trị lạ bằng mặc định', () => {
    expect(parsePrefs(JSON.stringify({ lang: 'en', theme: 'sepia', accent: 'pink' }))).toEqual({ lang: 'en', theme: 'sepia', accent: 'pink' });
    expect(parsePrefs(JSON.stringify({ lang: 'fr', theme: 'neon', accent: '<script>' }))).toEqual(DEFAULT_PREFS);
  });
});
