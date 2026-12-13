import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from './index';

describe('i18n', () => {
  it('en có đủ khoá như vi và không có chuỗi rỗng', () => {
    const viKeys = Object.keys(dictionaries.vi).sort();
    expect(Object.keys(dictionaries.en).sort()).toEqual(viKeys);
    for (const l of ['vi', 'en'] as const) {
      for (const [k, v] of Object.entries(dictionaries[l])) expect(v.trim(), `${l}:${k}`).not.toBe('');
    }
  });

  it('dịch theo ngôn ngữ và điền tham số', () => {
    expect(translate('vi', 'nav.saved')).toBe('Đã lưu');
    expect(translate('en', 'nav.saved')).toBe('Saved');
    expect(translate('en', 'settings.version', { version: '1.2.3' })).toBe('Version 1.2.3');
  });

  it('giữ nguyên chỗ giữ tham số khi thiếu giá trị', () => {
    expect(translate('vi', 'settings.version', {})).toBe('Phiên bản {version}');
  });
});
