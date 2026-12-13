import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { t } from '../core/i18n';
import type { Feed } from '../core/db/schema';
import { Icon } from '../core/ui/Icon';
import { feeds, folders, unread } from '../features/feeds/store';
import { FeedAvatar } from '../features/feeds/parts';

const NONE = 'none';
const KEY = 'rivo.sideOpen';

/** Thư mục đang mở trên thanh bên; nhớ giữa các lần mở app (chỉ trên máy này, không cần đồng bộ). */
const openIds = signal<Set<string>>(loadOpen());

function loadOpen(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(v)) return new Set(v.filter((x): x is string => typeof x === 'string'));
  } catch {
    // Dữ liệu hỏng: dùng mặc định.
  }
  return new Set([NONE]);
}

function toggle(id: string) {
  const next = new Set(openIds.value);
  if (!next.delete(id)) next.add(id);
  openIds.value = next;
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]));
  } catch {
    // Hết chỗ hoặc bị chặn: chỉ mất phần ghi nhớ.
  }
}

function Count({ n }: { n: number }) {
  return n > 0 ? <span class="count">{n > 999 ? '999+' : n}</span> : null;
}

function FeedLink({ feed, path }: { feed: Feed; path: string }) {
  const href = `/s/feed/${feed.id}`;
  return (
    <a href={href} class={`side-item side-feed${feed.muted ? ' is-muted' : ''}`} aria-current={path === href ? 'page' : undefined}>
      <FeedAvatar feed={feed} size={18} />
      <span>{feed.title}</span>
      {feed.muted && (
        <span class="muted-mark" title={t('feed.mutedShort')}>
          <Icon name="eyeOff" size={14} />
          <span class="visually-hidden">{t('feed.mutedShort')}</span>
        </span>
      )}
      <Count n={unread.value[feed.id] ?? 0} />
    </a>
  );
}

function Group({ id, name, list, href, path, open }: { id: string; name: string; list: Feed[]; href?: string; path: string; open: boolean }) {
  // Nguồn ẩn không tính vào số của thư mục (giống dòng thư mục).
  const n = list.reduce((sum, f) => sum + (f.muted ? 0 : (unread.value[f.id] ?? 0)), 0);
  return (
    <li>
      <div class="side-folder">
        <button type="button" class="side-toggle" aria-expanded={open} aria-controls={`side-${id}`} aria-label={t(open ? 'folder.collapse' : 'folder.expand', { name })} onClick={() => toggle(id)}>
          <Icon name={open ? 'chevronDown' : 'chevron'} size={14} />
        </button>
        {href ? (
          <a href={href} class="side-item" aria-current={path === href ? 'page' : undefined}>
            <Icon name="folder" size={18} />
            <span>{name}</span>
            <Count n={n} />
          </a>
        ) : (
          // "Chưa xếp thư mục" không phải một dòng tin: bấm tên chỉ mở/thu gọn.
          <button type="button" class="side-item" aria-expanded={open} onClick={() => toggle(id)}>
            <Icon name="folder" size={18} />
            <span>{name}</span>
            <Count n={n} />
          </button>
        )}
      </div>
      {open && list.length > 0 && (
        <div id={`side-${id}`} class="side-feeds">
          {list.map((f) => (
            <FeedLink key={f.id} feed={f} path={path} />
          ))}
        </div>
      )}
    </li>
  );
}

/** Cây thư mục → nguồn tin trên thanh bên desktop, có ô lọc nhanh. */
export function SideFeeds({ path }: { path: string }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLocaleLowerCase();
  const all = feeds.value;
  const known = new Set(folders.value.map((d) => d.id));
  const activeFeed = path.startsWith('/s/feed/') ? all.find((f) => path === `/s/feed/${f.id}`) : undefined;
  const match = (f: Feed) => !query || f.title.toLocaleLowerCase().includes(query);

  const groups = folders.value.map((d) => {
    const inFolder = all.filter((f) => f.folderId === d.id);
    const nameHit = !!query && d.name.toLocaleLowerCase().includes(query);
    return { id: d.id, name: d.name, href: `/s/folder/${d.id}`, list: nameHit ? inFolder : inFolder.filter(match), show: !query || nameHit || inFolder.some(match) };
  });
  const loose = all.filter((f) => !f.folderId || !known.has(f.folderId));
  groups.push({ id: NONE, name: t('feeds.noFolder'), href: '', list: loose.filter(match), show: loose.some(match) });
  const shown = groups.filter((g) => g.show && (g.id !== NONE || g.list.length));
  // Đang lọc: mở hết để thấy nguồn khớp; thư mục chứa nguồn đang xem luôn mở.
  const isOpen = (id: string) => !!query || openIds.value.has(id) || (activeFeed ? (activeFeed.folderId ?? NONE) === id || (id === NONE && !known.has(activeFeed.folderId ?? '')) : false);

  if (!all.length && !folders.value.length) return null;
  return (
    <>
      {all.length > 6 && (
        <label class="side-filter">
          <Icon name="search" size={14} />
          <input type="search" aria-label={t('nav.filterFeedsLabel')} placeholder={t('nav.filterFeeds')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        </label>
      )}
      <nav class="side-tree" aria-label={t('nav.feeds')}>
        <ul>
          {shown.map((g) => (
            <Group key={g.id} id={g.id} name={g.name} list={g.list} href={g.href || undefined} path={path} open={isOpen(g.id)} />
          ))}
        </ul>
        {query && !shown.length && <p class="side-empty">{t('nav.noMatch')}</p>}
      </nav>
    </>
  );
}
