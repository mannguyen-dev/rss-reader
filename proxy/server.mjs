// Rivo CORS proxy — tải feed hộ trình duyệt khi máy chủ feed không bật CORS (ADR-004).
// Chỉ dùng thư viện chuẩn của Node. Biện pháp chính (docs/ARCHITECTURE.md, Security):
// - Chỉ nhận request từ Origin trong PROXY_ALLOWED_ORIGINS, có rate limit theo IP.
// - Chặn SSRF: chỉ http/https cổng 80/443; phân giải DNS rồi chặn IP nội bộ, và kết nối đúng IP đã kiểm tra
//   (không phân giải lại → không bị DNS rebinding); kiểm tra lại sau mỗi redirect.
// - Giới hạn 25 MB (feed podcast thường 10–20 MB), 20 giây, chỉ nhận loại nội dung của feed/trang web; không chuyển tiếp cookie.
// - Không log URL đầy đủ (quyền riêng tư: danh sách nguồn của người dùng).
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const MAX_BYTES = 25 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const CONTENT_TYPES = /xml|rss|atom|json|html|text\/plain/i;
const USER_AGENT = 'RivoFeedProxy/0.1 (+https://github.com/mannguyen-dev/rss-reader)';

// ---------- Chặn IP nội bộ ----------

const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
]) blocked.addSubnet(addr, prefix, 'ipv4');
for (const [addr, prefix] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2001:db8::', 32],
  ['100::', 64], ['2001::', 32], ['2002::', 16]
]) blocked.addSubnet(addr, prefix, 'ipv6');

/** IPv4 nằm trong IPv6 (::ffff:a.b.c.d, ::ffff:7f00:1, NAT64 64:ff9b::/96) → trả về IPv4 để kiểm tra. */
function embeddedV4(ip) {
  const m = /^(?:::ffff:|64:ff9b::)(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/i.exec(ip);
  if (!m) return undefined;
  if (m[1]) return m[1];
  const hi = parseInt(m[2], 16);
  const lo = parseInt(m[3], 16);
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.');
}

export function isPrivateIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) return blocked.check(ip, 'ipv4');
  if (family === 6) {
    const v4 = embeddedV4(ip);
    return v4 ? blocked.check(v4, 'ipv4') : blocked.check(ip, 'ipv6');
  }
  return true; // không phải IP hợp lệ → coi như không an toàn
}

/** Kiểm tra URL đích: trả về URL hoặc mã lỗi. */
export function validateTarget(raw, { allowAnyPort = false } = {}) {
  if (typeof raw !== 'string' || !raw || raw.length > 2048) return { error: 'bad-url' };
  let u;
  try {
    u = new URL(raw);
  } catch {
    return { error: 'bad-url' };
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: 'bad-url' };
  if (u.username || u.password) return { error: 'bad-url' };
  if (!allowAnyPort && u.port && u.port !== '80' && u.port !== '443') return { error: 'blocked' };
  u.hash = '';
  return { url: u };
}

