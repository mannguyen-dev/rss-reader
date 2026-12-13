import { describe, expect, it } from 'vitest';
import { DOCS, UPDATED } from './content';

describe('văn bản pháp lý', () => {
  it('vi và en có cùng số mục, cùng kiểu khối và cùng số ý trong mỗi danh sách', () => {
    for (const doc of Object.values(DOCS)) {
      expect(doc.en.sections.length).toBe(doc.vi.sections.length);
      doc.vi.sections.forEach((s, i) => {
        const en = doc.en.sections[i]!;
        expect(en.blocks.map((b) => ('p' in b ? 'p' : b.list.length))).toEqual(s.blocks.map((b) => ('p' in b ? 'p' : b.list.length)));
      });
    }
  });
  it('ngày cập nhật hợp lệ', () => {
    expect(Number.isNaN(Date.parse(UPDATED))).toBe(false);
  });
});
