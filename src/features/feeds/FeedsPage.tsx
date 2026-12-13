import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t } from '../../core/i18n';
import type { Feed, Folder } from '../../core/db/schema';
import { Icon } from '../../core/ui/Icon';
import { EmptyState, PageHeader } from '../../core/ui/parts';
import { Sheet } from '../../core/ui/Sheet';
import { download } from '../../core/ui/download';
import { showToast } from '../../core/ui/toast';
import { feeds, folders, importOpmlText, exportOpml, libraryReady, refreshAllFeeds, refreshing, removeFolder, renameFolder, totalUnread, unread } from './store';
import { FeedAvatar, shortUrl } from './parts';

/** Bấm cả hàng: xem bài của nguồn. Nút ⋮: mở bảng chỉnh sửa nguồn. */
function FeedRow({ feed }: { feed: Feed }) {
  const n = unread.value[feed.id] ?? 0;
  return (
    <div class="feed-row">
      <a class={`feed-row-main${feed.muted ? ' is-muted' : ''}`} href={`/s/feed/${feed.id}`}>
        <FeedAvatar feed={feed} />
        <span class="feed-row-text">
          <span class="feed-row-title">
            {feed.title}
            {feed.muted && (
              <span class="muted-mark" title={t('feed.mutedShort')}>
                <Icon name="eyeOff" size={14} />
                <span class="visually-hidden">{t('feed.mutedShort')}</span>
              </span>
            )}
          </span>
          <span class="feed-row-url">{shortUrl(feed.url)}</span>
        </span>
        {feed.lastError && <span class="badge badge-error">{t('feeds.errorBadge')}</span>}
        {!feed.lastError && n > 0 && <span class="count">{n}</span>}
      </a>
      <a class="btn-icon feed-row-more" href={`/feeds/${feed.id}`} aria-label={t('feeds.optionsFor', { title: feed.title })}>
        <Icon name="more" size={20} />
      </a>
    </div>
  );
}

function FolderSheet({ folder, onClose }: { folder: Folder; onClose: () => void }) {
  const [name, setName] = useState(folder.name);
  const save = async () => {
    const next = name.trim();
    if (next && next !== folder.name) {
      await renameFolder(folder.id, next);
      showToast(t('folder.renamed'));
    }
    onClose();
  };
  const remove = async () => {
    if (!confirm(t('folder.deleteConfirm', { name: folder.name }))) return;
    await removeFolder(folder.id);
    showToast(t('folder.deleted', { name: folder.name }));
    onClose();
  };
  return (
    <Sheet title={t('folder.options')} onClose={onClose}>
      <form
        class="stack-s"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label class="label" for="folder-name">
          {t('folder.name')}
        </label>
        <input id="folder-name" class="input" maxLength={100} required value={name} onInput={(e) => setName(e.currentTarget.value)} />
        <a class="btn btn-outline" href={`/s/folder/${folder.id}`} onClick={onClose}>
          <Icon name="list" size={18} />
          {t('folder.view')}
        </a>
        <button type="button" class="btn btn-outline btn-danger" onClick={() => void remove()}>
          <Icon name="trash" size={18} />
          {t('common.delete')}
        </button>
        <button type="submit" class="btn btn-primary btn-block" disabled={!name.trim()}>
          {t('common.save')}
        </button>
      </form>
    </Sheet>
  );
}

function FolderSection({ folder, id, name, list }: { folder?: Folder; id: string; name: string; list: Feed[] }) {
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const n = list.reduce((sum, f) => sum + (f.muted ? 0 : (unread.value[f.id] ?? 0)), 0);
  return (
    <section class="folder card-flat">
      <div class="folder-bar">
        {folder ? (
          // Bấm tên thư mục: xem bài trong thư mục; mũi tên: thu gọn/mở rộng; ⋮: chỉnh sửa.
          <>
            <a class="folder-head" href={`/s/folder/${folder.id}`}>
              <Icon name="folder" size={18} />
              <span class="folder-name">{name}</span>
              {n > 0 && <span class="count">{n}</span>}
            </a>
            <button type="button" class="btn-icon folder-toggle" aria-expanded={open} aria-controls={`folder-${id}`} aria-label={t(open ? 'folder.collapse' : 'folder.expand', { name })} onClick={() => setOpen(!open)}>
              <Icon name={open ? 'chevronDown' : 'chevron'} size={16} />
            </button>
          </>
        ) : (
          <button type="button" class="folder-head" aria-expanded={open} aria-controls={`folder-${id}`} onClick={() => setOpen(!open)}>
            <Icon name="folder" size={18} />
            <span class="folder-name">{name}</span>
            {n > 0 && <span class="count">{n}</span>}
            <Icon name={open ? 'chevronDown' : 'chevron'} size={16} />
          </button>
        )}
        {folder && (
          <button type="button" class="btn-icon feed-row-more" aria-label={t('folder.optionsFor', { name })} onClick={() => setEditing(true)}>
            <Icon name="more" size={20} />
          </button>
        )}
      </div>
      {open && (
        <div id={`folder-${id}`}>
          {list.map((f) => (
            <FeedRow key={f.id} feed={f} />
          ))}
        </div>
      )}
      {editing && folder && <FolderSheet folder={folder} onClose={() => setEditing(false)} />}
    </section>
  );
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
  const groups = folders.value.map((d) => ({ folder: d, id: d.id, name: d.name, list: list.filter((f) => f.folderId === d.id) }));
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
          {/* Thư mục rỗng vẫn hiện để còn đổi tên/xoá được. */}
          {groups.map((g) => (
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
