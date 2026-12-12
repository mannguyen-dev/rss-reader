import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { startTheme } from './core/ui/theme';
import { boot } from './app/boot';
import { startInstall } from './features/install/install';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/source-serif-4/wght.css';
import './core/ui/global.css';

startTheme();
startInstall();
render(<App />, document.getElementById('app') as HTMLElement);
// Service worker: cache app shell để mở được khi offline; tự cập nhật khi có bản mới.
registerSW({ immediate: true });
void boot();
