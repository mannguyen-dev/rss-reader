import { describe, expect, it } from 'vitest';
import { formatClock, parseChapters, parseTimestamp } from './chapters';

describe('chương', () => {
  it('đọc mốc thời gian', () => {
    expect(parseTimestamp('1:30')).toBe(90);
    expect(parseTimestamp('1:02:05')).toBe(3725);
    expect(parseTimestamp('1:75')).toBeUndefined();
  });

  it('tách chương từ mô tả kiểu YouTube', () => {
    const text = 'Hướng dẫn PWA.\n\n0:00 Giới thiệu\n1:30 - Tạo manifest\n(4:10) Service Worker\n• 1:02:05 Kết\nLink: https://x.dev';
    expect(parseChapters(text)).toEqual([
      { t: 0, label: 'Giới thiệu' }, { t: 90, label: 'Tạo manifest' }, { t: 250, label: 'Service Worker' }, { t: 3725, label: 'Kết' }
    ]);
  });

  it('bỏ qua khi không bắt đầu từ 0:00, chỉ một mốc, hoặc mốc lùi', () => {
    expect(parseChapters('1:00 A\n2:00 B')).toEqual([]);
    expect(parseChapters('0:00 A')).toEqual([]);
    expect(parseChapters('0:00 A\n0:30 B\n0:10 C')).toEqual([{ t: 0, label: 'A' }, { t: 30, label: 'B' }]);
  });

  it('định dạng giờ:phút:giây', () => {
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(-3)).toBe('0:00');
  });
});
