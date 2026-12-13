import { describe, expect, it } from 'vitest';
import { applyTheme, resolveTheme } from './theme';

describe('theme', () => {
  it('tự động theo hệ thống', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('sepia', true)).toBe('sepia');
  });

  it('ghi biến CSS lên phần tử gốc', () => {
    const root = document.createElement('html');
    applyTheme(root, 'dark', 'pink');
    expect(root.dataset.theme).toBe('dark');
    expect(root.style.getPropertyValue('--accent')).toBe('#f9a8d4');
    expect(root.style.getPropertyValue('--on-accent')).toBe('#15171a');
    applyTheme(root, 'sepia', 'teal');
    expect(root.style.getPropertyValue('--bg')).toBe('#f4ecd8');
    expect(root.style.getPropertyValue('--accent')).toBe('#0f766e');
  });

  it('logo và favicon theo màu chủ đạo (sắc đậm, kể cả chủ đề tối)', () => {
    const link = document.createElement('link');
    link.rel = 'icon';
    document.head.append(link);
    const root = document.createElement('html');
    applyTheme(root, 'dark', 'pink');
    expect(root.style.getPropertyValue('--logo-tile')).toBe('#be185d');
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('fill="#be185d"');
    applyTheme(root, 'light', 'blue');
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('fill="#1d4ed8"');
    link.remove();
  });
});
