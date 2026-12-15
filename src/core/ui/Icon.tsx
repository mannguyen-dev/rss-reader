import { useId } from 'preact/hooks';
import { LOGO_DOT, LOGO_INNER, LOGO_OUTER, LOGO_SHADOW, LOGO_SQUIRCLE, LOGO_STOPS, LOGO_STROKE, type Stop } from './logo';
// Bộ icon nét (stroke), cùng hình với mock UI.
const PATHS = {
  list: 'M4 6h16M4 12h16M4 18h10',
  unread: 'M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8z',
  saved: 'M6 3h12v18l-6-4-6 4z',
  media: 'M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM10 9l5 3-5 3z',
  social: 'M4 5h16v11H9l-5 4z',
  feeds: 'M5 19a1 1 0 1 0 0-.01M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16',
  folder: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM20 20l-3.5-3.5',
  check: 'M5 12l5 5 9-10',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  refresh: 'M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4',
  upload: 'M12 15V4M7 9l5-5 5 5M5 20h14',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  alert: 'M12 3l10 18H2zM12 10v4M12 17.5h.01',
  chevron: 'M9 6l6 6-6 6',
  share: 'M12 15V4M8 8l4-4 4 4M5 12v7h14v-7',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  minus: 'M5 12h14',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  focus: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  unfocus: 'M9 4v5H4M15 4v5h5M15 20v-5h5M9 20v-5H4',
  play: 'M8 5v14l11-7z',
  replay: 'M4.5 13a7.5 7.5 0 1 0 2.2-5.3L4 10.4M4 5v5.4h5.4',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  timer: 'M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16a8 8 0 0 0 0 16z',
  chevronUp: 'M6 15l6-6 6 6',
  user: 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM4 21a8 8 0 0 1 16 0',
  cloud: 'M7 18a5 5 0 1 1 1.5-9.8A6 6 0 0 1 20 11a4 4 0 0 1-1 7.9z',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  laptop: 'M5 6h14v9H5zM3 18h18',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2',
  chevronDown: 'M6 9l6 6 6-6',
  settings:
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6z'
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, stroke = 1.8 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  // id riêng cho mỗi logo: gradient/filter trùng id giữa nhiều logo trên trang có thể vẽ sai khi một logo bị ẩn.
  const id = `logo${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const url = (name: string) => `url(#${id}-${name})`;
  const stops = (list: readonly Stop[]) => list.map(([o, c, a]) => <stop key={o} offset={o} stop-color={c} stop-opacity={a} />);
  const arc = (d: string) => <path d={d} fill="none" stroke={url('glyph')} stroke-width={LOGO_STROKE} stroke-linecap="round" />;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 100 100">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">{stops(LOGO_STOPS.bg)}</linearGradient>
        <radialGradient id={`${id}-sheen`} cx="0.3" cy="0.08" r="0.75">{stops(LOGO_STOPS.sheen)}</radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">{stops(LOGO_STOPS.rim)}</linearGradient>
        <linearGradient id={`${id}-glyph`} x1="0" y1="0" x2="0" y2="1">{stops(LOGO_STOPS.glyph)}</linearGradient>
        <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.4" flood-color={LOGO_SHADOW} flood-opacity="0.5" />
        </filter>
        <clipPath id={`${id}-clip`}>
          <path d={LOGO_SQUIRCLE} />
        </clipPath>
      </defs>
      <path d={LOGO_SQUIRCLE} fill={url('bg')} />
      <path d={LOGO_SQUIRCLE} fill={url('sheen')} />
      <path d={LOGO_SQUIRCLE} fill="none" stroke={url('rim')} stroke-width="3" clip-path={url('clip')} />
      <g filter={url('shadow')}>
        {arc(LOGO_OUTER)}
        {arc(LOGO_INNER)}
        <circle cx={LOGO_DOT.cx} cy={LOGO_DOT.cy} r={LOGO_DOT.r} fill={url('glyph')} />
      </g>
    </svg>
  );
}
