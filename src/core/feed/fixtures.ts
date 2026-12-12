// Mẫu feed rút gọn theo cấu trúc thật của từng loại, dùng cho test.

export const RSS_PODCAST = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:atom="http://www.w3.org/2005/Atom" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
<channel>
  <title>Tạp chí Âm thanh</title>
  <atom:link href="https://pod.example.com/feed.xml" rel="self" type="application/rss+xml"/>
  <link>https://pod.example.com/</link>
  <itunes:image href="https://pod.example.com/cover.jpg"/>
  <item>
    <title>Tập 2: Đọc chậm &amp; sâu</title>
    <link>https://pod.example.com/ep2</link>
    <guid isPermaLink="false">ep-2</guid>
    <pubDate>Tue, 10 Nov 2026 08:00:00 +0700</pubDate>
    <dc:creator>Lan</dc:creator>
    <description><![CDATA[<p>Tóm tắt <b>tập 2</b></p>]]></description>
    <content:encoded><![CDATA[<p>Nội dung đầy đủ</p><script>alert(1)</script>]]></content:encoded>
    <enclosure url="https://pod.example.com/ep2.mp3" length="123" type="audio/mpeg"/>
    <itunes:duration>1:02:03</itunes:duration>
  </item>
  <item>
    <title>Tập 1</title>
    <guid>https://pod.example.com/ep1</guid>
    <pubDate>Mon, 09 Nov 2026 08:00:00 GMT</pubDate>
    <description>Chỉ có chữ</description>
  </item>
</channel>
</rss>`;

export const ATOM_YOUTUBE = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <link rel="self" href="https://www.youtube.com/feeds/videos.xml?channel_id=UCabc"/>
  <id>yt:channel:UCabc</id>
  <title>Kênh Ví Dụ</title>
  <link rel="alternate" href="https://www.youtube.com/channel/UCabc"/>
  <entry>
    <id>yt:video:dQw4w9WgXcQ</id>
    <yt:videoId>dQw4w9WgXcQ</yt:videoId>
    <title>Video mới</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"/>
    <author><name>Kênh Ví Dụ</name></author>
    <published>2026-11-10T01:00:00+00:00</published>
    <media:group>
      <media:title>Video mới</media:title>
      <media:thumbnail url="https://i1.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" width="480" height="360"/>
      <media:description>Mô tả video</media:description>
    </media:group>
  </entry>
</feed>`;

export const ATOM_XHTML = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title type="html">Blog &lt;em&gt;nhỏ&lt;/em&gt;</title>
  <link href="https://blog.example.org/"/>
  <icon>https://blog.example.org/icon.png</icon>
  <entry>
    <title>Bài XHTML</title>
    <link href="/2026/11/xhtml"/>
    <id>tag:blog.example.org,2026:1</id>
    <updated>2026-11-08T10:00:00Z</updated>
    <content type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml"><p>Đoạn <strong>một</strong></p></div></content>
  </entry>
</feed>`;

export const RDF = `<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel rdf:about="https://old.example.net/">
    <title>Trang cũ</title>
    <link>https://old.example.net/</link>
  </channel>
  <item rdf:about="https://old.example.net/a">
    <title>Bài RDF</title>
    <link>https://old.example.net/a</link>
    <dc:date>2026-11-01T00:00:00Z</dc:date>
  </item>
</rdf:RDF>`;

export const JSON_FEED = JSON.stringify({
  version: 'https://jsonfeed.org/version/1.1',
  title: 'JSON Blog',
  home_page_url: 'https://json.example.com/',
  icon: 'https://json.example.com/icon.png',
  items: [
    { id: 1, url: 'https://json.example.com/1', title: 'Một', content_text: 'Dòng 1\n\nDòng <2>', date_published: '2026-11-05T00:00:00Z', authors: [{ name: 'An' }] },
    { id: '2', title: 'Podcast', content_html: '<p>x</p>', attachments: [{ url: 'https://json.example.com/2.m4a', mime_type: 'audio/x-m4a', duration_in_seconds: 90 }] },
    'rác'
  ]
});

export const HTML_PAGE = `<!doctype html><html><head><title>Trang chủ</title>
<link rel="alternate" type="application/rss+xml" title="RSS" href="/feed.xml">
<link rel="alternate" type="application/atom+xml" href="https://blog.example.com/atom.xml">
<link rel="alternate" type="application/feed+json" href="feed.json">
<link rel="alternate" type="text/html" hreflang="en" href="/en/">
<link rel="stylesheet" href="/s.css">
</head><body>Hi</body></html>`;
