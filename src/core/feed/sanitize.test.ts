// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { firstImage, htmlToText, sanitizeHtml, youtubeId } from './sanitize';

const base = 'https://blog.example.com/posts/1';

describe('sanitizeHtml', () => {
  it('bỏ script, handler sự kiện, style, link javascript:', () => {
    const out = sanitizeHtml(
      '<p onclick="x()" style="color:red">Hi<script>alert(1)</script></p>' +
      '<a href="javascript:alert(1)">bad</a><img src=x onerror="alert(1)"><svg><script>1</script></svg>' +
      '<form><input></form><object data="a"></object>',
      base
    );
    expect(out).not.toMatch(/script|onclick|onerror|style=|javascript:|<svg|<form|<input|<object/i);
    expect(out).toContain('<p>Hi</p>');
  });

  it.each([
    ['data: URL', '<a href="data:text/html,<script>alert(1)</script>">x</a>'],
    ['javascript: viết hoa + entity', '<a href="JaVa&#x53;cript:alert(1)">x</a>'],
    ['mXSS qua noscript', '<noscript><p title="</noscript><img src=x onerror=alert(1)>">'],
    ['SVG + xlink', '<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>'],
    ['math', '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>'],
    ['iframe srcdoc', '<iframe srcdoc="<script>alert(1)</script>"></iframe>'],
    ['base + meta refresh', '<base href="https://evil.example.com/"><meta http-equiv="refresh" content="0;url=javascript:alert(1)">'],
    ['srcset javascript', '<img srcset="javascript:alert(1) 1x">'],
    ['form action', '<form action="https://evil.example.com"><button formaction="javascript:alert(1)">x</button></form>'],
    ['embed / link / style', '<embed src="x.swf"><link rel="stylesheet" href="x.css"><style>body{}</style>']
  ])('payload XSS: %s', (_name, html) => {
    const out = sanitizeHtml(html, base);
    expect(out).not.toMatch(/javascript:|data:text|onerror|<script|srcdoc|<base|<meta|<embed|<link|<style|<form|formaction|xlink:href/i);
  });

  it('đổi URL tương đối thành tuyệt đối, link mở tab mới an toàn', () => {
    const out = sanitizeHtml('<a href="/about">x</a><img src="pic.jpg">', base);
    expect(out).toContain('href="https://blog.example.com/about"');
    expect(out).toContain('rel="noopener noreferrer nofollow"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('src="https://blog.example.com/posts/pic.jpg"');
    expect(out).toContain('loading="lazy"');
  });

  it('nâng ảnh http lên https', () => {
    expect(sanitizeHtml('<img src="http://cdn.example.com/a.png">', base)).toContain('src="https://cdn.example.com/a.png"');
  });

  it('chỉ giữ iframe YouTube, đổi sang youtube-nocookie có sandbox', () => {
    const out = sanitizeHtml(
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1" onload="x()"></iframe>' +
      '<iframe src="https://evil.example.com/"></iframe>',
      base
    );
    expect(out).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
    expect(out).toContain('sandbox=');
    expect(out).not.toContain('evil');
    expect(out).not.toContain('onload');
  });
});

describe('youtubeId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://notyoutube.com/watch?v=dQw4w9WgXcQ', undefined],
    ['https://www.youtube.com/watch?v=bad', undefined]
  ])('%s', (url, id) => expect(youtubeId(url)).toBe(id));
});

describe('htmlToText / firstImage', () => {
  it('lấy chữ, gộp khoảng trắng, cắt ngắn', () => {
    expect(htmlToText('<p>Xin   <b>chào</b></p>\n<p>bạn &amp; tôi</p>')).toBe('Xin chào bạn & tôi');
    expect(htmlToText('abcdefghij', 5)).toBe('abcd…');
  });
  it('ảnh https đầu tiên', () => {
    expect(firstImage('<p><img src="https://a.com/1.png"><img src="https://a.com/2.png"></p>')).toBe('https://a.com/1.png');
    expect(firstImage('<p>no</p>')).toBeUndefined();
  });
});
