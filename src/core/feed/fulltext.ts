import type { Db } from '../db/db';
import type { Article, Feed } from '../db/schema';
import * as repo from '../db/repo';
import { fetchDoc } from './fetcher';
import { htmlToText, sanitizeHtml } from './sanitize';

// Tải toàn bài (ADR-017): feed chỉ có tóm tắt → tải trang gốc (qua proxy), tách phần nội dung bằng
// Mozilla Readability, làm sạch bằng DOMPurify rồi lưu trên máy. Không chạy script của trang (DOMParser).
// Readability (~13 KB gzip) chỉ tải khi cần.

export type FullTextError = 'offline' | 'network' | 'not-article' | 'no-url';

export class FullTextFailure extends Error {
  constructor(readonly code: FullTextError) {
    super(code);
  }
}

/** Ít hơn số ký tự này thì coi như không tách được bài (trang lỗi, trang đăng nhập, paywall). */
const MIN_TEXT = 200;
/** Feed đã có nội dung dài hơn tóm tắt này thì không cần tải toàn bài. */
const SUMMARY_ONLY = 600;

/**
 * Văn bản là dữ liệu nhị phân bị đọc như chữ (vd. trang nén gzip mà proxy cũ không giải nén): đầy ký tự U+FFFD.
 * Văn bản thật hầu như không có ký tự này.
 */
export function looksGarbled(text: string): boolean {
  const bad = text.match(/\uFFFD/g)?.length ?? 0;
  return bad >= 10 && bad / Math.max(1, text.length) > 0.01;
}

/** Toàn bài dùng được; bản đã lưu bị hỏng (tải trước bản sửa proxy) thì coi như chưa có để tải lại. */
export function usableFullHtml(a: Pick<Article, 'fullHtml'>): string | undefined {
  return a.fullHtml && !looksGarbled(a.fullHtml) ? a.fullHtml : undefined;
}

/** Bài chỉ có tóm tắt (feed không gửi nội dung đầy đủ) và có link gốc. */
export function needsFullText(a: Pick<Article, 'contentHtml' | 'url' | 'media' | 'fullHtml'>): boolean {
  if (usableFullHtml(a) || !a.url || a.media) return false;
  return htmlToText(a.contentHtml).length < SUMMARY_ONLY;
}

/** Tách nội dung chính của một trang HTML. Trả về HTML đã sanitize, hoặc undefined nếu không phải trang bài viết. */
export async function extractArticle(html: string, pageUrl: string): Promise<string | undefined> {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  absolutizeUrls(doc, pageUrl);
  narrowToArticleBody(doc);
  const { Readability } = await import('@mozilla/readability');
  const parsed = new Readability(doc, { charThreshold: 300 }).parse();
  if (!parsed?.content || (parsed.textContent ?? '').trim().length < MIN_TEXT || looksGarbled(parsed.textContent ?? '')) return undefined;
  const clean = sanitizeHtml(parsed.content, pageUrl);
  return htmlToText(clean).length >= MIN_TEXT ? clean : undefined;
}

const URL_ATTRS = ['href', 'src', 'poster'] as const;

/**
 * Đổi URL tương đối (ảnh, link) thành tuyệt đối theo trang gốc. Không dựa vào <base>: tài liệu của DOMParser
 * trong Chrome tính URL theo địa chỉ của app. Trang có <base href> riêng thì theo nó.
 */
function absolutizeUrls(doc: Document, pageUrl: string): void {
  let base = pageUrl;
  try {
    const own = doc.querySelector('base[href]')?.getAttribute('href');
    if (own) base = new URL(own, pageUrl).href;
  } catch {
    // <base> hỏng: dùng URL trang.
  }
  const abs = (v: string) => {
    try {
      return new URL(v.trim(), base).href;
    } catch {
      return undefined;
    }
  };
  for (const attr of URL_ATTRS) {
    for (const el of doc.querySelectorAll(`[${attr}]`)) {
      const v = el.getAttribute(attr)!;
      if (v.startsWith('#') || /^(data|javascript|mailto):/i.test(v.trim())) continue;
      const u = abs(v);
      if (u) el.setAttribute(attr, u);
      else el.removeAttribute(attr);
    }
  }
  for (const el of doc.querySelectorAll('[srcset]')) {
    const parts = el.getAttribute('srcset')!.split(',').map((c) => {
      const [u = '', ...rest] = c.trim().split(/\s+/);
      const a = abs(u);
      return a ? [a, ...rest].join(' ') : '';
    });
    el.setAttribute('srcset', parts.filter(Boolean).join(', '));
  }
}

