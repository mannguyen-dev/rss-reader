import type { FeedKind } from '../db/schema';
import { youtubeId } from './sanitize';

// Parse RSS 2.0, RSS 1.0 (RDF), Atom, JSON Feed thành cấu trúc chung.
// Kết quả CHƯA sanitize: HTML thô chỉ được đi tiếp vào normalize.ts (sanitize trước khi lưu).

export interface ParsedMedia {
  url: string;
  mime?: string;
  duration?: number;
}

export interface ParsedItem {
  guid?: string;
  url?: string;
  title?: string;
  author?: string;
  publishedAt?: number;
  /** HTML thô (chưa sanitize). */
  contentHtml?: string;
  summaryHtml?: string;
  media?: ParsedMedia;
  thumbUrl?: string;
  youtubeId?: string;
}

export interface ParsedFeed {
  kind: FeedKind;
  title: string;
  siteUrl?: string;
  iconUrl?: string;
  items: ParsedItem[];
}

export class FeedParseError extends Error {
  constructor(readonly reason: 'not-feed' | 'parse') {
    super(reason);
  }
}

const MAX_ITEMS = 200;

const NS = {
  content: 'http://purl.org/rss/1.0/modules/content/',
  dc: 'http://purl.org/dc/elements/1.1/',
  media: 'http://search.yahoo.com/mrss/',
  itunes: 'http://www.itunes.com/dtds/podcast-1.0.dtd',
  yt: 'http://www.youtube.com/xml/schemas/2015'
} as const;

type Prefix = keyof typeof NS;

/** So khớp phần tử theo tên, có hoặc không có tiền tố namespace ("dc:creator", "title"). */
function matches(el: Element, name: string): boolean {
  const i = name.indexOf(':');
  // Không tiền tố: chỉ khớp phần tử không tiền tố (tránh nhầm <atom:link> trong RSS với <link>).
  if (i < 0) return el.localName === name && !el.prefix;
  const prefix = name.slice(0, i) as Prefix;
  const local = name.slice(i + 1);
  return el.localName === local && (el.namespaceURI === NS[prefix] || el.prefix === prefix);
}

function kids(el: Element | undefined, name: string): Element[] {
  return el ? [...el.children].filter((c) => matches(c, name)) : [];
}

function kid(el: Element | undefined, name: string): Element | undefined {
  return kids(el, name)[0];
}

function text(el: Element | undefined, name: string): string | undefined {
  const v = kid(el, name)?.textContent?.trim();
  return v || undefined;
}

export function parseDate(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const t = Date.parse(raw.trim());
  if (!Number.isNaN(t)) return t;
  // Một số feed RSS ghi múi giờ dạng chữ mà Date.parse không hiểu (vd "ICT"): bỏ múi giờ, coi là UTC.
  const t2 = Date.parse(raw.trim().replace(/\s+[A-Z]{2,5}$/, ' GMT'));
  return Number.isNaN(t2) ? undefined : t2;
}

