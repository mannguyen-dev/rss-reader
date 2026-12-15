// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseFeed } from './parse';
import { buildPlatformUrl, hasOwnTitle, parseComments, redditCommentsFeed, socialHeader, socialText } from './social';

describe('buildPlatformUrl', () => {
  it('dựng URL RSS cho từng nền tảng từ ô nhập', () => {
    const u = (p: Parameters<typeof buildPlatformUrl>[0], v: string, o = {}) => buildPlatformUrl(p, v, o)?.url;
    expect(u('reddit', 'webdev')).toBe('https://www.reddit.com/r/webdev/.rss');
    expect(u('reddit', 'r/webdev', { redditSort: 'new' })).toBe('https://www.reddit.com/r/webdev/new/.rss');
    expect(u('reddit', 'webdev', { redditSort: 'top' })).toBe('https://www.reddit.com/r/webdev/top/.rss?t=week');
    expect(u('mastodon', '@lananh@mastodon.social')).toBe('https://mastodon.social/@lananh.rss');
    expect(u('bluesky', 'lananh')).toBe('https://bsky.app/profile/lananh.bsky.social/rss');
    expect(u('bluesky', '@quan.example.com')).toBe('https://bsky.app/profile/quan.example.com/rss');
    expect(u('medium', '@lananh')).toBe('https://medium.com/feed/@lananh');
    expect(u('substack', 'bantin')).toBe('https://bantin.substack.com/feed');
    expect(u('wordpress', 'blog.example.com')).toBe('https://blog.example.com/feed/');
    expect(u('wordpress', 'nhatky')).toBe('https://nhatky.wordpress.com/feed/');
    expect(u('blogger', 'nhatky')).toBe('https://nhatky.blogspot.com/feeds/posts/default');
    expect(u('wordpress', 'wordpress.org/news')).toBe('https://wordpress.org/news/feed/');
    expect(u('wordpress', 'https://example.com/blog/')).toBe('https://example.com/blog/feed/');
    expect(u('wordpress', 'example.com/<x>')).toBeUndefined();
    expect(u('blogger', 'blog.example.vn')).toBe('https://blog.example.vn/feeds/posts/default');
    expect(u('tumblr', 'sotay')).toBe('https://sotay.tumblr.com/rss');
    expect(u('github', 'preactjs/preact')).toBe('https://github.com/preactjs/preact/releases.atom');
    expect(u('github', 'https://github.com/preactjs')).toBe('https://github.com/preactjs.atom');
    expect(u('hackernews', '', { hnSection: 'front' })).toBe('https://news.ycombinator.com/rss');
    expect(u('hackernews', '', { hnSection: 'show' })).toBe('https://hnrss.org/show');
    expect(u('dev', '@lananh')).toBe('https://dev.to/feed/lananh');
    expect(u('dev', '#webdev')).toBe('https://dev.to/feed/tag/webdev');
    expect(buildPlatformUrl('youtube', '@kenh')).toEqual({ url: 'https://www.youtube.com/@kenh', discover: true });
  });

  it('từ chối ô nhập không hợp lệ', () => {
    expect(buildPlatformUrl('reddit', '')).toBeUndefined();
    expect(buildPlatformUrl('reddit', 'a b')).toBeUndefined();
    expect(buildPlatformUrl('reddit', '../../x')).toBeUndefined();
    expect(buildPlatformUrl('mastodon', 'lananh')).toBeUndefined();
    expect(buildPlatformUrl('mastodon', 'a@localhost')).toBeUndefined();
    expect(buildPlatformUrl('github', 'a/b/c')).toBeUndefined();
    expect(buildPlatformUrl('youtube', 'example.com/@x')).toBeUndefined();
  });
});

describe('thẻ bài mạng xã hội', () => {
  it('tên và handle theo nền tảng', () => {
    expect(socialHeader({ author: '/u/minh_dev' }, { url: 'https://www.reddit.com/r/webdev/.rss', title: 'webdev', platform: 'reddit' }))
      .toEqual({ initial: 'r/', name: 'r/webdev', handle: 'u/minh_dev' });
    expect(socialHeader({}, { url: 'https://mastodon.example/@lananh.rss', title: 'Lan Anh', platform: 'mastodon' }))
      .toEqual({ initial: 'L', name: 'Lan Anh', handle: '@lananh@mastodon.example' });
    expect(socialHeader({}, { url: 'https://bsky.app/profile/quan.bsky.social/rss', title: 'Quán Sách', platform: 'bluesky' }))
      .toEqual({ initial: 'Q', name: 'Quán Sách', handle: '@quan.bsky.social' });
  });

  it('nhận ra bài không có tiêu đề riêng và bỏ dòng "submitted by" của Reddit', () => {
    expect(hasOwnTitle({ title: 'Vừa chuyển hết nguồn tin', summary: 'Vừa chuyển hết nguồn tin sang RSS' })).toBe(false);
    expect(hasOwnTitle({ title: 'Câu hỏi', summary: 'Mình muốn một app nhẹ' })).toBe(true);
    expect(socialText({ summary: 'Mình muốn app nhẹ. submitted by /u/minh_dev [link] [comments]' }, 'reddit')).toBe('Mình muốn app nhẹ.');
    expect(socialText({ summary: 'submitted by /u/x [link] [comments]' }, 'reddit')).toBe('');
  });
});

describe('bình luận Reddit', () => {
  it('URL RSS bình luận chỉ cho bài Reddit', () => {
    expect(redditCommentsFeed('https://www.reddit.com/r/webdev/comments/abc123/moi_nguoi/')).toBe('https://www.reddit.com/r/webdev/comments/abc123/.rss?sort=top');
    expect(redditCommentsFeed('https://old.reddit.com/r/webdev/comments/abc123/x', 'new')).toBe('https://www.reddit.com/r/webdev/comments/abc123/.rss?sort=new');
    expect(redditCommentsFeed('https://evil.example/r/webdev/comments/abc123/')).toBeUndefined();
    expect(redditCommentsFeed('https://www.reddit.com/r/webdev/')).toBeUndefined();
    expect(redditCommentsFeed(undefined)).toBeUndefined();
  });

  it('bỏ mục đầu là bài viết, giữ văn bản thuần của bình luận', () => {
    const post = 'https://www.reddit.com/r/webdev/comments/abc123/moi_nguoi/';
    const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Mọi người</title>
      <entry><id>t3_abc123</id><title>Mọi người dùng gì?</title><author><name>/u/minh_dev</name></author>
        <link href="${post}"/><updated>2026-12-01T10:00:00Z</updated><content type="html">bài</content></entry>
      <entry><id>t1_c1</id><title>/u/thu_ha on Mọi người</title><author><name>/u/thu_ha</name></author>
        <link href="${post}c1/"/><updated>2026-12-01T11:00:00Z</updated>
        <content type="html">&lt;div class="md"&gt;&lt;p&gt;Mình dùng PWA &lt;script&gt;alert(1)&lt;/script&gt;&lt;b&gt;tự viết&lt;/b&gt;.&lt;/p&gt;&lt;/div&gt;</content></entry>
    </feed>`;
    const list = parseComments(parseFeed(xml, 'application/atom+xml'), post);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 't1_c1', user: 'u/thu_ha', text: 'Mình dùng PWA tự viết.' });
    expect(list[0]!.publishedAt).toBe(Date.parse('2026-12-01T11:00:00Z'));
  });
});
