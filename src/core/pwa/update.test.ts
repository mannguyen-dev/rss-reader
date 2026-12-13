import { describe, expect, it, vi } from 'vitest';
import { applyUpdate, startUpdates, updateReady } from './update';

describe('startUpdates', () => {
  it('bản mới: hiện nút, chỉ kích hoạt + tải lại khi bấm; hỏi bản mới khi mở lại từ nền, không quá dày', async () => {
    let clock = 0;
    const reg = { installing: null, update: vi.fn(async () => undefined) } as unknown as ServiceWorkerRegistration;
    const activate = vi.fn(async () => undefined);
    let hooks!: Parameters<Parameters<typeof startUpdates>[0]['register']>[0];
    const check = startUpdates({
      now: () => clock,
      register: (opts) => {
        hooks = opts;
        return activate;
      }
    });
    hooks.onRegisteredSW('/sw.js', reg);

    // Vừa mở app: chưa hỏi lại ngay.
    check();
    expect(reg.update).not.toHaveBeenCalled();

    // Quay lại app sau 2 phút → hỏi server.
    clock = 2 * 60 * 1000;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reg.update).toHaveBeenCalledTimes(1);
    clock += 10 * 1000;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reg.update).toHaveBeenCalledTimes(1);

    // Service worker mới cài xong: không tự tải lại, chỉ báo.
    expect(updateReady.value).toBe(false);
    hooks.onNeedRefresh();
    expect(updateReady.value).toBe(true);
    expect(activate).not.toHaveBeenCalled();

    applyUpdate();
    expect(activate).toHaveBeenCalledWith(true);
    expect(updateReady.value).toBe(false);
  });
});
