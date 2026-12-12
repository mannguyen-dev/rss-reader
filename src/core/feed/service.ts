import type { Db } from '../db/db';
import type { Feed, FeedErrorCode } from '../db/schema';
import * as repo from '../db/repo';
import { commonFeedUrls, discoverFeedLinks, type FeedLink } from './discover';
import { fetchDoc, FeedFetchError, type FetchedDoc } from './fetcher';
import { toArticles } from './normalize';
import { FeedParseError, looksLikeHtml, parseFeed, type ParsedFeed } from './parse';
import { detectPlatform, matchPlatform, normalizeUserUrl, type PlatformMatch } from './platforms';
import { htmlToText } from './sanitize';
import type { OpmlEntry } from './opml';

// Luồng thêm nguồn và làm mới nguồn. UI (S4, S5) gọi các hàm này qua store của feature.

export interface FeedDeps {
  db: Db;
  proxyUrl?: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export type AddResult =
  | { type: 'added'; feed: Feed; newArticles: number }
  | { type: 'exists'; feed: Feed }
  | { type: 'choose'; candidates: FeedLink[] }
  | { type: 'error'; error: FeedErrorCode | 'invalid-url' | 'unsupported'; unsupported?: PlatformMatch['unsupported'] };

function errorCode(e: unknown): FeedErrorCode {
  if (e instanceof FeedFetchError) return e.code;
  if (e instanceof FeedParseError) return e.reason;
  return 'parse';
}

async function tryParse(doc: FetchedDoc): Promise<ParsedFeed | undefined> {
  if (looksLikeHtml(doc.body, doc.contentType)) return undefined;
  return parseFeed(doc.body, doc.contentType);
}

async function saveNewFeed(
  deps: FeedDeps, url: string, doc: FetchedDoc, parsed: ParsedFeed, folderId?: string
): Promise<AddResult> {
  const existing = await repo.findFeedByUrl(deps.db, url);
  if (existing) return { type: 'exists', feed: existing };
  const now = (deps.now ?? Date.now)();
  const platform = detectPlatform(url);
  const title = htmlToText(parsed.title, 200) || new URL(url).hostname;
  const feed = await repo.saveFeed(deps.db, {
    id: crypto.randomUUID(), url, title, kind: parsed.kind,
    ...(parsed.siteUrl ? { siteUrl: new URL(parsed.siteUrl, url).href } : {}),
    ...(parsed.iconUrl ? { iconUrl: new URL(parsed.iconUrl, url).href } : {}),
    ...(platform ? { platform } : {}),
    ...(folderId ? { folderId } : {}),
    errorCount: 0, viaProxy: doc.viaProxy, lastFetchedAt: now, lastOkAt: now, updatedAt: now
  });
  const newArticles = await repo.putArticles(deps.db, await toArticles(parsed, feed.id, url, now));
  return { type: 'added', feed, newArticles };
}

/**
 * Thêm nguồn từ chuỗi người dùng nhập (URL feed, trang web, hoặc trang nền tảng).
 * Trả về 'choose' khi trang có nhiều feed để người dùng chọn.
 */
export async function addFeedFromInput(deps: FeedDeps, input: string, folderId?: string): Promise<AddResult> {
  const norm = normalizeUserUrl(input);
  if (!norm.ok) return { type: 'error', error: 'invalid-url' };
  const match = matchPlatform(norm.url);
  if (match?.unsupported) return { type: 'error', error: 'unsupported', unsupported: match.unsupported };

  const target = match?.feedUrl ?? norm.url;
  const known = await repo.findFeedByUrl(deps.db, target);
  if (known) return { type: 'exists', feed: known };

  const opts = { proxyUrl: deps.proxyUrl, fetchImpl: deps.fetchImpl };
  try {
    const doc = await fetchDoc(target, opts);
    const parsed = await tryParse(doc);
    if (parsed) return await saveNewFeed(deps, target, doc, parsed, folderId);

    // Trang HTML: dò <link rel="alternate">.
    const links = discoverFeedLinks(doc.body, doc.finalUrl);
    if (links.length > 1) return { type: 'choose', candidates: links };
    const candidates = links.length ? links.map((l) => l.url) : commonFeedUrls(doc.finalUrl);
    for (const url of candidates) {
      try {
        const feedDoc = await fetchDoc(url, { ...opts, viaProxy: doc.viaProxy });
        const feed = await tryParse(feedDoc);
        if (feed) return await saveNewFeed(deps, url, feedDoc, feed, folderId);
      } catch (e) {
        // Link khai báo trong trang mà hỏng thì báo lỗi thật; đường dẫn đoán mò thì thử tiếp.
        if (links.length) throw e;
      }
    }
    return { type: 'error', error: 'not-feed' };
  } catch (e) {
    return { type: 'error', error: errorCode(e) };
  }
}

/** Thêm một feed cụ thể (sau khi người dùng chọn trong danh sách 'choose'). */
export async function addFeedUrl(deps: FeedDeps, url: string, folderId?: string): Promise<AddResult> {
  const known = await repo.findFeedByUrl(deps.db, url);
  if (known) return { type: 'exists', feed: known };
  try {
    const doc = await fetchDoc(url, { proxyUrl: deps.proxyUrl, fetchImpl: deps.fetchImpl });
    const parsed = await tryParse(doc);
    if (!parsed) return { type: 'error', error: 'not-feed' };
    return await saveNewFeed(deps, url, doc, parsed, folderId);
  } catch (e) {
    return { type: 'error', error: errorCode(e) };
  }
}

const HOUR = 3_600_000;

/** Lần thử lại tiếp theo khi nguồn lỗi: 1 giờ, 2, 4, … tối đa 24 giờ. */
export function nextRetryAt(feed: Pick<Feed, 'errorCount' | 'lastFetchedAt'>): number {
  if (!feed.errorCount || !feed.lastFetchedAt) return 0;
  return feed.lastFetchedAt + Math.min(24, 2 ** (feed.errorCount - 1)) * HOUR;
}

export type RefreshResult = { feedId: string; newArticles: number } | { feedId: string; error: FeedErrorCode };

export async function refreshFeed(deps: FeedDeps, feed: Feed): Promise<RefreshResult> {
  const now = (deps.now ?? Date.now)();
  try {
    const doc = await fetchDoc(feed.url, { viaProxy: feed.viaProxy, proxyUrl: deps.proxyUrl, fetchImpl: deps.fetchImpl });
    const parsed = await tryParse(doc);
    if (!parsed) throw new FeedParseError('not-feed');
    const newArticles = await repo.putArticles(deps.db, await toArticles(parsed, feed.id, feed.url, now));
    await repo.updateFeedStatus(deps.db, feed.id, {
      lastFetchedAt: now, lastOkAt: now, errorCount: 0, lastError: undefined, viaProxy: doc.viaProxy
    });
    return { feedId: feed.id, newArticles };
  } catch (e) {
    const error = errorCode(e);
    await repo.updateFeedStatus(deps.db, feed.id, { lastFetchedAt: now, errorCount: feed.errorCount + 1, lastError: error });
    return { feedId: feed.id, error };
  }
}

/** Làm mới mọi nguồn, tối đa 4 request song song; bỏ qua nguồn lỗi chưa tới giờ thử lại (trừ khi force). */
export async function refreshAll(deps: FeedDeps, opts: { force?: boolean; concurrency?: number } = {}): Promise<RefreshResult[]> {
  const now = (deps.now ?? Date.now)();
  const feeds = (await repo.listFeeds(deps.db)).filter((f) => opts.force || nextRetryAt(f) <= now);
  const results: RefreshResult[] = [];
  let next = 0;
  const worker = async () => {
    while (next < feeds.length) {
      const feed = feeds[next++]!;
      results.push(await refreshFeed(deps, feed));
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? 4, feeds.length) }, worker));
  return results;
}

