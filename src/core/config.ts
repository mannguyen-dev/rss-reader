// Cấu hình lúc build (URL công khai, không phải secret). Giá trị sai thì coi như không có.

function httpsUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.hostname === 'localhost' ? u.href.replace(/\/+$/, '') : undefined;
  } catch {
    return undefined;
  }
}

/** CORS proxy (S3). Không đặt thì feed bị chặn CORS sẽ báo lỗi mạng. */
export const PROXY_URL = httpsUrl(import.meta.env.VITE_PROXY_URL);

/** PocketBase (S11). Không đặt thì app chỉ chạy trên máy, ẩn đăng nhập. */
export const PB_URL = httpsUrl(import.meta.env.VITE_PB_URL);
