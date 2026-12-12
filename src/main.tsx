import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { startTheme } from './core/ui/theme';
import { getDb } from './core/db/db';
import { startPrefsSync } from './core/prefsSync';
import './core/ui/global.css';

startTheme();
render(<App />, document.getElementById('app') as HTMLElement);
// Service worker: cache app shell để mở được khi offline; tự cập nhật khi có bản mới.
registerSW({ immediate: true });
// IndexedDB mở sau khi vẽ giao diện; trình duyệt chặn IndexedDB (một số chế độ riêng tư) thì app vẫn chạy với localStorage.
getDb().then(startPrefsSync).catch(() => undefined);
