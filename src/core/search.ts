// Tìm kiếm không phân biệt hoa/thường và dấu tiếng Việt ("pho" khớp "Phở", "dang" khớp "Đặng").

export interface Folded {
  text: string;
  /** map[i] = vị trí ký tự gốc ứng với ký tự thứ i của chuỗi đã gập. */
  map: number[];
}

/** Gập chuỗi về chữ thường không dấu, giữ bảng ánh xạ vị trí để tô sáng trên chuỗi gốc. */
export function fold(s: string): Folded {
  let text = '';
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    const base = ch === 'đ' || ch === 'Đ' ? 'd' : ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    for (const b of base) {
      text += b;
      map.push(i);
    }
  }
  return { text, map };
}

export function foldQuery(q: string): string[] {
  return fold(q.trim()).text.split(/\s+/).filter((w) => w.length > 0);
}

/** Mọi từ trong truy vấn đều xuất hiện (ở tiêu đề, tóm tắt hoặc tên nguồn)? */
export function matchesAll(words: string[], ...fields: string[]): boolean {
  const hay = fields.map((f) => fold(f).text).join('\n');
  return words.length > 0 && words.every((w) => hay.includes(w));
}

/** Các đoạn [start, end) trên chuỗi gốc khớp với một trong các từ, đã gộp chồng lấn. */
export function matchRanges(original: string, words: string[]): [number, number][] {
  const { text, map } = fold(original);
  const ranges: [number, number][] = [];
  for (const w of words) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(w, from);
      if (i < 0) break;
      ranges.push([map[i]!, map[i + w.length - 1]! + 1]);
      from = i + w.length;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/** Cắt đoạn trích quanh chỗ khớp đầu tiên để thấy được từ khoá trong 2 dòng. */
export function snippet(text: string, words: string[], radius = 70): string {
  const first = matchRanges(text, words)[0];
  if (!first || first[0] <= radius) return text;
  const start = text.lastIndexOf(' ', first[0] - radius / 2);
  return '…' + text.slice(start < 0 ? first[0] - radius / 2 : start + 1);
}
