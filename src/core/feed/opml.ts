import type { Feed, Folder } from '../db/schema';
import { FeedParseError } from './parse';

// Nhập/xuất OPML 2.0 — định dạng chung để chuyển danh sách nguồn giữa các app đọc RSS.

export interface OpmlEntry {
  url: string;
  title: string;
  folder?: string;
}

const MAX_ENTRIES = 2000;

function httpUrl(raw: string | null): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw.trim().replace(/^feed:(\/\/)?/i, 'https://'));
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : undefined;
  } catch {
    return undefined;
  }
}

export function parseOpml(text: string): OpmlEntry[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || doc.documentElement?.localName !== 'opml') {
    throw new FeedParseError('parse');
  }
  const out: OpmlEntry[] = [];
  const seen = new Set<string>();
  for (const el of doc.getElementsByTagName('outline')) {
    const url = httpUrl(el.getAttribute('xmlUrl'));
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const parent = el.parentElement;
    const folder = parent?.localName === 'outline' && !parent.getAttribute('xmlUrl')
      ? (parent.getAttribute('title') ?? parent.getAttribute('text'))?.trim().slice(0, 100)
      : undefined;
    const title = (el.getAttribute('title') ?? el.getAttribute('text') ?? '').trim().slice(0, 200) || new URL(url).hostname;
    out.push({ url, title, ...(folder ? { folder } : {}) });
    if (out.length >= MAX_ENTRIES) break;
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function outline(f: Feed, indent: string): string {
  const site = f.siteUrl ? ` htmlUrl="${esc(f.siteUrl)}"` : '';
  return `${indent}<outline type="rss" text="${esc(f.title)}" title="${esc(f.title)}" xmlUrl="${esc(f.url)}"${site}/>`;
}

export function buildOpml(feeds: Feed[], folders: Folder[], now = new Date()): string {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<opml version="2.0">', '  <head>', '    <title>RSS Reader</title>',
    `    <dateCreated>${now.toUTCString()}</dateCreated>`, '  </head>', '  <body>'];
  for (const folder of folders) {
    const inside = feeds.filter((f) => f.folderId === folder.id);
    if (!inside.length) continue;
    lines.push(`    <outline text="${esc(folder.name)}" title="${esc(folder.name)}">`);
    for (const f of inside) lines.push(outline(f, '      '));
    lines.push('    </outline>');
  }
  const folderIds = new Set(folders.map((f) => f.id));
  for (const f of feeds) if (!f.folderId || !folderIds.has(f.folderId)) lines.push(outline(f, '    '));
  lines.push('  </body>', '</opml>');
  return lines.join('\n');
}
