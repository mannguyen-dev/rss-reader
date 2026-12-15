// Logo RSS Reader theo phong cách icon macOS mới (Liquid Glass): khối squircle cam chuyển sắc,
// viền sáng như kính, glyph RSS trắng nổi lên trên nền với bóng đổ nhẹ.
// Dùng chung cho <Logo>, favicon trên tab và icon PWA (public/icons, scripts/icon-maskable.svg, scripts/gen-icons.mjs).
// Màu cố định, không theo màu chủ đạo: logo là nhận diện của app, không phải một phần giao diện.

/** Màu chính của logo (cam RSS); dùng làm màu đại diện khi cần một màu duy nhất. */
export const LOGO_TILE = '#ea580c';
/** Nền chuyển sắc từ trên xuống: sáng ở trên như có đèn chiếu, đậm dần ở dưới. */
export const LOGO_GRADIENT = [
  [0, '#fb923c'],
  [0.5, '#f26a1b'],
  [1, '#c2410c']
] as const;
/** Bóng đổ dưới glyph: màu cam rất đậm để glyph trông như một lớp kính nổi. */
export const LOGO_SHADOW = '#7c2d12';
/** Biểu tượng RSS cổ điển trên lưới 100: chấm + hai cung cùng tâm (30, 70). */
export const LOGO_OUTER = 'M30 26 A44 44 0 0 1 74 70';
export const LOGO_INNER = 'M30 46 A24 24 0 0 1 54 70';
export const LOGO_DOT = { cx: 30, cy: 70, r: 9 } as const;
export const LOGO_STROKE = 11;

// Làm tròn 2 chữ số và giữ trong khung để chuỗi SVG gọn, ổn định giữa các lần sinh.
const round = (v: number, size: number) => String(Math.round(Math.min(size * 2, Math.max(0, v)) * 100) / 100);

/**
 * Squircle (siêu elip |x|^n + |y|^n = 1, n = 5) trên lưới 100: góc cong liên tục như icon của Apple,
 * khác hình chữ nhật bo góc thường ở chỗ đường cong bắt đầu từ xa và không có điểm gãy.
 */
export const LOGO_SQUIRCLE = squirclePath(50, 50, 50, 5, 72);

function squirclePath(c: number, r: number, size: number, n: number, steps: number): string {
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const x = c + r * Math.sign(cos) * Math.abs(cos) ** (2 / n);
    const y = c + r * Math.sign(sin) * Math.abs(sin) ** (2 / n);
    pts.push(`${round(x, size)} ${round(y, size)}`);
  }
  return `M${pts.join(' L')} Z`;
}

const GLYPH = (fill: string) =>
  `<path d="${LOGO_OUTER}" fill="none" stroke="${fill}" stroke-width="${LOGO_STROKE}" stroke-linecap="round"/>` +
  `<path d="${LOGO_INNER}" fill="none" stroke="${fill}" stroke-width="${LOGO_STROKE}" stroke-linecap="round"/>` +
  `<circle cx="${LOGO_DOT.cx}" cy="${LOGO_DOT.cy}" r="${LOGO_DOT.r}" fill="${fill}"/>`;

/** Các dải màu của logo: [vị trí, màu, độ đục]. Dùng chung cho chuỗi SVG (file icon) và component <Logo>. */
export type Stop = readonly [offset: number, color: string, opacity?: number];
export const LOGO_STOPS = {
  bg: LOGO_GRADIENT.map(([o, c]) => [o, c] as Stop),
  // Vệt sáng mềm ở góc trên trái, như ánh đèn trên mặt kính.
  sheen: [[0, '#fff', 0.38], [1, '#fff', 0]] as Stop[],
  // Viền sáng: rõ ở mép trên, mờ ở giữa, sáng nhẹ lại ở mép dưới.
  rim: [[0, '#fff', 0.75], [0.45, '#fff', 0.05], [1, '#fff', 0.25]] as Stop[],
  glyph: [[0, '#fff'], [1, '#ffeedd']] as Stop[]
};

const stopTags = (stops: readonly Stop[]) =>
  stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');

function defs(): string {
  return (
    '<defs>' +
    `<linearGradient id="rr-bg" x1="0" y1="0" x2="0" y2="1">${stopTags(LOGO_STOPS.bg)}</linearGradient>` +
    `<radialGradient id="rr-sheen" cx="0.3" cy="0.08" r="0.75">${stopTags(LOGO_STOPS.sheen)}</radialGradient>` +
    `<linearGradient id="rr-rim" x1="0" y1="0" x2="0" y2="1">${stopTags(LOGO_STOPS.rim)}</linearGradient>` +
    `<linearGradient id="rr-glyph" x1="0" y1="0" x2="0" y2="1">${stopTags(LOGO_STOPS.glyph)}</linearGradient>` +
    `<filter id="rr-shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.4" flood-color="${LOGO_SHADOW}" flood-opacity="0.5"/></filter>` +
    '</defs>'
  );
}

/**
 * SVG của logo.
 * - mặc định: khối squircle trong suốt ở góc, dùng cho favicon, icon PWA "any" và logo trong app.
 * - maskable: nền phủ kín cả ô vuông, glyph thu vào vùng an toàn; Android/iOS tự cắt theo hình của hệ điều hành.
 */
export function logoSvg({ maskable = false, id = 'rr' }: { maskable?: boolean; id?: string } = {}): string {
  return logoSvgRaw(maskable).replaceAll('rr-', `${id}-`);
}

function logoSvgRaw(maskable: boolean): string {
  const shape = maskable ? '<rect width="100" height="100"' : `<path d="${LOGO_SQUIRCLE}"`;
  const rim = maskable
    ? ''
    : `<clipPath id="rr-clip"><path d="${LOGO_SQUIRCLE}"/></clipPath><path d="${LOGO_SQUIRCLE}" fill="none" stroke="url(#rr-rim)" stroke-width="3" clip-path="url(#rr-clip)"/>`;
  const glyph = `<g filter="url(#rr-shadow)">${GLYPH('url(#rr-glyph)')}</g>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs()}` +
    `${shape} fill="url(#rr-bg)"/>${shape} fill="url(#rr-sheen)"/>${rim}` +
    (maskable ? `<g transform="translate(15 15) scale(0.7)">${glyph}</g>` : glyph) +
    '</svg>'
  );
}

export const logoDataUrl = (): string => `data:image/svg+xml,${encodeURIComponent(logoSvg())}`;
