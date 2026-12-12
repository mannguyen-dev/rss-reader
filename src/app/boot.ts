import { getDb } from '../core/db/db';
import { startPrefsSync } from '../core/prefsSync';
import { feeds, refreshAllFeeds, reloadLibrary } from '../features/feeds/store';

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
  refresh();
  setInterval(refresh, REFRESH_EVERY);
  window.addEventListener('online', refresh);
}
