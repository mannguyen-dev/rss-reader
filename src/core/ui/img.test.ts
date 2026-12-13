import { describe, expect, it } from 'vitest';
import { recoverBrokenImage, withoutResize } from './img';

describe('withoutResize', () => {
  it('bỏ tham số thu phóng, giữ đường dẫn', () => {
    expect(withoutResize('https://cdn.example.com/a/b.jpg?w=300&h=168&mode=crop')).toBe('https://cdn.example.com/a/b.jpg');
  });
  it('không có tham số hoặc không phải http(s) thì không thử lại', () => {
    expect(withoutResize('https://cdn.example.com/a.jpg')).toBeUndefined();
    expect(withoutResize('data:image/png;base64,AAAA')).toBeUndefined();
    expect(withoutResize('không phải url')).toBeUndefined();
  });
});

describe('recoverBrokenImage', () => {
  it('lần đầu thử ảnh gốc, lần sau mới ẩn (cả khung khi cần)', () => {
    const box = document.createElement('div');
    const img = document.createElement('img');
    img.setAttribute('src', 'https://cdn.example.com/a.jpg?w=300&h=168&mode=crop');
    img.setAttribute('srcset', 'https://cdn.example.com/a.jpg?w=600 2x');
    box.append(img);
    recoverBrokenImage(img, true);
    expect(img.getAttribute('src')).toBe('https://cdn.example.com/a.jpg');
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(box.hidden).toBe(false);
    recoverBrokenImage(img, true);
    expect(box.hidden).toBe(true);
  });
  it('ảnh không có tham số: ẩn ngay', () => {
    const img = document.createElement('img');
    img.setAttribute('src', 'https://cdn.example.com/a.jpg');
    recoverBrokenImage(img);
    expect(img.hidden).toBe(true);
  });
});
