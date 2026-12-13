import { lang, translate } from './index';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400_000], ['month', 30 * 86_400_000], ['week', 7 * 86_400_000],
  ['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000]
];

/** "3 ngày trước", "sau 1 giờ", "vừa xong" theo ngôn ngữ hiện tại. */
export function relativeTime(ts: number, now = Date.now(), l = lang.value): string {
  const diff = ts - now;
  if (Math.abs(diff) < 60_000) return translate(l, 'time.justNow');
  const fmt = new Intl.RelativeTimeFormat(l, { numeric: 'auto' });
  // Ngưỡng 95%: "59,5 phút nữa" đọc là "1 giờ nữa" thay vì "60 phút nữa".
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms * 0.95) return fmt.format(Math.round(diff / ms), unit);
  }
  return translate(l, 'time.justNow');
}

export function formatDate(ts: number, l = lang.value): string {
  return new Intl.DateTimeFormat(l, { day: 'numeric', month: 'short', year: 'numeric' }).format(ts);
}
