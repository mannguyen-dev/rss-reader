import { describe, expect, it } from 'vitest';
import { MOBILE_NAV, activeMobileTab, activeStream } from './nav';

describe('nav', () => {
  it('cài đặt luôn là mục cuối trên mobile', () => {
    expect(MOBILE_NAV.at(-1)?.id).toBe('settings');
  });

  it('chọn đúng tab theo đường dẫn', () => {
    expect(activeMobileTab('/')).toBe('articles');
    expect(activeMobileTab('/s/unread')).toBe('articles');
    expect(activeMobileTab('/feeds/add')).toBe('feeds');
    expect(activeMobileTab('/saved')).toBe('saved');
    expect(activeMobileTab('/settings')).toBe('settings');
  });

  it('chọn đúng dòng tin', () => {
    expect(activeStream('/')).toBe('all');
    expect(activeStream('/s/media')).toBe('media');
    expect(activeStream('/saved')).toBe('saved');
    expect(activeStream('/settings')).toBeNull();
  });
});
