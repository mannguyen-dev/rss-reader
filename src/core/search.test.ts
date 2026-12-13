import { describe, expect, it } from 'vitest';
import { fold, foldQuery, matchRanges, matchesAll, snippet } from './search';

describe('tìm kiếm không dấu', () => {
  it('gập chữ hoa, dấu và đ', () => {
    expect(fold('Phở Đặng PWA').text).toBe('pho dang pwa');
    expect(foldQuery('  Service   Worker ')).toEqual(['service', 'worker']);
  });

  it('khớp khi mọi từ đều có trong một trong các trường', () => {
    expect(matchesAll(['pho', 'ha', 'noi'], 'Phở Hà Nội ngon')).toBe(true);
    expect(matchesAll(['pwa', 'cache'], 'Hướng dẫn PWA', 'chiến lược cache')).toBe(true);
    expect(matchesAll(['pwa', 'xyz'], 'Hướng dẫn PWA')).toBe(false);
    expect(matchesAll([], 'abc')).toBe(false);
  });

  it('trả vị trí tô sáng trên chuỗi gốc, gộp đoạn chồng lấn', () => {
    const s = 'Xây dựng PWA với Đặng';
    expect(matchRanges(s, ['dung', 'dang']).map(([a, b]) => s.slice(a, b))).toEqual(['dựng', 'Đặng']);
    expect(matchRanges('aaaa', ['aa', 'aaa'])).toEqual([[0, 4]]);
  });

  it('đoạn trích bắt đầu gần chỗ khớp', () => {
    const long = 'mở đầu '.repeat(40) + 'service worker ở đây';
    expect(snippet(long, ['worker'])).toMatch(/^….*worker/);
    expect(snippet('ngắn có worker', ['worker'])).toBe('ngắn có worker');
  });
});
