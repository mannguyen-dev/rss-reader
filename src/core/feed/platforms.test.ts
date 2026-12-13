// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { detectPlatform, matchPlatform, normalizeUserUrl } from './platforms';
import { commonFeedUrls, discoverFeedLinks } from './discover';
import { HTML_PAGE } from './fixtures';

describe('normalizeUserUrl', () => {
  it.each([
    ['example.com', 'https://example.com/'],
    ['  https://example.com/feed#x ', 'https://example.com/feed'],
    ['feed://example.com/rss', 'https://example.com/rss'],
    ['http://example.com', 'http://example.com/']
  ])('%s → %s', (input, url) => expect(normalizeUserUrl(input)).toEqual({ ok: true, url }));

  it.each(['', 'javascript:alert(1)', 'file:///etc/passwd', 'https://user:pw@example.com', 'localhost', 'a b.com', 'ftp://x.com'])(
    'từ chối %s', (input) => expect(normalizeUserUrl(input)).toEqual({ ok: false, error: 'invalid-url' })
  );
});

describe('matchPlatform — 12 nền tảng', () => {
  it.each([
    ['https://www.reddit.com/r/vietnam/', 'reddit', 'https://www.reddit.com/r/vietnam/.rss'],
    ['https://old.reddit.com/user/spez', 'reddit', 'https://www.reddit.com/user/spez/.rss'],
    ['https://www.youtube.com/channel/UCabc123', 'youtube', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCabc123'],
    ['https://www.youtube.com/playlist?list=PL1', 'youtube', 'https://www.youtube.com/feeds/videos.xml?playlist_id=PL1'],
    ['https://www.youtube.com/@veritasium', 'youtube', undefined],
    ['https://mastodon.social/@Gargron', 'mastodon', 'https://mastodon.social/@Gargron.rss'],
    ['https://bsky.app/profile/jay.bsky.team', 'bluesky', 'https://bsky.app/profile/jay.bsky.team/rss'],
    ['https://medium.com/@dan', 'medium', 'https://medium.com/feed/@dan'],
    ['https://medium.com/better-programming', 'medium', 'https://medium.com/feed/better-programming'],
    ['https://name.medium.com/post-1', 'medium', 'https://name.medium.com/feed'],
    ['https://news.substack.com/p/x', 'substack', 'https://news.substack.com/feed'],
    ['https://site.wordpress.com/2026/1/1/x', 'wordpress', 'https://site.wordpress.com/feed/'],
    ['https://blog.blogspot.com/', 'blogger', 'https://blog.blogspot.com/feeds/posts/default'],
    ['https://art.tumblr.com/', 'tumblr', 'https://art.tumblr.com/rss'],
    ['https://www.tumblr.com/art', 'tumblr', 'https://art.tumblr.com/rss'],
    ['https://github.com/preactjs/preact', 'github', 'https://github.com/preactjs/preact/releases.atom'],
    ['https://github.com/preactjs/preact/commits', 'github', 'https://github.com/preactjs/preact/commits.atom'],
    ['https://github.com/torvalds', 'github', 'https://github.com/torvalds.atom'],
    ['https://news.ycombinator.com/news', 'hackernews', 'https://news.ycombinator.com/rss'],
    ['https://dev.to/ben', 'dev', 'https://dev.to/feed/ben']
  ])('%s', (url, platform, feedUrl) => {
    const m = matchPlatform(url);
    expect(m?.platform).toBe(platform);
    expect(m?.feedUrl).toBe(feedUrl);
  });

  it('nền tảng chưa hỗ trợ được báo riêng', () => {
    expect(matchPlatform('https://www.facebook.com/page')).toEqual({ unsupported: 'facebook' });
    expect(matchPlatform('https://x.com/user')).toEqual({ unsupported: 'x' });
    expect(matchPlatform('https://www.threads.net/@user')).toEqual({ unsupported: 'threads' });
  });

  it('trang thường → không khớp', () => expect(matchPlatform('https://example.com/blog')).toBeUndefined());

  it('detectPlatform cho URL feed', () => {
    expect(detectPlatform('https://www.reddit.com/r/x/.rss')).toBe('reddit');
    expect(detectPlatform('https://hachyderm.io/@me.rss')).toBe('mastodon');
    expect(detectPlatform('https://example.com/feed')).toBeUndefined();
  });
});

describe('discoverFeedLinks', () => {
  it('lấy link alternate RSS/Atom/JSON, URL tuyệt đối, bỏ link thường', () => {
    expect(discoverFeedLinks(HTML_PAGE, 'https://blog.example.com/posts/')).toEqual([
      { url: 'https://blog.example.com/feed.xml', title: 'RSS' },
      { url: 'https://blog.example.com/atom.xml' },
      { url: 'https://blog.example.com/posts/feed.json' }
    ]);
  });
  it('bỏ javascript:, đưa feed bình luận xuống cuối', () => {
    const html = `<link rel="alternate" type="application/rss+xml" href="/comments/feed/">
      <link rel="alternate" type="application/rss+xml" href="javascript:alert(1)">
      <link rel="alternate" type="application/rss+xml" href="/feed/">`;
    expect(discoverFeedLinks(html, 'https://wp.example.com/').map((l) => l.url)).toEqual([
      'https://wp.example.com/feed/', 'https://wp.example.com/comments/feed/'
    ]);
  });
  it('commonFeedUrls theo origin', () => {
    expect(commonFeedUrls('https://a.com/x/y')[0]).toBe('https://a.com/feed');
  });
});
