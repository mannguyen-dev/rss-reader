// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterFocus, exitFocus, focusMode, onFullscreenChange, toggleFocus } from './focus';

function stubFullscreen(allow: boolean) {
  let el: Element | null = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el });
  document.documentElement.requestFullscreen = vi.fn(() => {
    if (!allow) return Promise.reject(new Error('denied'));
    el = document.documentElement;
    return Promise.resolve();
  });
  const exit = vi.fn(() => {
    el = null;
    return Promise.resolve();
  });
  document.exitFullscreen = exit;
  return { exit, leave: () => (el = null) };
}

afterEach(() => exitFocus());

describe('đọc tập trung', () => {
  it('trình duyệt từ chối toàn màn hình: vẫn bật chế độ tập trung', async () => {
    stubFullscreen(false);
    enterFocus();
    await Promise.resolve();
    expect(focusMode.value).toBe(true);
    toggleFocus();
    expect(focusMode.value).toBe(false);
  });

  it('thoát chế độ thì đóng toàn màn hình do nó mở', async () => {
    const fs = stubFullscreen(true);
    enterFocus();
    await Promise.resolve();
    exitFocus();
    expect(fs.exit).toHaveBeenCalledOnce();
  });

  it('Esc của trình duyệt đóng toàn màn hình thì chế độ tập trung cũng tắt', async () => {
    const fs = stubFullscreen(true);
    enterFocus();
    await Promise.resolve();
    fs.leave();
    onFullscreenChange();
    expect(focusMode.value).toBe(false);
    expect(fs.exit).not.toHaveBeenCalled();
  });
});
