// Ảnh Open Graph: thẻ meta trỏ đúng ảnh, ảnh có thật và đúng 1200×630 (kích thước Facebook/X/Zalo khuyến nghị).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Open Graph', () => {
  const html = readFileSync('index.html', 'utf8');
  const meta = (prop: string) => html.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]+)"`))?.[1];

  it('index.html có đủ thẻ og/twitter', () => {
    expect(meta('og:title')).toContain('RSS Reader');
    expect(meta('og:description')?.length).toBeGreaterThan(40);
    expect(meta('og:image')).toBe('https://rss-reader.mndev.io/og.png');
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('public/og.png là PNG 1200×630, dưới 300 KB', () => {
    const png = readFileSync('public/og.png');
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(300_000);
  });
});
