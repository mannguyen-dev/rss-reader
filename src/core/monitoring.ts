// Theo dõi lỗi bằng Sentry (ADR-018). Chỉ bật khi có VITE_SENTRY_DSN lúc build và người dùng không tắt
// trong Cài đặt. SDK được tải lười (chunk riêng) để không làm nặng lần mở đầu và không tải khi tắt.
// Quyền riêng tư: không gửi URL nguồn/bài (chỉ giữ tên miền), không gửi query, không người dùng, không IP,
// không breadcrumb fetch/xhr/console (chứa địa chỉ feed), không replay, không tracing.
import { signal } from '@preact/signals';
import type { BrowserOptions, ErrorEvent } from '@sentry/browser';

const KEY = 'rivo.errorReports';

/** DSN Sentry hợp lệ (https, có khoá công khai và project id) hoặc undefined. */
export function parseDsn(raw: string | undefined): string | undefined {
  const v = raw?.trim();
  if (!v) return undefined;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.username && /^\/\d+$/.test(u.pathname) ? v : undefined;
  } catch {
    return undefined;
  }
}

export const SENTRY_DSN = parseDsn(import.meta.env.VITE_SENTRY_DSN);
export const monitoringAvailable = !!SENTRY_DSN;

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Người dùng cho phép gửi báo cáo lỗi (riêng từng máy, mặc định bật). */
export const errorReportsOn = signal(readEnabled());

/** Thay URL bằng tên miền: lỗi kiểu "Failed to fetch https://site/feed?token=…" không lộ nguồn người dùng đọc. */
export function scrubText(s: string): string {
  return s.replace(/\bhttps?:\/\/[^\s"'<>)]+/gi, (m) => {
    try {
      return new URL(m).origin;
    } catch {
      return '<url>';
    }
  });
}

/** Chỉ giữ đường dẫn của app, bỏ query/hash (vd. từ khoá tìm kiếm). */
function scrubAppUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const u = new URL(raw, location.origin);
    return u.origin === location.origin ? u.origin + u.pathname : u.origin;
  } catch {
    return undefined;
  }
}

/** Lọc sự kiện trước khi gửi. Trả null khi người dùng đã tắt. */
export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (!errorReportsOn.value) return null;
  delete event.user;
  delete event.server_name;
  if (event.request) {
    event.request = { url: scrubAppUrl(event.request.url) };
  }
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  event.breadcrumbs = event.breadcrumbs?.map((b) => ({
    ...b,
    message: b.message ? scrubText(b.message) : b.message,
    data: b.category === 'navigation' ? { from: scrubAppUrl(b.data?.from as string), to: scrubAppUrl(b.data?.to as string) } : undefined
  }));
  return event;
}

// Production chạy trên cả domain mới lẫn domain cũ (giữ để người dùng cũ không mất dữ liệu cục bộ, ADR-019).
const PRODUCTION_HOSTS = new Set(['rss-reader.mndev.io', 'rivo.mndev.io']);

export function environmentFor(hostname: string): string {
  return PRODUCTION_HOSTS.has(hostname) ? 'production' : hostname === 'localhost' ? 'development' : 'preview';
}

function environment(): string {
  return environmentFor(location.hostname);
}

let started = false;

async function start(): Promise<void> {
  if (started || !SENTRY_DSN) return;
  started = true;
  const Sentry = await import('./sentryInit');
  const options: BrowserOptions = {
    dsn: SENTRY_DSN,
    release: `rivo@${__APP_VERSION__}`,
    environment: environment(),
    // Không tự gom người dùng, cookie, header, body, query.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: 0,
    integrations: (defaults) => [
      // Console: breadcrumb từ console.* (có thể chứa địa chỉ feed).
      ...defaults.filter((i) => i.name !== 'Breadcrumbs' && i.name !== 'Console'),
      Sentry.breadcrumbsIntegration({ fetch: false, xhr: false, dom: true, history: true, sentry: true })
    ],
    // Lỗi do tiện ích trình duyệt / trình duyệt cũ, không phải của app.
    ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
    denyUrls: [/^(chrome|moz|safari(-web)?)-extension:\/\//],
    beforeSend: scrubEvent,
    beforeBreadcrumb: (b) => (b.category === 'console' || b.category === 'fetch' || b.category === 'xhr' ? null : b)
  };
  Sentry.init(options);
}

/** Gọi một lần lúc khởi động. */
export function startMonitoring(): void {
  if (errorReportsOn.value) void start().catch(() => undefined);
}

export function setErrorReports(on: boolean): void {
  errorReportsOn.value = on;
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, 'off');
  } catch {
    // localStorage bị chặn: chỉ áp dụng cho phiên này
  }
  if (on) startMonitoring();
}
