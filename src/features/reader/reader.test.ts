import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { readMinutes } from './store';
import { readerVars } from './DisplaySheet';
import { THEMES } from '../../core/ui/tokens';

describe('màn đọc', () => {
  it('ước tính phút đọc ~220 từ/phút, tối thiểu 1', () => {
    expect(readMinutes('')).toBe(1);
    expect(readMinutes('một hai ba')).toBe(1);
    expect(readMinutes(Array(1100).fill('chữ').join(' '))).toBe(5);
  });

  it('chủ đề đọc riêng ghi đè biến màu; "Theo app" không ghi đè', () => {
    expect(readerVars('auto', 'teal')).toBeUndefined();
    const v = readerVars('sepia', 'teal')!;
    expect(v['--read-bg']).toBe(THEMES.sepia.readBg);
    expect(v['--accent']).toBe('#0f766e');
    expect(readerVars('dark', 'teal')!['--accent']).toBe('#5eead4');
  });
});
