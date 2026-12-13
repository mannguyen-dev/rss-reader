import { getDb } from '../core/db/db';
import { startPrefsSync } from '../core/prefsSync';
import { prefs } from '../core/prefs';
import { feeds, pruneOld, refreshAllFeeds, reloadLibrary } from '../features/feeds/store';
import { initAccount } from '../features/account/store';

const REFRESH_EVERY = 30 * 60_000;

/**
 * Khởi động dữ liệu sau khi vẽ giao diện: mở IndexedDB, đồng bộ tuỳ chọn, nạp nguồn,
 * làm mới khi mở app, mỗi 30 phút và khi có mạng trở lại.
 * IndexedDB bị chặn (một số chế độ riêng tư) thì app vẫn chạy, chỉ không lưu được.
 */
export async function boot(): Promise<void> {
  try {
    await startPrefsSync(await getDb());
    await reloadLibrary();
  } catch {
    return;
  }
  const refresh = () => {
    if (navigator.onLine && feeds.value.length) void refreshAllFeeds();
  };
  // Đồng bộ (nếu đã đăng nhập) chạy nền, không chặn việc đọc.
  void initAccount();
  // Dọn bài cũ khi khởi động; lỗi dọn không được chặn việc đọc.
  void pruneOld(prefs.value.keepDays).catch(() => undefined);
  if (prefs.value.autoRefresh) refresh();
  setInterval(refresh, REFRESH_EVERY);
  window.addEventListener('online', refresh);
}
