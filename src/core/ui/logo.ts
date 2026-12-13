// Logo Rivo: ô vuông màu chủ đạo + biểu tượng nguồn tin trắng. Dùng chung cho <Logo> và favicon trên tab.
// Ô luôn lấy sắc đậm (bản sáng) của màu chủ đạo để nét trắng đủ tương phản ở cả chủ đề tối.

export const LOGO_OUTER = 'M18 26 L34 26 A44 44 0 0 1 78 70';
export const LOGO_INNER = 'M34 48 A22 22 0 0 1 56 70';
/** Vòng ngoài trắng mờ thay cho màu teal cố định, hợp với mọi màu chủ đạo. */
export const LOGO_OUTER_OPACITY = 0.6;

export function logoSvg(tile: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${tile}"/>` +
    `<path d="${LOGO_OUTER}" fill="none" stroke="#fff" stroke-opacity="${LOGO_OUTER_OPACITY}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="${LOGO_INNER}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle cx="34" cy="70" r="8" fill="#fff"/></svg>`
  );
}

export const logoDataUrl = (tile: string): string => `data:image/svg+xml,${encodeURIComponent(logoSvg(tile))}`;