/**
 * Nhập OPML: tạo thư mục theo tên (dùng lại thư mục trùng tên) và lưu nguồn chưa có.
 * Chưa tải feed ở đây; gọi refreshAll sau đó để lấy bài.
 */
export async function importOpml(deps: FeedDeps, entries: OpmlEntry[]): Promise<{ added: number; skipped: number }> {
  const now = (deps.now ?? Date.now)();
  const folders = new Map((await repo.listFolders(deps.db)).map((f) => [f.name.toLowerCase(), f.id]));
  let added = 0;
  for (const e of entries) {
    if (await repo.findFeedByUrl(deps.db, e.url)) continue;
    let folderId: string | undefined;
    if (e.folder) {
      folderId = folders.get(e.folder.toLowerCase());
      if (!folderId) {
        folderId = (await repo.saveFolder(deps.db, { name: e.folder })).id;
        folders.set(e.folder.toLowerCase(), folderId);
      }
    }
    const platform = detectPlatform(e.url);
    await repo.saveFeed(deps.db, {
      id: crypto.randomUUID(), url: e.url, title: e.title, kind: 'rss', errorCount: 0, viaProxy: false, updatedAt: now,
      ...(platform ? { platform } : {}), ...(folderId ? { folderId } : {})
    });
    added++;
  }
  return { added, skipped: entries.length - added };
}

/** Nguồn lỗi 404/410: dò lại trang chủ xem có địa chỉ feed mới không. */
export async function rediscover(deps: FeedDeps, feed: Feed): Promise<FeedLink | undefined> {
  const page = feed.siteUrl ?? new URL(feed.url).origin + '/';
  try {
    const doc = await fetchDoc(page, { viaProxy: feed.viaProxy, proxyUrl: deps.proxyUrl, fetchImpl: deps.fetchImpl });
    return discoverFeedLinks(doc.body, doc.finalUrl).find((l) => l.url !== feed.url);
  } catch {
    return undefined;
  }
}

/** Đổi địa chỉ nguồn (người dùng sửa URL hoặc dùng địa chỉ dò được) rồi tải lại ngay. */
export async function changeFeedUrl(deps: FeedDeps, feed: Feed, rawUrl: string): Promise<RefreshResult | { feedId: string; error: 'invalid-url' }> {
  const norm = normalizeUserUrl(rawUrl);
  if (!norm.ok) return { feedId: feed.id, error: 'invalid-url' };
  const platform = detectPlatform(norm.url);
  const next = await repo.saveFeed(deps.db, { ...feed, url: norm.url, errorCount: 0, ...(platform ? { platform } : {}) });
  return refreshFeed(deps, next);
}
