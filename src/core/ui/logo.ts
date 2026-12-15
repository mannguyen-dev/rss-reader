// Logo RSS Reader: ô màu cam (màu nhận diện quen thuộc của RSS) + biểu tượng RSS trắng.
// Dùng chung cho <Logo>, favicon trên tab và icon PWA (public/icons, scripts/gen-icons.mjs).
// Màu cố định, không theo màu chủ đạo: logo là nhận diện của app, không phải một phần giao diện.

/** Màu ô logo (cam RSS, đủ tương phản với nét trắng). */
export const LOGO_TILE = '#ea580c';
/** Biểu tượng RSS cổ điển trên lưới 100: chấm + hai cung cùng tâm (30, 70). */
export const LOGO_OUTER = 'M30 26 A44 44 0 0 1 74 70';
export const LOGO_INNER = 'M30 46 A24 24 0 0 1 54 70';
export const LOGO_DOT = { cx: 30, cy: 70, r: 9 } as const;
export const LOGO_STROKE = 11;

export function logoSvg(tile: string = LOGO_TILE): string {
  const arc = (d: string) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${LOGO_STROKE}" stroke-linecap="round"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${tile}"/>` +
    `${arc(LOGO_OUTER)}${arc(LOGO_INNER)}<circle cx="${LOGO_DOT.cx}" cy="${LOGO_DOT.cy}" r="${LOGO_DOT.r}" fill="#fff"/></svg>`
  );
}

export const logoDataUrl = (tile: string = LOGO_TILE): string => `data:image/svg+xml,${encodeURIComponent(logoSvg(tile))}`;