class ProxyError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** lookup cho http.request: phân giải rồi từ chối nếu có địa chỉ nội bộ. Hỗ trợ cả dạng all:true (autoSelectFamily). */
function makeSafeLookup(allowPrivate, resolver = dns.lookup) {
  return (hostname, options, callback) => {
    resolver(hostname, { all: true, verbatim: true }, (err, addresses) => {
      if (err) return callback(err);
      const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: net.isIP(addresses) }];
      if (!list.length || (!allowPrivate && list.some((a) => isPrivateIp(a.address)))) {
        return callback(new ProxyError('blocked', 403));
      }
      if (options && options.all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

// ---------- Tải từ máy chủ feed ----------

function requestOnce(u, { lookup, headers, signal }) {
  return new Promise((resolve, reject) => {
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && lookup.blockLiteral(u.hostname.replace(/^\[|\]$/g, ''))) {
      return reject(new ProxyError('blocked', 403));
    }
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(u, { lookup, headers, signal, agent: false }, resolve);
    req.on('error', reject);
  });
}

async function readCapped(res) {
  const declared = Number(res.headers['content-length'] ?? 0);
  if (declared > MAX_BYTES) {
    res.destroy();
    throw new ProxyError('too-large', 413);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of res) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      res.destroy();
      throw new ProxyError('too-large', 413);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// ---------- Giải nén ----------

/**
 * Giải nén thân phản hồi theo Content-Encoding. Proxy xin `identity` nhưng một số máy chủ (vd. IIS của vneconomy.vn)
 * vẫn nén gzip; trước đây body nén bị chuyển nguyên mà mất header → trình duyệt hiện ký tự rác.
 * Giới hạn kích thước SAU giải nén (chống bom nén). Không có header mà body bắt đầu bằng mã gzip (1f 8b) → cũng giải nén.
 */
export function decodeBody(body, encodingHeader) {
  const opts = { maxOutputLength: MAX_BYTES };
  let codings = String(encodingHeader ?? '').toLowerCase().split(',').map((s) => s.trim()).filter((s) => s && s !== 'identity');
  if (!codings.length && body.length > 2 && body[0] === 0x1f && body[1] === 0x8b) codings = ['gzip'];
  let out = body;
  try {
    // Nhiều lớp nén: lớp áp dụng sau cùng đứng cuối danh sách → gỡ từ cuối.
    for (const c of codings.reverse()) {
      if (c === 'gzip' || c === 'x-gzip') out = zlib.gunzipSync(out, opts);
      else if (c === 'br') out = zlib.brotliDecompressSync(out, opts);
      else if (c === 'deflate') {
        try {
          out = zlib.inflateSync(out, opts);
        } catch (e) {
          if (e?.code === 'ERR_BUFFER_TOO_LARGE') throw e;
          out = zlib.inflateRawSync(out, opts); // nhiều máy chủ gửi deflate thô, không có header zlib
        }
      } else if (c === 'zstd' && typeof zlib.zstdDecompressSync === 'function') out = zlib.zstdDecompressSync(out, opts);
      else throw new ProxyError('encoding', 502);
    }
  } catch (e) {
    if (e instanceof ProxyError) throw e;
    throw e?.code === 'ERR_BUFFER_TOO_LARGE' ? new ProxyError('too-large', 413) : new ProxyError('encoding', 502);
  }
  return out;
}

async function fetchUpstream(start, { lookup, conditional, timeoutMs, allowAnyPort }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let u = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const headers = {
      'user-agent': USER_AGENT,
      accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.8, */*;q=0.5',
      'accept-encoding': 'identity',
      ...conditional
    };
    let res;
    try {
      res = await requestOnce(u, { lookup, headers, signal });
    } catch (e) {
      if (e instanceof ProxyError) throw e;
      if (signal.aborted) throw new ProxyError('timeout', 504);
      throw new ProxyError('upstream', 502);
    }
    const status = res.statusCode ?? 502;
    if (status >= 300 && status < 400 && status !== 304 && res.headers.location) {
      res.resume();
      const next = validateTarget(new URL(res.headers.location, u).href, { allowAnyPort });
      if (next.error) throw new ProxyError(next.error, next.error === 'blocked' ? 403 : 502);
      u = next.url;
      continue;
    }
    try {
      const body = status === 304 ? Buffer.alloc(0) : decodeBody(await readCapped(res), res.headers['content-encoding']);
      return { status, headers: res.headers, body, finalUrl: u.href };
    } catch (e) {
      if (e instanceof ProxyError) throw e;
      throw new ProxyError(signal.aborted ? 'timeout' : 'upstream', signal.aborted ? 504 : 502);
    }
  }
  throw new ProxyError('upstream', 502);
}

// ---------- Rate limit ----------

/**
 * IP người gọi để giới hạn tần suất. Sau Cloudflare: `CF-Connecting-IP` (Cloudflare luôn ghi đè).
 * Không có thì lấy mục CUỐI của X-Forwarded-For (do proxy gần nhất thêm); mục đầu do client tự đặt được.
 */
export function clientIp(req, trustProxy) {
  if (trustProxy) {
    const cf = String(req.headers['cf-connecting-ip'] ?? '').trim();
    if (cf && net.isIP(cf)) return cf;
    const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter((s) => net.isIP(s));
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter(limit, windowMs = 60_000, now = Date.now) {
  const hits = new Map();
  return (key) => {
    const t = now();
    const entry = hits.get(key);
    if (!entry || t - entry.start >= windowMs) {
      hits.set(key, { start: t, count: 1 });
      if (hits.size > 10_000) for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k);
      return true;
    }
    entry.count++;
    return entry.count <= limit;
  };
}

// ---------- HTTP server ----------

/**
 * @param {{ allowedOrigins: string[], rateLimit?: number, timeoutMs?: number, trustProxy?: boolean,
 *           allowPrivate?: boolean, resolver?: typeof dns.lookup, log?: (line: string) => void }} opts
 * allowPrivate chỉ dành cho test (máy chủ feed giả chạy ở 127.0.0.1).
 */
export function createProxy(opts) {
  const allowed = new Set(opts.allowedOrigins);
  const allowPrivate = !!opts.allowPrivate;
  const lookup = makeSafeLookup(allowPrivate, opts.resolver);
  lookup.blockLiteral = (ip) => !allowPrivate && isPrivateIp(ip);
  const rateOk = createRateLimiter(opts.rateLimit ?? 60);
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const log = opts.log ?? (() => {});

  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://proxy.local');
    const origin = req.headers.origin;
    const send = (status, headers = {}, body = '') => {
      res.writeHead(status, {
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
        'referrer-policy': 'no-referrer',
        'strict-transport-security': 'max-age=31536000',
        ...(origin && allowed.has(origin) ? {
          'access-control-allow-origin': origin,
          'access-control-expose-headers': 'X-Rivo-Error, X-Final-Url, ETag, Last-Modified',
          vary: 'Origin'
        } : {}),
        ...headers
      });
      res.end(body);
    };
    const fail = (status, code) => send(status, { 'x-rivo-error': code, 'content-type': 'application/json', 'cache-control': 'no-store' }, JSON.stringify({ error: code }));

    if (url.pathname === '/health') return send(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }, '{"ok":true}');
    if (url.pathname !== '/fetch') return fail(404, 'not-found');
    if (!origin || !allowed.has(origin)) return fail(403, 'origin');
    if (req.method === 'OPTIONS') {
      return send(204, {
        'access-control-allow-methods': 'GET',
        'access-control-allow-headers': 'If-None-Match, If-Modified-Since',
        'access-control-max-age': '600'
      });
    }
    if (req.method !== 'GET') return fail(405, 'method');

    if (!rateOk(clientIp(req, opts.trustProxy))) return fail(429, 'rate');

    const target = validateTarget(url.searchParams.get('url'), { allowAnyPort: allowPrivate });
    if (target.error) return fail(target.error === 'blocked' ? 403 : 400, target.error);

    const conditional = {};
    if (req.headers['if-none-match']) conditional['if-none-match'] = req.headers['if-none-match'];
    if (req.headers['if-modified-since']) conditional['if-modified-since'] = req.headers['if-modified-since'];

    const started = Date.now();
    try {
      const up = await fetchUpstream(target.url, { lookup, conditional, timeoutMs, allowAnyPort: allowPrivate });
      const type = String(up.headers['content-type'] ?? '');
      if (up.status < 300 && type && !CONTENT_TYPES.test(type)) return fail(415, 'type');
      const pass = { 'cache-control': 'no-cache', 'x-final-url': up.finalUrl };
      if (type) pass['content-type'] = type;
      if (up.headers.etag) pass.etag = up.headers.etag;
      if (up.headers['last-modified']) pass['last-modified'] = up.headers['last-modified'];
      log(`fetch ${target.url.hostname} ${up.status} ${Date.now() - started}ms`);
      // Lỗi của máy chủ feed (404, 500…) chuyển nguyên status, không kèm X-Rivo-Error.
      return send(up.status, pass, up.status === 304 ? '' : up.body);
    } catch (e) {
      const code = e instanceof ProxyError ? e.code : 'upstream';
      const status = e instanceof ProxyError ? e.status : 502;
      log(`fetch ${target.url.hostname} error ${code}`);
      return fail(status, code);
    }
  });
}

// ---------- Chạy trực tiếp: node proxy/server.mjs ----------

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const allowedOrigins = (process.env.PROXY_ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowedOrigins.length) {
    console.error('PROXY_ALLOWED_ORIGINS chưa đặt (vd https://rivo.example.com)');
    process.exit(1);
  }
  const port = Number(process.env.PROXY_PORT ?? 8080);
  const server = createProxy({
    allowedOrigins,
    rateLimit: Number(process.env.PROXY_RATE_LIMIT ?? 60),
    trustProxy: process.env.TRUST_PROXY === 'true',
    log: (line) => console.log(line)
  });
  server.listen(port, () => console.log(`rivo-proxy listening on :${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
