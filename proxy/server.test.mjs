import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { clientIp, createProxy, createRateLimiter, isPrivateIp, validateTarget, MAX_BYTES } from './server.mjs';

const ORIGIN = 'https://rivo.example.com';
const RSS = '<?xml version="1.0"?><rss><channel><title>t</title></channel></rss>';
const HTML_VI = '<html><head><meta charset="utf-8"></head><body><p>Những lưu ý với cổ phiếu HNX chuyển sàn sang HOSE</p></body></html>';

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

describe('isPrivateIp', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe', '64:ff9b::a00:1', 'not-an-ip']) {
    test(`chặn ${ip}`, () => assert.equal(isPrivateIp(ip), true));
  }
  for (const ip of ['1.1.1.1', '93.184.216.34', '2606:4700:4700::1111', '::ffff:8.8.8.8']) {
    test(`cho qua ${ip}`, () => assert.equal(isPrivateIp(ip), false));
  }
});

describe('validateTarget', () => {
  test('chỉ http/https, không mật khẩu, chỉ cổng 80/443', () => {
    assert.equal(validateTarget('https://a.com/feed').url.href, 'https://a.com/feed');
    assert.equal(validateTarget('file:///etc/passwd').error, 'bad-url');
    assert.equal(validateTarget('gopher://a.com').error, 'bad-url');
    assert.equal(validateTarget('https://u:p@a.com').error, 'bad-url');
    assert.equal(validateTarget('http://a.com:6379/').error, 'blocked');
    assert.equal(validateTarget('https://a.com:443/').url.port, '');
    assert.equal(validateTarget('').error, 'bad-url');
    assert.equal(validateTarget('https://a.com/' + 'x'.repeat(3000)).error, 'bad-url');
  });
});

describe('createRateLimiter', () => {
  test('giới hạn theo cửa sổ thời gian', () => {
    let t = 0;
    const ok = createRateLimiter(2, 1000, () => t);
    assert.deepEqual([ok('a'), ok('a'), ok('a'), ok('b')], [true, true, false, true]);
    t = 1000;
    assert.equal(ok('a'), true);
  });
});

