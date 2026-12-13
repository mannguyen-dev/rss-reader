import { describe, expect, it } from 'vitest';
import { navTarget } from './shortcuts';

describe('phím tắt điều hướng', () => {
  it('1–5 theo thứ tự dòng tin trên thanh bên, / là tìm kiếm', () => {
    expect(navTarget('1', false)).toBe('/');
    expect(navTarget('2', false)).toBe('/s/unread');
    expect(navTarget('3', false)).toBe('/saved');
    expect(navTarget('5', false)).toBe('/s/social');
    expect(navTarget('6', false)).toBeUndefined();
    expect(navTarget('/', false)).toBe('/search');
  });
  it('g rồi f/a/s; phím khác không làm gì', () => {
    expect(navTarget('f', true)).toBe('/feeds');
    expect(navTarget('a', true)).toBe('/feeds/add');
    expect(navTarget('S', true)).toBe('/settings');
    expect(navTarget('x', true)).toBeUndefined();
    expect(navTarget('s', false)).toBeUndefined();
  });
});
