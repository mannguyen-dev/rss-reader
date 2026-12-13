import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { startTheme } from './core/ui/theme';
import { boot } from './app/boot';
import { startUpdates } from './core/pwa/update';
import { startInstall } from './features/install/install';
import { startMonitoring } from './core/monitoring';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/source-serif-4/wght.css';
import './core/ui/global.css';

startMonitoring();
startTheme();
startInstall();
render(<App />, document.getElementById('app') as HTMLElement);
// Service worker: cache app shell để mở được khi offline; có bản mới thì hỏi người dùng (core/pwa/update.ts).
startUpdates({ register: registerSW });
void boot();
