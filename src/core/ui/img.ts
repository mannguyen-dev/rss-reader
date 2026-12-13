/**
 * URL ảnh không có tham số thu phóng (`?w=300&h=168&mode=crop`…). Một số máy chủ ảnh từ chối kích thước lạ
 * mà chính feed của họ ghi (vd. vneconomy.vn trả 403 "Thumb size is not allow"); ảnh gốc thì vẫn tải được.
 */
export function withoutResize(src: string): string | undefined {
  try {
    const u = new URL(src);
    if (!u.search || (u.protocol !== 'https:' && u.protocol !== 'http:')) return undefined;
    u.search = '';
    return u.href;
  } catch {
    return undefined;
  }
}

/**
 * Ảnh từ feed hỏng (404, chặn hotlink, kích thước bị từ chối): thử lại một lần với ảnh gốc (bỏ tham số thu
 * phóng), vẫn hỏng thì ẩn đi thay vì hiện biểu tượng ảnh lỗi. `wrapper` = ẩn luôn khung chứa.
 */
export function recoverBrokenImage(img: HTMLImageElement, wrapper = false): void {
  const plain = img.dataset.retried ? undefined : withoutResize(img.getAttribute('src') ?? '');
  if (plain) {
    img.dataset.retried = '1';
    img.removeAttribute('srcset');
    img.src = plain;
    return;
  }
  const el = wrapper ? img.parentElement : img;
  if (el) el.hidden = true;
}

export function hideBroken(e: Event, wrapper = false): void {
  recoverBrokenImage(e.currentTarget as HTMLImageElement, wrapper);
}
