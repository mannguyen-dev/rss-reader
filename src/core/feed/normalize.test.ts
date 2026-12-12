// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { articleId, toArticles } from './normalize';
import { parseFeed } from './parse';
import { ATOM_XHTML, ATOM_YOUTUBE, RSS_PODCAST } from './fixtures';

describe('articleId', () => {
  it('ổn định, 32 hex, khác theo feed', async () => {
    const a = await articleId('https://a.com/feed', 'g1');
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(await articleId('https://a.com/feed', 'g1')).toBe(a);
    expect(await articleId('https://b.com/feed', 'g1')).not.toBe(a);
  });
});

describe('toArticles', () => {
  it('sanitize nội dung, tóm tắt chữ thuần, media audio', async () => {
    const [ep2] = await toArticles(parseFeed(RSS_PODCAST), 'f1', 'https://pod.example.com/feed.xml', 5);
    expect(ep2?.contentHtml).toBe('<p>Nội dung đầy đủ</p>');
    expect(ep2?.summary).toBe('Tóm tắt tập 2');
    expect(ep2?.media).toEqual({ type: 'audio', url: 'https://pod.example.com/ep2.mp3', mime: 'audio/mpeg', duration: 3723 });
    expect(ep2?.thumbUrl).toBeUndefined();
  });

  it('YouTube → media video + ảnh thu nhỏ', async () => {
    const [v] = await toArticles(parseFeed(ATOM_YOUTUBE), 'f1', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCabc', 5);
    expect(v?.media).toEqual({ type: 'video', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', youtubeId: 'dQw4w9WgXcQ' });
    expect(v?.thumbUrl).toBe('https://i1.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('link tương đối thành tuyệt đối theo URL feed', async () => {
    const [a] = await toArticles(parseFeed(ATOM_XHTML), 'f1', 'https://blog.example.org/feed.atom', 5);
    expect(a?.url).toBe('https://blog.example.org/2026/11/xhtml');
  });

  it('thiếu ngày → giữ thứ tự; thiếu guid dùng link; bỏ trùng; bỏ link javascript:', async () => {
    const xml = `<rss><channel><title>t</title>
      <item><title>A</title><link>https://x.com/a</link></item>
      <item><title>A</title><link>https://x.com/a</link></item>
      <item><title>B</title><link>javascript:alert(1)</link></item></channel></rss>`;
    const list = await toArticles(parseFeed(xml), 'f1', 'https://x.com/feed', 1000);
    expect(list.map((a) => [a.title, a.url, a.publishedAt])).toEqual([['A', 'https://x.com/a', 1000], ['B', undefined, 998]]);
  });
});
