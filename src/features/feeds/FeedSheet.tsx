import { useEffect, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { PROXY_URL } from '../../core/config';
import type { Feed, FullTextMode } from '../../core/db/schema';
import type { FeedLink } from '../../core/feed/discover';
import { nextRetryAt } from '../../core/feed/service';
import { Icon } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { FolderSelect } from './AddFeedSheet';
import { FeedsPage } from './FeedsPage';
import { FeedAvatar, errorText, shortUrl } from './parts';
import { Switch } from '../../core/ui/parts';
import { changeUrl, createFolder, feedById, libraryReady, refreshOne, removeFeed, suggestNewUrl, updateFeed } from './store';

/** Nguồn có nội dung riêng (video, mạng xã hội) thì không tải trang gốc. */
const fullTextApplies = (feed: Feed) => !['youtube', 'reddit', 'mastodon', 'bluesky'].includes(feed.platform ?? '');

function ErrorDetails({ feed }: { feed: Feed }) {
  const [moved, setMoved] = useState<FeedLink>();
  useEffect(() => {
    // Chỉ dò lại khi feed báo 404/410 — lỗi tạm thời (mạng, 500) thì địa chỉ vẫn đúng.
    if (feed.lastError === 'gone') void suggestNewUrl(feed).then(setMoved);
  }, [feed.id, feed.lastError]);
  const retry = nextRetryAt(feed);
  return (
    <>
      <dl class="facts">
        <dt>{t('feed.error')}</dt>
        <dd class="text-error">{errorText(feed.lastError!)}</dd>
        <dt>{t('feed.tried')}</dt>
        <dd>{PROXY_URL ? t('feed.triedBoth') : t('feed.triedDirect')}</dd>
        <dt>{t('feed.lastOk')}</dt>
        <dd>{feed.lastOkAt ? t('feed.lastOkValue', { time: relativeTime(feed.lastOkAt) }) : t('feed.never')}</dd>
        {retry > 0 && (
          <>
            <dt>{t('feed.retryAt')}</dt>
            <dd>{t('feed.retryValue', { time: relativeTime(retry) })}</dd>
          </>
        )}
      </dl>
      {moved && (
        <div class="notice">
          <strong>{t('feed.movedTitle')}</strong>
          <span>
            {t('feed.movedText')} <b>{shortUrl(moved.url)}</b>
          </span>
          <button
            type="button"
            class="btn btn-primary btn-small"
            onClick={async () => {
              const r = await changeUrl(feed, moved.url);
              showToast('error' in r ? errorText(r.error) : t('feed.reloaded', { n: r.newArticles }));
            }}
          >
            {t('feed.useNew')}
          </button>
        </div>
      )}
    </>
  );
}

function FeedSheet({ feed }: { feed: Feed }) {
  const { route } = useLocation();
  const [title, setTitle] = useState(feed.title);
  const [folder, setFolder] = useState(feed.folderId ?? '');
  const [folderName, setFolderName] = useState('');
  const [fullText, setFullText] = useState<FullTextMode | ''>(feed.fullText ?? '');
  const [muted, setMuted] = useState(!!feed.muted);
  const [editUrl, setEditUrl] = useState(false);
  const [url, setUrl] = useState(feed.url);
  const [busy, setBusy] = useState(false);
  const close = () => route('/feeds');

  const save = async () => {
    let folderId: string | undefined = folder || undefined;
    if (folder === '__new__') folderId = folderName.trim() ? (await createFolder(folderName)).id : feed.folderId;
    await updateFeed(feed, { title, folderId, fullText: fullText || undefined, muted });
    if (editUrl && url.trim() !== feed.url) {
      const r = await changeUrl({ ...feed, title, ...(folderId ? { folderId } : {}) }, url);
      showToast('error' in r ? errorText(r.error) : t('feed.reloaded', { n: r.newArticles }));
    }
    close();
  };

  const retry = async () => {
    setBusy(true);
    const r = await refreshOne(feed);
    setBusy(false);
    showToast('error' in r ? errorText(r.error) : t('feed.reloaded', { n: r.newArticles }));
  };

  const remove = async () => {
    if (!confirm(t('feed.deleteConfirm', { title: feed.title }))) return;
    await removeFeed(feed.id);
    showToast(t('feed.deleted'));
    close();
  };

  return (
    <Sheet label={feed.lastError ? t('feed.errorTitle') : t('feeds.options')} onClose={close}>
      <div class="feed-head">
        {feed.lastError ? (
          <span class="icon-tile icon-tile-error" aria-hidden="true">
            <Icon name="alert" />
          </span>
        ) : (
          <FeedAvatar feed={feed} size={44} />
        )}
        <span class="feed-head-text">
          <span class="feed-head-title">{feed.lastError ? t('feed.errorTitle') : feed.title}</span>
          <span class="feed-head-sub">
            {feed.lastError ? `${feed.title} · ${shortUrl(feed.url)}` : feed.lastOkAt ? t('feed.updated', { time: relativeTime(feed.lastOkAt) }) : shortUrl(feed.url)}
          </span>
        </span>
        <button type="button" class="btn-icon" aria-label={t('common.close')} onClick={close}>
          <Icon name="close" />
        </button>
      </div>

      {feed.lastError && <ErrorDetails feed={feed} />}

      <div class="stack-s">
        <label class="label" for="feed-title">
          {t('feed.name')}
        </label>
        <input id="feed-title" class="input" maxLength={200} value={title} onInput={(e) => setTitle(e.currentTarget.value)} />
        <label class="label" for="feed-folder">
          {t('add.folder')}
        </label>
        <FolderSelect id="feed-folder" value={folder} onChange={setFolder} />
        {folder === '__new__' && (
          <input class="input" aria-label={t('add.newFolderName')} placeholder={t('add.newFolderName')} maxLength={100} value={folderName} onInput={(e) => setFolderName(e.currentTarget.value)} />
        )}
        <Switch label={t('feed.showInStreams')} hint={t('feed.showInStreamsHint')} on={!muted} onChange={(v) => setMuted(!v)} />
        {fullTextApplies(feed) && (
          <>
            <label class="label" for="feed-fulltext">
              {t('feed.fullText')}
            </label>
            <select id="feed-fulltext" class="input" value={fullText} onChange={(e) => setFullText(e.currentTarget.value as FullTextMode | '')} aria-describedby="feed-fulltext-hint">
              <option value="">{t('feed.fullText.off')}</option>
              <option value="open">{t('feed.fullText.open')}</option>
              <option value="prefetch">{t('feed.fullText.prefetch')}</option>
            </select>
            <small id="feed-fulltext-hint" class="hint">
              {t('feed.fullText.hint')}
            </small>
          </>
        )}
        {editUrl && (
          <>
            <label class="label" for="feed-url">
              {t('feed.url')}
            </label>
            <input id="feed-url" class="input" type="text" inputMode="url" autoCapitalize="off" spellcheck={false} value={url} onInput={(e) => setUrl(e.currentTarget.value)} />
          </>
        )}
      </div>

      <div class="action-grid">
        <button type="button" class="btn btn-outline" disabled={busy} aria-busy={busy} onClick={retry}>
          <span class={busy ? 'spin' : undefined}>
            <Icon name="refresh" size={18} />
          </span>
          {busy ? t('feed.retrying') : t('common.retry')}
        </button>
        <button type="button" class="btn btn-outline" aria-pressed={editUrl} onClick={() => setEditUrl(!editUrl)}>
          <Icon name="edit" size={18} />
          {t('feed.editUrl')}
        </button>
        <button type="button" class="btn btn-outline btn-danger" onClick={remove}>
          <Icon name="trash" size={18} />
          {t('common.delete')}
        </button>
      </div>
      <button type="button" class="btn btn-primary btn-block" onClick={save}>
        {t('common.save')}
      </button>
    </Sheet>
  );
}

/** /feeds/:id: bảng chi tiết (và lỗi) của một nguồn, nằm trên danh sách nguồn. */
export function FeedDetailPage() {
  const { params } = useRoute();
  const feed = feedById.value.get(params.id ?? '');
  return (
    <>
      <FeedsPage />
      {feed && <FeedSheet key={feed.id + feed.url} feed={feed} />}
      {!feed && libraryReady.value && <p class="hint" role="alert">{t('feed.notFound')}</p>}
    </>
  );
}
