import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t } from '../../core/i18n';
import type { FeedLink } from '../../core/feed/discover';
import type { AddResult } from '../../core/feed/service';
import { Icon } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { addChosen, addFromInput, createFolder, folders } from './store';
import { addResultError, shortUrl } from './parts';
import { FeedsPage, OpmlFileButton } from './FeedsPage';

const NEW_FOLDER = '__new__';

export function FolderSelect({ value, onChange, id = 'folder' }: { value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <select id={id} class="input" value={value} onChange={(e) => onChange(e.currentTarget.value)}>
      <option value="">{t('add.noFolder')}</option>
      {folders.value.map((f) => (
        <option key={f.id} value={f.id}>
          {f.name}
        </option>
      ))}
      <option value={NEW_FOLDER}>{t('add.newFolder')}</option>
    </select>
  );
}

function AddFeedSheet() {
  const { route } = useLocation();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [candidates, setCandidates] = useState<FeedLink[]>([]);
  const [picked, setPicked] = useState(0);
  const [folder, setFolder] = useState('');
  const [folderName, setFolderName] = useState('');
  const close = () => route('/feeds');

  const resolveFolder = async (): Promise<string | undefined> => {
    if (folder !== NEW_FOLDER) return folder || undefined;
    if (!folderName.trim()) return undefined;
    return (await createFolder(folderName)).id;
  };

  const finish = (r: AddResult) => {
    if (r.type === 'added') {
      showToast(t('add.added', { title: r.feed.title, n: r.newArticles }));
      route('/feeds');
    } else if (r.type === 'exists') {
      showToast(t('add.exists', { title: r.feed.title }));
      route(`/feeds/${r.feed.id}`);
    } else if (r.type === 'choose') {
      setCandidates(r.candidates);
      setPicked(0);
    } else {
      setError(addResultError(r));
    }
  };

  const submit = async (e?: Event) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const chosen = candidates[picked];
      const folderId = await resolveFolder();
      finish(chosen ? await addChosen(chosen.url, folderId) : await addFromInput(url, folderId));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={t('nav.addFeed')} onClose={close}>
      <form class="stack-s" onSubmit={submit}>
        <label for="url" class="label">
          {t('add.urlLabel')}
        </label>
        <div class="input-row">
          <input
            id="url"
            class="input"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="off"
            spellcheck={false}
            required
            placeholder={t('add.placeholder')}
            value={url}
            aria-invalid={!!error}
            aria-describedby="url-hint"
            onInput={(e) => {
              setUrl(e.currentTarget.value);
              setCandidates([]);
              setError(undefined);
            }}
          />
          <button type="submit" class="btn btn-dark" disabled={busy || !url.trim()}>
            {t('add.find')}
          </button>
        </div>
        <span id="url-hint" class={error ? 'field-error' : 'field-hint'} role={error ? 'alert' : undefined}>
          {busy ? t('add.searching') : (error ?? t('add.urlHint'))}
        </span>
      </form>

      {candidates.length > 0 && (
        <div class="stack-s" role="radiogroup" aria-label={t('add.found', { n: candidates.length })}>
          <span class="label">{t('add.found', { n: candidates.length })}</span>
          {candidates.map((c, i) => (
            <button key={c.url} type="button" role="radio" aria-checked={picked === i} class="choice" onClick={() => setPicked(i)}>
              <span class="radio" aria-hidden="true" />
              <span class="choice-text">
                <span class="choice-title">{c.title ?? shortUrl(c.url)}</span>
                <span class="choice-meta">{shortUrl(c.url)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div class="stack-s">
        <label for="folder" class="label">
          {t('add.folder')}
        </label>
        <FolderSelect value={folder} onChange={setFolder} />
        {folder === NEW_FOLDER && (
          <input class="input" aria-label={t('add.newFolderName')} placeholder={t('add.newFolderName')} maxLength={100} value={folderName} onInput={(e) => setFolderName(e.currentTarget.value)} />
        )}
      </div>

      <button type="button" class="btn btn-primary btn-block" disabled={busy || !url.trim()} aria-busy={busy} onClick={() => submit()}>
        {busy ? t('add.searching') : t('add.submit')}
      </button>

      <div class="divider">{t('add.or')}</div>
      <a class="btn btn-outline btn-block" href="/feeds/add/platform">
        <Icon name="social" size={18} />
        {t('social.addTitle')}
      </a>
      <OpmlFileButton onDone={close} />
    </Sheet>
  );
}

/** /feeds/add: bảng thêm nguồn nằm trên danh sách nguồn. */
export function AddFeedPage() {
  return (
    <>
      <FeedsPage />
      <AddFeedSheet />
    </>
  );
}