describe('proxy HTTP', () => {
  let upstream, upstreamPort, proxy, proxyPort, strict, strictPort;
  const logs = [];
  const target = (path) => `http://127.0.0.1:${upstreamPort}${path}`;
  const get = (port, path, headers = { origin: ORIGIN }) =>
    fetch(`http://127.0.0.1:${port}${path}`, { headers });
  const via = (path, headers) => get(proxyPort, `/fetch?url=${encodeURIComponent(target(path))}`, headers);

  before(async () => {
    upstream = http.createServer((req, res) => {
      const routes = {
        '/feed': () => { res.writeHead(200, { 'content-type': 'application/rss+xml', etag: '"v1"', 'set-cookie': 'a=b' }); res.end(RSS); },
        '/etag': () => {
          if (req.headers['if-none-match'] === '"v1"') { res.writeHead(304, { etag: '"v1"' }); return res.end(); }
          res.writeHead(200, { 'content-type': 'application/xml', etag: '"v1"' }); res.end(RSS);
        },
        '/redirect': () => { res.writeHead(301, { location: '/feed' }); res.end(); },
        '/loop': () => { res.writeHead(302, { location: '/loop' }); res.end(); },
        '/to-file': () => { res.writeHead(302, { location: 'file:///etc/passwd' }); res.end(); },
        '/image': () => { res.writeHead(200, { 'content-type': 'image/png' }); res.end('png'); },
        '/big': () => { res.writeHead(200, { 'content-type': 'application/xml' }); res.end(Buffer.alloc(MAX_BYTES + 10, 'a')); },
        '/slow': () => { res.writeHead(200, { 'content-type': 'application/xml' }); res.write('<rss>'); },
        '/missing': () => { res.writeHead(404, { 'content-type': 'text/html' }); res.end('nope'); },
        '/gzip': () => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(HTML_VI)); },
        '/gzip-noheader': () => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(zlib.gzipSync(HTML_VI)); },
        '/br': () => { res.writeHead(200, { 'content-type': 'application/rss+xml', 'content-encoding': 'br' }); res.end(zlib.brotliCompressSync(RSS)); },
        '/deflate-raw': () => { res.writeHead(200, { 'content-type': 'application/xml', 'content-encoding': 'deflate' }); res.end(zlib.deflateRawSync(RSS)); },
        '/bomb': () => { res.writeHead(200, { 'content-type': 'application/xml', 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(Buffer.alloc(MAX_BYTES + 10, 'a'))); },
        '/weird': () => { res.writeHead(200, { 'content-type': 'application/xml', 'content-encoding': 'compress' }); res.end('xx'); },
        '/cookie': () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ cookie: req.headers.cookie ?? null, ua: req.headers['user-agent'] })); }
      };
      (routes[req.url] ?? routes['/missing'])();
    });
    upstreamPort = await listen(upstream);
    proxy = createProxy({ allowedOrigins: [ORIGIN], allowPrivate: true, timeoutMs: 300, rateLimit: 1000, log: (l) => logs.push(l) });
    proxyPort = await listen(proxy);
    strict = createProxy({ allowedOrigins: [ORIGIN], rateLimit: 1000 });
    strictPort = await listen(strict);
  });
  after(() => {
    upstream.closeAllConnections();
    for (const s of [upstream, proxy, strict]) s.close();
  });

  test('health', async () => {
    const r = await get(proxyPort, '/health', {});
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  });

  test('tải feed, có CORS cho Origin hợp lệ, không chuyển cookie, log không có URL đầy đủ', async () => {
    const r = await via('/feed');
    assert.equal(r.status, 200);
    assert.equal(await r.text(), RSS);
    assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
    assert.equal(r.headers.get('etag'), '"v1"');
    assert.equal(r.headers.get('set-cookie'), null);
    assert.match(r.headers.get('content-security-policy'), /sandbox/);
    assert.ok(logs.every((l) => !l.includes('/feed')));
  });

  test('máy chủ nén dù đã xin identity (gzip, br, deflate thô, gzip không header) → trả nội dung đã giải nén', async () => {
    for (const [path, want] of [['/gzip', HTML_VI], ['/gzip-noheader', HTML_VI], ['/br', RSS], ['/deflate-raw', RSS]]) {
      const r = await via(path);
      assert.equal(r.status, 200, path);
      assert.equal(r.headers.get('content-encoding'), null, path);
      assert.equal(await r.text(), want, path);
    }
  });

  test('bom nén → 413 too-large; kiểu nén không hỗ trợ → 502 encoding', async () => {
    const bomb = await via('/bomb');
    assert.equal(bomb.status, 413);
    assert.equal(bomb.headers.get('x-rivo-error'), 'too-large');
    const weird = await via('/weird');
    assert.equal(weird.status, 502);
    assert.equal(weird.headers.get('x-rivo-error'), 'encoding');
  });

  test('không gửi cookie lên máy chủ feed', async () => {
    const r = await via('/cookie', { origin: ORIGIN, cookie: 'session=secret' });
    const body = await r.json();
    assert.equal(body.cookie, null);
    assert.match(body.ua, /RivoFeedProxy/);
  });

  test('Origin lạ hoặc thiếu → 403 origin', async () => {
    for (const headers of [{}, { origin: 'https://evil.example.com' }]) {
      const r = await via('/feed', headers);
      assert.equal(r.status, 403);
      assert.equal(r.headers.get('x-rivo-error'), 'origin');
      assert.equal(r.headers.get('access-control-allow-origin'), null);
    }
  });

  test('preflight OPTIONS', async () => {
    const r = await fetch(`http://127.0.0.1:${proxyPort}/fetch?url=x`, { method: 'OPTIONS', headers: { origin: ORIGIN } });
    assert.equal(r.status, 204);
    assert.match(r.headers.get('access-control-allow-headers'), /If-None-Match/);
  });

  test('chuyển tiếp request có điều kiện → 304', async () => {
    const r = await via('/etag', { origin: ORIGIN, 'if-none-match': '"v1"' });
    assert.equal(r.status, 304);
  });

  test('theo redirect, báo URL cuối; chặn redirect vòng lặp và sang file:', async () => {
    const r = await via('/redirect');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-final-url'), target('/feed'));
    assert.equal((await via('/loop')).headers.get('x-rivo-error'), 'upstream');
    assert.equal((await via('/to-file')).headers.get('x-rivo-error'), 'bad-url');
  });

  test('chặn loại nội dung lạ, quá giới hạn dung lượng, quá thời gian', async () => {
    assert.equal((await via('/image')).headers.get('x-rivo-error'), 'type');
    const big = await via('/big');
    assert.equal(big.status, 413);
    assert.equal(big.headers.get('x-rivo-error'), 'too-large');
    const slow = await via('/slow');
    assert.equal(slow.status, 504);
    assert.equal(slow.headers.get('x-rivo-error'), 'timeout');
  });

  test('lỗi của máy chủ feed giữ nguyên status, không gắn X-Rivo-Error', async () => {
    const r = await via('/missing');
    assert.equal(r.status, 404);
    assert.equal(r.headers.get('x-rivo-error'), null);
  });

  test('URL hỏng → 400', async () => {
    const r = await get(proxyPort, '/fetch?url=javascript:alert(1)');
    assert.equal(r.status, 400);
    assert.equal(r.headers.get('x-rivo-error'), 'bad-url');
  });

  test('SSRF: chế độ thật chặn IP nội bộ, localhost, cổng lạ, metadata cloud', async () => {
    for (const u of ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://169.254.169.254/latest/meta-data/',
      'http://[::ffff:127.0.0.1]/', `http://example.com:${upstreamPort}/`]) {
      const r = await get(strictPort, `/fetch?url=${encodeURIComponent(u)}`);
      assert.equal(r.status, 403, u);
      assert.equal(r.headers.get('x-rivo-error'), 'blocked', u);
    }
  });

  test('rate limit theo IP → 429', async () => {
    const limited = createProxy({ allowedOrigins: [ORIGIN], rateLimit: 2 });
    const port = await listen(limited);
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await get(port, '/fetch?url=bad')).status);
    limited.close();
    assert.deepEqual(statuses, [400, 400, 429]);
  });
});

describe('clientIp', () => {
  const req = (headers) => ({ headers, socket: { remoteAddress: '10.0.0.5' } });
  test('ưu tiên CF-Connecting-IP, rồi mục cuối X-Forwarded-For; không tin header khi tắt trustProxy', () => {
    assert.equal(clientIp(req({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1, 198.51.100.2' }), true), '203.0.113.7');
    // Mục đầu do client tự đặt: không được dùng (giả IP để né rate limit).
    assert.equal(clientIp(req({ 'x-forwarded-for': '1.1.1.1, 198.51.100.2' }), true), '198.51.100.2');
    assert.equal(clientIp(req({ 'cf-connecting-ip': 'not-an-ip', 'x-forwarded-for': 'junk' }), true), '10.0.0.5');
    assert.equal(clientIp(req({ 'cf-connecting-ip': '203.0.113.7' }), false), '10.0.0.5');
  });
});
