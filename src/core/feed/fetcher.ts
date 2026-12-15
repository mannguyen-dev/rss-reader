import type { FeedErrorCode } from '../db/schema';

// Tải feed: gọi trực tiếp trước; lỗi mạng/CORS thì gọi qua proxy (ADR-004).
// Không tự gửi If-None-Match: header đó khiến trình duyệt gửi preflight CORS mà nhiều máy chủ feed không trả lời.
// Thay vào đó dùng cache: 'no-cache' để trình duyệt tự gửi request có điều kiện bằng HTTP cache của nó.

export const MAX_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

export class FeedFetchError extends Error {
  constructor(readonly code: FeedErrorCode, readonly status?: number) {
    super(status ? `${code}:${status}` : code);
  }
}

export interface FetchedDoc {
  body: string;
  contentType: string;
  /** URL cuối cùng sau redirect (khi biết). */
  finalUrl: string;
  viaProxy: boolean;
}

export interface FetchOptions {
  viaProxy?: boolean;
  proxyUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Lỗi trình duyệt báo khi bị chặn CORS hoặc mất mạng đều là TypeError; không phân biệt được. */
function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError;
}

function isTimeout(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
}

function statusError(status: number): FeedFetchError {
  if (status === 404 || status === 410) return new FeedFetchError('gone', status);
  // Reddit, YouTube… hay chặn hoặc giới hạn truy cập tự động từ máy chủ: báo riêng để người dùng biết nên thử lại sau.
  if (status === 403 || status === 429) return new FeedFetchError('blocked', status);
  return new FeedFetchError('http', status);
}

async function readBody(res: Response): Promise<string> {
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) throw new FeedFetchError('too-large');
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new FeedFetchError('too-large');
  return decodeBody(buf, res.headers.get('content-type') ?? '');
}

/**
 * Giải mã theo bảng mã của tài liệu (Response.text() luôn coi là UTF-8): charset trong Content-Type,
 * rồi <meta charset> / <?xml encoding> ở đầu tệp, mặc định UTF-8. Nhãn lạ thì dùng UTF-8.
 */
export function decodeBody(buf: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(buf.subarray(0, 2048));
  const label =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
    /<\?xml[^>]+encoding=["']([\w-]+)/i.exec(head)?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(label).decode(buf);
  } catch {
    return new TextDecoder().decode(buf);
  }
}

const PROXY_ERRORS: Record<string, FeedErrorCode> = {
  timeout: 'timeout', 'too-large': 'too-large', type: 'not-feed', upstream: 'network'
};

async function viaProxy(url: string, opts: FetchOptions, f: typeof fetch): Promise<FetchedDoc> {
  const endpoint = `${opts.proxyUrl!.replace(/\/+$/, '')}/fetch?url=${encodeURIComponent(url)}`;
  let res: Response;
  try {
    res = await f(endpoint, {
      cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS)
    });
  } catch (e) {
    throw new FeedFetchError(isTimeout(e) ? 'timeout' : 'network');
  }
  // Proxy đánh dấu lỗi của chính nó bằng X-Rivo-Error; không có header thì status là của máy chủ feed.
  const proxyError = res.headers.get('x-rivo-error');
  if (proxyError) throw new FeedFetchError(PROXY_ERRORS[proxyError] ?? 'proxy', res.status);
  if (!res.ok) throw statusError(res.status);
  return {
    body: await readBody(res),
    contentType: res.headers.get('content-type') ?? '',
    finalUrl: res.headers.get('x-final-url') ?? url,
    viaProxy: true
  };
}

export async function fetchDoc(url: string, opts: FetchOptions = {}): Promise<FetchedDoc> {
  const f = opts.fetchImpl ?? fetch;
  const canProxy = !!opts.proxyUrl;
  if (opts.viaProxy && canProxy) return viaProxy(url, opts, f);

  let res: Response;
  try {
    res = await f(url, {
      cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'follow',
      signal: AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS)
    });
  } catch (e) {
    if (isTimeout(e)) throw new FeedFetchError('timeout');
    if (isNetworkError(e) && canProxy && navigator.onLine !== false) return viaProxy(url, opts, f);
    throw new FeedFetchError('network');
  }
  if (!res.ok) throw statusError(res.status);
  return {
    body: await readBody(res),
    contentType: res.headers.get('content-type') ?? '',
    finalUrl: res.url || url,
    viaProxy: false
  };
}
