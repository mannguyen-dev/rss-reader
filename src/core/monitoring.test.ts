import { beforeEach, describe, expect, it } from 'vitest';
import type { ErrorEvent } from '@sentry/browser';
import { environmentFor, errorReportsOn, parseDsn, scrubEvent, scrubText, setErrorReports } from './monitoring';

describe('monitoring', () => {
  beforeEach(() => {
    localStorage.clear();
    errorReportsOn.value = true;
  });

  it('parseDsn chỉ nhận DSN https có khoá và project id', () => {
    expect(parseDsn('https://abc@o1.ingest.de.sentry.io/123')).toBe('https://abc@o1.ingest.de.sentry.io/123');
    expect(parseDsn(' https://abc@o1.ingest.sentry.io/45 ')).toBe('https://abc@o1.ingest.sentry.io/45');
    expect(parseDsn('http://abc@o1.ingest.sentry.io/45')).toBeUndefined();
    expect(parseDsn('https://o1.ingest.sentry.io/45')).toBeUndefined();
    expect(parseDsn('https://abc@o1.ingest.sentry.io/x')).toBeUndefined();
    expect(parseDsn('not a url')).toBeUndefined();
    expect(parseDsn(undefined)).toBeUndefined();
  });

  it('scrubText thay URL bằng tên miền', () => {
    expect(scrubText('Failed https://vnexpress.net/rss/tin.rss?token=abc nữa')).toBe('Failed https://vnexpress.net nữa');
    expect(scrubText('không có url')).toBe('không có url');
  });

  it('scrubEvent bỏ người dùng, query, URL nguồn và breadcrumb dữ liệu', () => {
    const ev = {
      type: undefined,
      user: { email: 'x@y.z', ip_address: '1.2.3.4' },
      server_name: 'host',
      message: 'load https://site.example/feed.xml',
      request: { url: `${location.origin}/search?q=bí mật#x`, headers: { cookie: 'a' } },
      exception: { values: [{ type: 'TypeError', value: 'bad https://a.example/p?q=1' }] },
      breadcrumbs: [
        { category: 'navigation', data: { from: `${location.origin}/search?q=a`, to: `${location.origin}/a/1` } },
        { category: 'ui.click', message: 'button.x', data: { extra: 1 } }
      ]
    } as unknown as ErrorEvent;
    const out = scrubEvent(ev)!;
    expect(out.user).toBeUndefined();
    expect(out.server_name).toBeUndefined();
    expect(out.message).toBe('load https://site.example');
    expect(out.request).toEqual({ url: `${location.origin}/search` });
    expect(out.exception?.values?.[0]?.value).toBe('bad https://a.example');
    expect(out.breadcrumbs?.[0]?.data).toEqual({ from: `${location.origin}/search`, to: `${location.origin}/a/1` });
    expect(out.breadcrumbs?.[1]?.data).toBeUndefined();
  });

  it('tắt trong Cài đặt → không gửi và nhớ trên máy', () => {
    setErrorReports(false);
    expect(localStorage.getItem('rivo.errorReports')).toBe('off');
    expect(scrubEvent({ type: undefined } as ErrorEvent)).toBeNull();
    setErrorReports(true);
    expect(localStorage.getItem('rivo.errorReports')).toBeNull();
  });
  it('cả domain mới và domain cũ đều là production', () => {
    expect(environmentFor('rss-reader.mndev.io')).toBe('production');
    expect(environmentFor('rivo.mndev.io')).toBe('production');
    expect(environmentFor('localhost')).toBe('development');
    expect(environmentFor('rivo-preview.mndev.io')).toBe('preview');
  });
});
