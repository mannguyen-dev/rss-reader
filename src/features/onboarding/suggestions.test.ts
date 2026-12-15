import { describe, expect, it } from 'vitest';
import { SUGGESTIONS } from './suggestions';

describe('nguồn gợi ý', () => {
  const all = Object.values(SUGGESTIONS).flat();
  it('feed và icon đều là https (trang chạy https, ảnh http bị chặn)', () => {
    for (const s of all) {
      expect(new URL(s.url).protocol, s.name).toBe('https:');
      if (s.icon) expect(new URL(s.icon).protocol, s.name).toBe('https:');
    }
  });
});