/** "1:02:03", "62:03", "3723" → giây. */
export function parseDuration(raw: string | undefined | null): number | undefined {
  if (!raw) return undefined;
  const parts = raw.trim().split(':').map(Number);
  if (!parts.length || parts.some((p) => !Number.isFinite(p) || p < 0)) return undefined;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

function mediaFromEl(el: Element | undefined): ParsedMedia | undefined {
  const url = el?.getAttribute('url') ?? el?.getAttribute('href');
  if (!el || !url) return undefined;
  const mime = el.getAttribute('type') ?? undefined;
  if (mime && !/^(audio|video)\//.test(mime)) return undefined;
  const duration = parseDuration(el.getAttribute('duration'));
  return { url, ...(mime ? { mime } : {}), ...(duration ? { duration } : {}) };
}

function compact<T extends object>(o: T): T {
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k];
  return o;
}

// ---------- RSS 2.0 & RDF ----------

function parseRssItem(item: Element): ParsedItem {
  const enclosure = kids(item, 'enclosure').map(mediaFromEl).find(Boolean);
  const group = kid(item, 'media:group');
  const mediaContent = [...kids(item, 'media:content'), ...kids(group, 'media:content')].map(mediaFromEl).find(Boolean);
  const media = enclosure ?? mediaContent;
  if (media && !media.duration) {
    const d = parseDuration(text(item, 'itunes:duration'));
    if (d) media.duration = d;
  }
  const thumb = kid(item, 'media:thumbnail') ?? kid(group, 'media:thumbnail');
  const imgContent = kids(item, 'media:content').find((m) => m.getAttribute('medium') === 'image' || /^image\//.test(m.getAttribute('type') ?? ''));
  const guidEl = kid(item, 'guid');
  const link = text(item, 'link') ?? (guidEl?.getAttribute('isPermaLink') !== 'false' && /^https?:/.test(guidEl?.textContent ?? '') ? guidEl?.textContent?.trim() : undefined);
  return compact({
    guid: guidEl?.textContent?.trim() || item.getAttribute('rdf:about') || undefined,
    url: link,
    title: text(item, 'title'),
    author: text(item, 'dc:creator') ?? text(item, 'author') ?? text(item, 'itunes:author'),
    publishedAt: parseDate(text(item, 'pubDate') ?? text(item, 'dc:date')),
    contentHtml: text(item, 'content:encoded'),
    summaryHtml: text(item, 'description') ?? text(item, 'itunes:summary'),
    media,
    thumbUrl: thumb?.getAttribute('url') ?? imgContent?.getAttribute('url') ?? kid(item, 'itunes:image')?.getAttribute('href') ?? undefined,
    youtubeId: youtubeId(link)
  });
}

function parseRss(root: Element, kind: 'rss' | 'rdf'): ParsedFeed {
  const channel = kid(root, 'channel');
  // RSS 2.0: item nằm trong channel. RDF: item là anh em của channel.
  const items = kind === 'rss' ? kids(channel, 'item') : kids(root, 'item');
  return compact({
    kind: 'rss' as const,
    title: text(channel, 'title') ?? '',
    siteUrl: text(channel, 'link'),
    iconUrl: text(kid(channel, 'image') ?? kid(root, 'image'), 'url') ?? kid(channel, 'itunes:image')?.getAttribute('href') ?? undefined,
    items: items.slice(0, MAX_ITEMS).map(parseRssItem)
  });
}

// ---------- Atom ----------

function atomLink(el: Element, rel = 'alternate'): string | undefined {
  const link = kids(el, 'link').find((l) => (l.getAttribute('rel') ?? 'alternate') === rel);
  return link?.getAttribute('href') ?? undefined;
}

function atomText(el: Element | undefined): string | undefined {
  if (!el) return undefined;
  // type="xhtml": nội dung là cây phần tử con; lấy HTML bên trong thay vì chữ.
  if (el.getAttribute('type') === 'xhtml') {
    const div = el.firstElementChild;
    return (div ?? el).innerHTML.trim() || undefined;
  }
  return el.textContent?.trim() || undefined;
}

function parseAtomEntry(entry: Element): ParsedItem {
  const url = atomLink(entry);
  const enclosure = kids(entry, 'link').filter((l) => l.getAttribute('rel') === 'enclosure').map(mediaFromEl).find(Boolean);
  const group = kid(entry, 'media:group');
  const ytId = text(entry, 'yt:videoId') ?? youtubeId(url);
  return compact({
    guid: text(entry, 'id'),
    url,
    title: atomText(kid(entry, 'title')),
    author: text(kid(entry, 'author'), 'name'),
    publishedAt: parseDate(text(entry, 'published') ?? text(entry, 'updated')),
    contentHtml: atomText(kid(entry, 'content')),
    summaryHtml: atomText(kid(entry, 'summary')) ?? text(group, 'media:description'),
    media: enclosure,
    thumbUrl: (kid(group, 'media:thumbnail') ?? kid(entry, 'media:thumbnail'))?.getAttribute('url') ?? undefined,
    youtubeId: ytId
  });
}

function parseAtom(root: Element): ParsedFeed {
  return compact({
    kind: 'atom' as const,
    title: atomText(kid(root, 'title')) ?? '',
    siteUrl: atomLink(root),
    iconUrl: text(root, 'icon') ?? text(root, 'logo'),
    items: kids(root, 'entry').slice(0, MAX_ITEMS).map(parseAtomEntry)
  });
}

// ---------- JSON Feed ----------

type Json = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const obj = (v: unknown): Json | undefined => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : undefined);

function parseJsonItem(raw: unknown): ParsedItem | undefined {
  const it = obj(raw);
  if (!it) return undefined;
  const authors = Array.isArray(it.authors) ? it.authors : [];
  const att = obj(Array.isArray(it.attachments) ? it.attachments[0] : undefined);
  const attUrl = str(att?.url);
  const mime = str(att?.mime_type);
  const media = attUrl && mime && /^(audio|video)\//.test(mime)
    ? compact({ url: attUrl, mime, duration: typeof att?.duration_in_seconds === 'number' ? att.duration_in_seconds : undefined })
    : undefined;
  const url = str(it.url) ?? str(it.external_url);
  const id = it.id;
  const textContent = str(it.content_text);
  return compact({
    guid: typeof id === 'number' ? String(id) : str(id),
    url,
    title: str(it.title),
    author: str(obj(authors[0])?.name) ?? str(obj(it.author)?.name),
    publishedAt: parseDate(str(it.date_published) ?? str(it.date_modified)),
    contentHtml: str(it.content_html) ?? (textContent ? escapeText(textContent) : undefined),
    summaryHtml: str(it.summary),
    media,
    thumbUrl: str(it.image) ?? str(it.banner_image),
    youtubeId: youtubeId(url)
  });
}

function escapeText(s: string): string {
  const esc = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}

function parseJsonFeed(body: string): ParsedFeed {
  let data: Json | undefined;
  try {
    data = obj(JSON.parse(body));
  } catch {
    throw new FeedParseError('parse');
  }
  if (!data || !str(data.version)?.startsWith('https://jsonfeed.org/version/')) throw new FeedParseError('not-feed');
  const items = Array.isArray(data.items) ? data.items : [];
  return compact({
    kind: 'json' as const,
    title: str(data.title) ?? '',
    siteUrl: str(data.home_page_url),
    iconUrl: str(data.icon) ?? str(data.favicon),
    items: items.slice(0, MAX_ITEMS).map(parseJsonItem).filter((i): i is ParsedItem => !!i)
  });
}

// ---------- Vào ----------

/** Phân biệt nhanh trang HTML (để dò feed) với tài liệu feed. */
export function looksLikeHtml(body: string, contentType = ''): boolean {
  if (/text\/html|application\/xhtml/.test(contentType) && !/<(rss|feed|rdf:RDF)[\s>]/i.test(body.slice(0, 2000))) return true;
  return /^\s*(<!doctype html|<html[\s>])/i.test(body.slice(0, 500));
}

export function parseFeed(body: string, contentType = ''): ParsedFeed {
  const head = body.trimStart();
  if (head.startsWith('{') || /json/.test(contentType)) return parseJsonFeed(head);
  if (looksLikeHtml(body, contentType)) throw new FeedParseError('not-feed');
  const doc = new DOMParser().parseFromString(head, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new FeedParseError('parse');
  const root = doc.documentElement;
  if (!root) throw new FeedParseError('parse');
  if (root.localName === 'rss') return parseRss(root, 'rss');
  if (root.localName === 'RDF') return parseRss(root, 'rdf');
  if (root.localName === 'feed') return parseAtom(root);
  throw new FeedParseError('not-feed');
}
