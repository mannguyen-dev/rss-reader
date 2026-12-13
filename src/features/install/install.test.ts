import { describe, expect, it } from 'vitest';
import { shouldOffer } from './install';

describe('mời cài PWA', () => {
  const base = { reads: 3, snoozedUntil: 0, installed: false };
  it('mời sau lần đọc thứ 3 nếu trình duyệt cho cài', () => {
    expect(shouldOffer(base, 1000, true)).toBe(true);
    expect(shouldOffer({ ...base, reads: 2 }, 1000, true)).toBe(false);
    expect(shouldOffer(base, 1000, false)).toBe(false);
  });
  it('không mời khi đang hoãn hoặc đã cài', () => {
    expect(shouldOffer({ ...base, snoozedUntil: 2000 }, 1000, true)).toBe(false);
    expect(shouldOffer({ ...base, snoozedUntil: 2000 }, 3000, true)).toBe(true);
    expect(shouldOffer({ ...base, installed: true }, 1000, true)).toBe(false);
  });
});
