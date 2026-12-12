// @vitest-environment jsdom
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { SafeHtml } from './SafeHtml';

describe('SafeHtml', () => {
  it('bỏ script, thuộc tính on*, javascript: và giữ nội dung an toàn', () => {
    const root = document.createElement('div');
    render(<SafeHtml html={'<p onclick="x()">Chào <a href="javascript:alert(1)">bấm</a><script>alert(1)</script><img src="/a.png" onerror="x()"></p>'} base="https://blog.example.com/post" />, root);
    const html = root.innerHTML;
    expect(html).toContain('Chào');
    expect(html).not.toMatch(/script|onclick|onerror|javascript:/);
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://blog.example.com/a.png');
  });
});
