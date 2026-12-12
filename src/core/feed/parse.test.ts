// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FeedParseError, looksLikeHtml, parseDate, parseDuration, parseFeed } from './parse';
import { ATOM_XHTML, ATOM_YOUTUBE, HTML_PAGE, JSON_FEED, RDF, RSS_PODCAST } from './fixtures';

describe('parseFeed', () => {
  it('RSS 2.0 podcast: content:encoded, enclosure, itunes, không nhầm atom:link', () => {
    const f = parseFeed(RSS_PODCAST);
    expect(f).toMatchObject({ kind: 'rss', title: 'Tạp chí Âm thanh', siteUrl: 'https://pod.example.com/', iconUrl: 'https://pod.example.com/cover.jpg' });
    expect(f.items).toHaveLength(2);
    expect(f.items[0]).toMatchObject({
      guid: 'ep-2', url: 'https://pod.example.com/ep2', title: 'Tập 2: Đọc chậm & sâu', author: 'Lan',
      publishedAt: Date.parse('2026-11-10T01:00:00Z'),
      media: { url: 'https://pod.example.com/ep2.mp3', mime: 'audio/mpeg', duration: 3723 }
    });
    expect(f.items[0]?.contentHtml).toContain('Nội dung đầy đủ');
    // guid là permalink → dùng làm link khi thiếu <link>
    expect(f.items[1]?.url).toBe('https://pod.example.com/ep1');
  });

  it('Atom YouTube: videoId, thumbnail, mô tả', () => {
    const f = parseFeed(ATOM_YOUTUBE);
    expect(f).toMatchObject({ kind: 'atom', title: 'Kênh Ví Dụ', siteUrl: 'https://www.youtube.com/channel/UCabc' });
    expect(f.items[0]).toMatchObject({
      guid: 'yt:video:dQw4w9WgXcQ', youtubeId: 'dQw4w9WgXcQ', author: 'Kênh Ví Dụ',
      thumbUrl: 'https://i1.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', summaryHtml: 'Mô tả video'
    });
  });

  it('Atom: tiêu đề type=html, nội dung xhtml, link tương đối giữ nguyên để normalize xử lý', () => {
    const f = parseFeed(ATOM_XHTML);
    expect(f.title).toBe('Blog <em>nhỏ</em>');
    expect(f.iconUrl).toBe('https://blog.example.org/icon.png');
    expect(f.items[0]?.contentHtml).toMatch(/<p[^>]*>Đoạn <strong>một<\/strong><\/p>/);
    expect(f.items[0]?.url).toBe('/2026/11/xhtml');
  });

  it('RSS 1.0 (RDF)', () => {
    const f = parseFeed(RDF);
    expect(f.title).toBe('Trang cũ');
    expect(f.items[0]).toMatchObject({ guid: 'https://old.example.net/a', title: 'Bài RDF', publishedAt: Date.parse('2026-11-01T00:00:00Z') });
  });

  it('JSON Feed: id số, content_text được escape, attachment audio, bỏ item rác', () => {
    const f = parseFeed(JSON_FEED, 'application/feed+json');
    expect(f).toMatchObject({ kind: 'json', title: 'JSON Blog', siteUrl: 'https://json.example.com/' });
    expect(f.items).toHaveLength(2);
    expect(f.items[0]).toMatchObject({ guid: '1', author: 'An', contentHtml: '<p>Dòng 1</p><p>Dòng &lt;2&gt;</p>' });
    expect(f.items[1]?.media).toEqual({ url: 'https://json.example.com/2.m4a', mime: 'audio/x-m4a', duration: 90 });
  });

  it('báo lỗi rõ: HTML → not-feed, XML hỏng → parse', () => {
    expect(() => parseFeed(HTML_PAGE)).toThrow(FeedParseError);
    expect(() => parseFeed(HTML_PAGE)).toThrow('not-feed');
    expect(() => parseFeed('<rss><channel><title>x</channel>')).toThrow('parse');
    expect(() => parseFeed('<foo/>')).toThrow('not-feed');
    expect(() => parseFeed('{"a":1}')).toThrow('not-feed');
  });

  it('giới hạn 200 bài mỗi feed', () => {
    const items = Array.from({ length: 250 }, (_, i) => `<item><guid>${i}</guid><title>${i}</title></item>`).join('');
    expect(parseFeed(`<rss><channel><title>t</title>${items}</channel></rss>`).items).toHaveLength(200);
  });
});

describe('helpers', () => {
  it('parseDuration', () => {
    expect(parseDuration('1:02:03')).toBe(3723);
    expect(parseDuration('90')).toBe(90);
    expect(parseDuration('abc')).toBeUndefined();
  });
  it('parseDate chịu múi giờ dạng chữ lạ', () => {
    expect(parseDate('Tue, 10 Nov 2026 08:00:00 ICT')).toBe(Date.parse('2026-11-10T08:00:00Z'));
    expect(parseDate('không phải ngày')).toBeUndefined();
  });
  it('looksLikeHtml', () => {
    expect(looksLikeHtml(HTML_PAGE)).toBe(true);
    expect(looksLikeHtml(RSS_PODCAST, 'text/html')).toBe(false);
  });
});
