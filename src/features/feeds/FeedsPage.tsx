import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t } from '../../core/i18n';
import type { Feed } from '../../core/db/schema';
import { Icon } from '../../core/ui/Icon';
import { EmptyState, PageHeader } from '../../core/ui/parts';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { feeds, folders, importOpmlText, exportOpml, libraryReady, refreshAllFeeds, refreshing, totalUnread, unread } from './store';
import { FeedAvatar, shortUrl } from './parts';

function FeedRow({ feed }: { feed: Feed }) {
  const n = unread.value[feed.id] ?? 0;
  return (
    <a class="feed-row" href={`/feeds/${feed.id}`} aria-label={`${feed.title} · ${t('feeds.options')}`}>
      <FeedAvatar feed={feed} />
      <span class="feed-row-text">
        <span class="feed-row-title">{feed.title}</span>
        <span class="feed-row-url">{shortUrl(feed.url)}</span>
      </span>
      {feed.lastError && <span class="badge badge-error">{t('feeds.errorBadge')}</span>}
      {!feed.lastError && n > 0 && <span class="count">{n}</span>}
      <span class="feed-row-more" aria-hidden="true">
        <Icon name="more" size={20} />
      </span>
    </a>
  );
}

function FolderSection({ id, name, list }: { id: string; name: string; list: Feed[] }) {
  const [open, setOpen] = useState(true);
  const n = list.reduce((sum, f) => sum + (unread.value[f.id] ?? 0), 0);
  return (
    <section class="folder card-flat">
      <button type="button" class="folder-head" aria-expanded={open} aria-controls={`folder-${id}`} onClick={() => setOpen(!open)}>
        <Icon name="folder" size={18} />
        <span class="folder-name">{name}</span>
        {n > 0 && <span class="count">{n}</span>}
        <Icon name={open ? 'chevronDown' : 'chevron'} size={16} />
      </button>
      {open && (
        <div id={`folder-${id}`}>
          {list.map((f) => (
            <FeedRow key={f.id} feed={f} />
          ))}
        </div>
      )}
    </section>
  );
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Đọc file OPML người dùng chọn và nhập. Dùng chung cho màn Nguồn tin, Thêm nguồn và Chào mừng. */
export async function importOpmlFile(file: File | undefined): Promise<boolean> {
  if (!file) return false;
  if (file.size > 5 * 1024 * 1024) {
    showToast(t('feeds.opmlError'));
    return false;
  }
  try {
    const r = await importOpmlText(await file.text());
    showToast(t('feeds.opmlImported', r));
    return r.added > 0;
  } catch {
    showToast(t('feeds.opmlError'));
    return false;
  }
}

export function OpmlFileButton({ onDone, class: cls = 'btn btn-dashed' }: { onDone?: () => void; class?: string }) {
  return (
    <label class={cls}>
      <Icon name="upload" size={18} />
      {t('feeds.opmlImport')}
      <input
        type="file"
        accept=".opml,.xml,text/xml,text/x-opml,application/xml"
        class="visually-hidden"
        onChange={async (e) => {
          const input = e.currentTarget;
          if (await importOpmlFile(input.files?.[0])) onDone?.();
          input.value = '';
        }}
      />
    </label>
  );
}

function OpmlSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={t('feeds.opmlTitle')} onClose={onClose}>
      <p class="sheet-text">{t('feeds.opmlText')}</p>
      <OpmlFileButton onDone={onClose} />
      <button
        type="button"
        class="btn btn-outline"
        disabled={!feeds.value.length}
        onClick={() => {
          download('rivo-feeds.opml', exportOpml(), 'text/x-opml');
          onClose();
        }}
      >
        <Icon name="download" size={18} />
        {t('feeds.opmlExport')}
      </button>
    </Sheet>
  );
}

export function FeedsPage() {
  const { route } = useLocation();
  const [opml, setOpml] = useState(false);
  const list = feeds.value;
  const groups = folders.value.map((d) => ({ id: d.id, name: d.name, list: list.filter((f) => f.folderId === d.id) }));
  const known = new Set(folders.value.map((d) => d.id));
  const loose = list.filter((f) => !f.folderId || !known.has(f.folderId));

  const refresh = async () => {
    const n = await refreshAllFeeds(true);
    if (n !== undefined) showToast(t('feeds.refreshed', { n }));
  };

  return (
    <>
      <PageHeader
        title={t('nav.feeds')}
        sub={list.length ? t('feeds.summary', { feeds: list.length, folders: folders.value.length, unread: totalUnread.value }) : undefined}
        actions={
          <>
            {list.length > 0 && (
              <button type="button" class="btn-icon" aria-label={refreshing.value ? t('feeds.refreshing') : t('feeds.refresh')} aria-busy={refreshing.value} onClick={refresh}>
                <span class={refreshing.value ? 'spin' : undefined}>
                  <Icon name="refresh" size={20} />
                </span>
              </button>
            )}
            <button type="button" class="btn btn-outline btn-small" aria-label={t('feeds.opmlTitle')} onClick={() => setOpml(true)}>
              {t('feeds.opml')}
            </button>
          </>
        }
      />
      {libraryReady.value && !list.length ? (
        <EmptyState icon="feeds" title={t('empty.noFeeds.title')} text={t('empty.noFeeds.text')}>
          <a class="btn btn-primary" href="/feeds/add">
            <Icon name="plus" size={18} />
            {t('nav.addFeed')}
          </a>
          <OpmlFileButton />
        </EmptyState>
      ) : (
        <div class="feeds-list">
          {groups.filter((g) => g.list.length).map((g) => (
            <FolderSection key={g.id} {...g} />
          ))}
          {loose.length > 0 && <FolderSection id="none" name={t('feeds.noFolder')} list={loose} />}
        </div>
      )}
      {list.length > 0 && (
        <button type="button" class="fab" onClick={() => route('/feeds/add')}>
          <Icon name="plus" size={20} />
          {t('feeds.addShort')}
        </button>
      )}
      {opml && <OpmlSheet onClose={() => setOpml(false)} />}
    </>
  );
}
