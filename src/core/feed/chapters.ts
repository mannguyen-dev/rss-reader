// Chương video/podcast lấy từ mô tả: các dòng bắt đầu bằng mốc thời gian ("0:00 Giới thiệu", "1:02:30 - Kết").

export interface Chapter {
  /** Giây tính từ đầu. */
  t: number;
  label: string;
}

const LINE = /^\s*(?:[-•*]\s*)?\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:|]?\s*(.+?)\s*$/;

export function parseTimestamp(s: string): number | undefined {
  const parts = s.split(':').map(Number);
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) return undefined;
  if (parts.slice(1).some((n) => n >= 60)) return undefined;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

/** Danh sách chương nếu mô tả có ≥ 2 mốc, mốc đầu là 0:00 và tăng dần (quy ước của YouTube). */
export function parseChapters(text: string): Chapter[] {
  const out: Chapter[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const t = parseTimestamp(m[1]!);
    const label = m[2]!.slice(0, 120);
    if (t === undefined || !label) continue;
    if (out.length && t <= out.at(-1)!.t) continue;
    out.push({ t, label });
  }
  return out.length >= 2 && out[0]!.t === 0 ? out : [];
}

/** 75 → "1:15", 3725 → "1:02:05". */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
