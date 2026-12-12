import { describe, expect, it } from 'vitest';
import { relativeTime } from './format';

describe('relativeTime', () => {
  const now = Date.UTC(2026, 11, 12);
  it('vi và en, quá khứ và tương lai', () => {
    expect(relativeTime(now - 3 * 86_400_000, now, 'vi')).toBe('3 ngày trước');
    expect(relativeTime(now + 3_600_000, now, 'en')).toBe('in 1 hour');
    expect(relativeTime(now - 10_000, now, 'en')).toBe('just now');
    expect(relativeTime(now + 3_590_000, now, 'vi')).toBe('sau 1 giờ nữa');
  });
});
