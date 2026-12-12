import { effect } from '@preact/signals';
import type { Db } from './db/db';
import { getSetting, saveSetting } from './db/repo';
import { hadLocalPrefs, parsePrefs, prefs } from './prefs';

export const PREFS_SETTING_KEY = 'ui.prefs';

/**
 * Ghi tuỳ chọn giao diện vào IndexedDB (có outbox để đồng bộ).
 * Nếu localStorage bị xoá nhưng IndexedDB còn, khôi phục từ IndexedDB.
 * Trả về hàm dừng theo dõi.
 */
export async function startPrefsSync(db: Db, hadLocal = hadLocalPrefs): Promise<() => void> {
  if (!hadLocal) {
    const stored = await getSetting<unknown>(db, PREFS_SETTING_KEY);
    if (stored !== undefined) prefs.value = parsePrefs(JSON.stringify(stored));
  }
  return effect(() => {
    // Lỗi ghi (hết dung lượng, chế độ riêng tư) không được làm hỏng giao diện.
    saveSetting(db, PREFS_SETTING_KEY, prefs.value).catch(() => undefined);
  });
}
