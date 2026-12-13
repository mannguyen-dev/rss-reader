// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { FeedAvatar, feedIconCandidates } from './parts';
import { prefs } from '../../core/prefs';

describe('feedIconCandidates', () => {
  it('ảnh kênh trước, rồi favicon của trang; chỉ https', () => {
    expect(feedIconCandidates({ url: 'https://blog.example.com/feed.xml', siteUrl: 'https://blog.example.com/home', iconUrl: 'https://cdn.example.com/logo.png' })).toEqual([
      'https://cdn.example.com/logo.png',
      'https://blog.example.com/favicon.ico'
    ]);
    // Ảnh http bị bỏ; thiếu siteUrl thì lấy theo URL feed.
    expect(feedIconCandidates({ url: 'https://news.example.org/rss', iconUrl: 'http://news.example.org/logo.png' })).toEqual(['https://news.example.org/favicon.ico']);
    // URL hỏng hay không phải https: không có ảnh nào.
    expect(feedIconCandidates({ url: 'http://old.example.net/rss', siteUrl: 'javascript:alert(1)', iconUrl: 'not a url' })).toEqual([]);
  });
});

describe('FeedAvatar', () => {
  it('thử lần lượt từng ảnh, hỏng hết thì về chữ cái đầu', async () => {
    const root = document.createElement('div');
    const feed = { title: 'Blog Một', url: 'https://one.example.com/feed', iconUrl: 'https://cdn.example.com/one.png' };
    await act(() => render(<FeedAvatar feed={feed} size={20} />, root));
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://cdn.example.com/one.png');
    await act(() => void root.querySelector('img')!.dispatchEvent(new Event('error')));
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://one.example.com/favicon.ico');
    await act(() => void root.querySelector('img')!.dispatchEvent(new Event('error')));
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toBe('B');
  });

  it('tắt icon trong Cài đặt: luôn dùng chữ cái đầu', async () => {
    const root = document.createElement('div');
    prefs.value = { ...prefs.value, feedIcons: false };
    await act(() => render(<FeedAvatar feed={{ title: 'Hai', url: 'https://two.example.com/feed', iconUrl: 'https://cdn.example.com/two.png' }} />, root));
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toBe('H');
    prefs.value = { ...prefs.value, feedIcons: true };
  });
});
