import { describe, expect, it } from 'vitest';
import { ACCENTS, THEMES, contrast, onAccent, type ResolvedTheme } from './tokens';

const AA = 4.5;
const themes = Object.keys(THEMES) as ResolvedTheme[];

describe('design tokens — tương phản WCAG AA', () => {
  it('tính tương phản đúng với giá trị đã biết', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it.each(themes)('chữ chính và chữ phụ đủ tương phản trên nền %s', (name) => {
    const c = THEMES[name];
    for (const bg of [c.bg, c.surface, c.surface2]) {
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(AA);
      expect(contrast(c.muted, bg)).toBeGreaterThanOrEqual(AA);
    }
    expect(contrast(c.readText, c.readBg)).toBeGreaterThanOrEqual(7);
    for (const bg of [c.surface, c.dangerBg, c.bg]) expect(contrast(c.danger, bg), `lỗi trên ${bg}`).toBeGreaterThanOrEqual(AA);
  });

  it.each(themes)('mọi màu chủ đạo đạt AA trên chủ đề %s, kể cả chữ trên nút', (name) => {
    const c = THEMES[name];
    for (const a of ACCENTS) {
      const color = name === 'dark' ? a.dark : a.light;
      for (const bg of [c.bg, c.surface, c.readBg]) expect(contrast(color, bg), `${a.id} trên ${bg}`).toBeGreaterThanOrEqual(AA);
      expect(contrast(onAccent(name), color), `chữ trên nút ${a.id}`).toBeGreaterThanOrEqual(AA);
    }
  });
});
