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

/** Email liên hệ hiện trong trang Quyền riêng tư / Điều khoản. Không đặt thì dẫn tới trang báo lỗi GitHub. */
const rawContact = import.meta.env.VITE_CONTACT_EMAIL?.trim();
export const CONTACT_EMAIL = rawContact && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(rawContact) ? rawContact : undefined;
export const ISSUES_URL = 'https://github.com/mannguyen-dev/rss-reader/issues';
