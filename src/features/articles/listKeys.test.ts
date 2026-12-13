import { describe, expect, it } from 'vitest';
import { stepSelection } from './listKeys';

describe('stepSelection', () => {
  const ids = ['a', 'b', 'c'];
  it('chưa chọn → bài đầu, cả j lẫn k', () => {
    expect(stepSelection(ids, null, 1)).toBe('a');
    expect(stepSelection(ids, null, -1)).toBe('a');
  });
  it('đi xuống / lên, dừng ở hai đầu', () => {
    expect(stepSelection(ids, 'a', 1)).toBe('b');
    expect(stepSelection(ids, 'c', 1)).toBe('c');
    expect(stepSelection(ids, 'b', -1)).toBe('a');
    expect(stepSelection(ids, 'a', -1)).toBe('a');
  });
  it('bài đã chọn không còn → bài đầu; danh sách rỗng → không có', () => {
    expect(stepSelection(ids, 'x', 1)).toBe('a');
    expect(stepSelection([], null, 1)).toBeUndefined();
  });
});
