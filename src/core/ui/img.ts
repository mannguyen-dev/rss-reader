/** Ảnh từ feed hỏng (404, chặn hotlink): ẩn đi thay vì hiện biểu tượng ảnh lỗi. `wrapper` = ẩn luôn khung chứa. */
export function hideBroken(e: Event, wrapper = false): void {
  const img = e.currentTarget as HTMLImageElement;
  const el = wrapper ? img.parentElement : img;
  if (el) el.hidden = true;
}
