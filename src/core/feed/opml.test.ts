// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Feed, Folder } from '../db/schema';
import { buildOpml, parseOpml } from './opml';

const OPML = `<?xml version="1.0"?><opml version="2.0"><head><title>x</title></head><body>
  <outline text="Công nghệ"><outline type="rss" text="HN" xmlUrl="https://news.ycombinator.com/rss"/>
    <outline text="Bad" xmlUrl="javascript:alert(1)"/></outline>
  <outline type="rss" title="Blog &amp; Co" xmlUrl="feed://blog.example.com/feed"/>
  <outline type="rss" text="Trùng" xmlUrl="https://news.ycombinator.com/rss"/>
</body></opml>`;

describe('OPML', () => {
  it('parse: thư mục, bỏ URL xấu và trùng, đổi feed:// sang https', () => {
    expect(parseOpml(OPML)).toEqual([
      { url: 'https://news.ycombinator.com/rss', title: 'HN', folder: 'Công nghệ' },
      { url: 'https://blog.example.com/feed', title: 'Blog & Co' }
    ]);
  });

  it('báo lỗi khi không phải OPML', () => {
    expect(() => parseOpml('<rss/>')).toThrow('parse');
    expect(() => parseOpml('không phải xml <')).toThrow('parse');
  });

  it('xuất rồi nhập lại giữ nguyên, escape ký tự đặc biệt', () => {
    const folders: Folder[] = [{ id: 'd1', name: 'A & B', order: 0, updatedAt: 0 }];
    const base = { kind: 'rss' as const, errorCount: 0, viaProxy: false, updatedAt: 0 };
    const feeds: Feed[] = [
      { ...base, id: '1', url: 'https://a.com/feed?x=1&y="2"', title: '<Tin>', folderId: 'd1', siteUrl: 'https://a.com/' },
      { ...base, id: '2', url: 'https://b.com/rss', title: 'B' }
    ];
    const xml = buildOpml(feeds, folders);
    expect(xml).toContain('&lt;Tin&gt;');
    expect(parseOpml(xml)).toEqual([
      { url: 'https://a.com/feed?x=1&y=%222%22', title: '<Tin>', folder: 'A & B' },
      { url: 'https://b.com/rss', title: 'B' }
    ]);
  });
});