/**
 * Trang đánh dấu thân bài bằng schema.org (itemprop="articleBody", nhiều báo Việt và WordPress dùng): chỉ giữ
 * đoạn mở đầu (sapo) + thân bài để Readability không lẫn tên tác giả, hộp bình luận, đăng ký nhận tin…
 */
function narrowToArticleBody(doc: Document): void {
  const bodies = doc.querySelectorAll('[itemprop="articleBody"]');
  const body = bodies.length === 1 ? bodies[0]! : undefined;
  if (!body || (body.textContent ?? '').trim().length < MIN_TEXT) return;
  const lead = doc.querySelector('[itemprop="description"]:not(meta), .detail-sapo, .sapo, .description');
  const keep = doc.createElement('article');
  if (lead && !body.contains(lead) && !lead.contains(body)) keep.append(lead);
  keep.append(...body.childNodes);
  doc.body.replaceChildren(keep);
}

export interface FullTextDeps {
  db: Db;
  proxyUrl?: string;
  fetchImpl?: typeof fetch;
}

/** Tải, tách và lưu toàn bài. Ném FullTextFailure khi không làm được. */
export async function loadFullText(deps: FullTextDeps, article: Article): Promise<Article> {
  if (!article.url) throw new FullTextFailure('no-url');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new FullTextFailure('offline');
  let body: string;
  let finalUrl: string;
  try {
    // Trang báo hầu như không gửi CORS: đi thẳng qua proxy để khỏi tốn một request hỏng.
    const doc = await fetchDoc(article.url, { viaProxy: !!deps.proxyUrl, proxyUrl: deps.proxyUrl, fetchImpl: deps.fetchImpl });
    body = doc.body;
    finalUrl = doc.finalUrl;
  } catch {
    throw new FullTextFailure('network');
  }
  const html = await extractArticle(body, finalUrl);
  if (!html) throw new FullTextFailure('not-article');
  return (await repo.setFullText(deps.db, article.id, html)) ?? { ...article, fullHtml: html };
}

/** Mạng di động hoặc bật tiết kiệm dữ liệu: không tải trước. */
function meteredConnection(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection;
  return !!c && (c.saveData === true || c.type === 'cellular');
}

/** Tối đa số bài tải trước mỗi lần làm mới (proxy giới hạn 60 request/phút/IP). */
export const PREFETCH_LIMIT = 20;

/**
 * Tải sẵn toàn bài cho các nguồn bật 'prefetch' để đọc offline: bài mới nhất chưa có toàn bài,
 * lần lượt từng bài, bỏ qua bài lỗi. Trả về số bài đã tải.
 */
export async function prefetchFullText(deps: FullTextDeps, feeds: Feed[], limit = PREFETCH_LIMIT): Promise<number> {
  const ids = new Set(feeds.filter((f) => f.fullText === 'prefetch' && !f.deletedAt).map((f) => f.id));
  if (!ids.size || meteredConnection()) return 0;
  const candidates: Article[] = [];
  for (const feedId of ids) candidates.push(...(await repo.listArticles(deps.db, { feedId, limit })).filter(needsFullText));
  candidates.sort((a, b) => b.publishedAt - a.publishedAt);
  let done = 0;
  for (const a of candidates.slice(0, limit)) {
    try {
      await loadFullText(deps, a);
      done++;
    } catch (e) {
      if (e instanceof FullTextFailure && e.code === 'offline') break;
    }
  }
  return done;
}
