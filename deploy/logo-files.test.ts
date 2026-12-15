import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOGO_SQUIRCLE, logoSvg } from '../src/core/ui/logo';

describe('logo', () => {
  it('file icon trong repo khớp với logo.ts (sinh lại khi đổi logo)', () => {
    expect(readFileSync('public/icons/favicon.svg', 'utf8').trim()).toBe(logoSvg());
    expect(readFileSync('scripts/icon-maskable.svg', 'utf8').trim()).toBe(logoSvg({ maskable: true }));
  });

  it('squircle nằm trọn trong khung 100 và đi qua trung điểm các cạnh', () => {
    const nums = LOGO_SQUIRCLE.match(/[\d.]+/g)!.map(Number);
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...nums)).toBeLessThanOrEqual(100);
    expect(LOGO_SQUIRCLE.startsWith('M100 50')).toBe(true);
  });

  it('id riêng cho mỗi logo để gradient không đụng nhau', () => {
    const svg = logoSvg({ id: 'abc' });
    expect(svg).toContain('id="abc-bg"');
    expect(svg).not.toContain('rr-');
  });
});
