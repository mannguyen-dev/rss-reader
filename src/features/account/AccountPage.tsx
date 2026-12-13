import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t, type MessageKey } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { getDb } from '../../core/db/db';
import { getMeta } from '../../core/db/repo';
import { localCounts } from '../../core/db/syncRepo';
import { download } from '../../core/ui/download';
import { Icon } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { exportOpml, feeds, stats } from '../feeds/store';
import {
  BACKUP_KEY, account, accountReady, deleteAccount, devices, exportJson, finishMerge, logout, mergePending, refreshDevices, removeDevice, syncNow, syncStatus,
  thisDeviceId, type Counts
} from './store';
import { syncLine } from './status';

function CountsCol({ title, c, accent }: { title: string; c: Counts; accent?: boolean }) {
  return (
    <div class={`merge-col${accent ? ' merge-col-accent' : ''}`}>
      <span class="merge-col-title">{title}</span>
      <span>{t('count.feeds', { n: c.feeds })}</span>
      <span>{t('count.saved', { n: c.saved })}</span>
      <span>{t('count.read', { n: c.read })}</span>
    </div>
  );
}

/** Lần đầu đăng nhập trên máy đã có dữ liệu: gộp hay dùng dữ liệu tài khoản. */
function MergeSheet({ email, local, remote }: { email: string; local: Counts; remote: Counts }) {
  const [mode, setMode] = useState<'merge' | 'account'>('merge');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await finishMerge(mode);
    } catch {
      setBusy(false);
      showToast(t('merge.failed'));
    }
  };
  const opts: ['merge' | 'account', MessageKey, MessageKey][] = [
    ['merge', 'merge.merge', 'merge.mergeDesc'],
    ['account', 'merge.account', 'merge.accountDesc']
  ];
  return (
    // Bắt buộc chọn: Esc / bấm nền không đóng (vẫn có thể đăng xuất ở màn phía sau sau khi chọn).
    <Sheet label={t('merge.title')} onClose={() => undefined}>
      <div class="stack">
        <div class="stack-xs">
          <h2 class="sheet-title">{t('merge.title')}</h2>
          <p class="sheet-text">
            {t('merge.signedInAs')} <b>{email}</b>. {t('merge.choose')}
          </p>
        </div>
        <div class="merge-cols">
          <CountsCol title={t('merge.local')} c={local} />
          <CountsCol title={t('merge.remote')} c={remote} accent />
        </div>
        <div role="radiogroup" aria-label={t('merge.how')} class="stack-xs">
          {opts.map(([id, title, desc]) => (
            <button key={id} type="button" role="radio" aria-checked={mode === id} class="choice" onClick={() => setMode(id)}>
              <span class="radio" aria-hidden="true" />
              <span class="choice-text">
                <span class="choice-title">
                  {t(title)}
                  {id === 'merge' && <span class="tag tag-ok">{t('merge.recommended')}</span>}
                </span>
                <span class="choice-meta">{t(desc)}</span>
              </span>
            </button>
          ))}
        </div>
        <button type="button" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={() => void go()}>
          {busy ? t('auth.busy') : t(mode === 'merge' ? 'merge.ctaMerge' : 'merge.ctaAccount')}
        </button>
        <p class="choice-meta center">{t('merge.note')}</p>
      </div>
    </Sheet>
  );
}

function useLocalCounts(): Counts | undefined {
  const [c, setC] = useState<Counts>();
  const version = feeds.value.length + stats.value.saved;
  useEffect(() => {
    void getDb().then(localCounts).then(setC).catch(() => undefined);
  }, [version, syncStatus.value.lastSyncedAt]);
  return c;
}

export function AccountPage() {
  const { route } = useLocation();
  const user = account.value;
  const s = syncStatus.value;
  const counts = useLocalCounts();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState<{ at: number; json: string }>();

  const ready = accountReady.value;
  useEffect(() => {
    if (ready && !user) route('/login', true);
  }, [user, ready]);
  useEffect(() => {
    if (!user) return;
    void refreshDevices().catch(() => undefined);
    void getDb().then((db) => getMeta<{ at: number; json: string }>(db, BACKUP_KEY)).then(setBackup);
  }, [user?.id, mergePending.value]);
  if (!user) return null;

  const act = async (fn: () => Promise<void>, ok?: MessageKey) => {
    setBusy(true);
    try {
      await fn();
      if (ok) showToast(t(ok));
    } catch {
      showToast(t('account.failed'));
    }
    setBusy(false);
  };
  const exportAll = async () => {
    download('rivo-feeds.opml', exportOpml(), 'text/x-opml');
    download('rivo-data.json', await exportJson(), 'application/json');
  };
  const syncing = s.phase === 'syncing';
  const line = syncLine(s);

  return (
    <>
      <header class="page-header page-header-back">
        <a class="btn-icon" href="/settings" aria-label={t('common.back')}>
          <Icon name="back" />
        </a>
        <div class="page-title">
          <h1>{t('account.title')}</h1>
        </div>
      </header>
      <div class="settings account">
        <section class="card account-card">
          <span class="avatar" aria-hidden="true">{(user.name || user.email).charAt(0).toUpperCase()}</span>
          <div class="account-who">
            <span class="account-name">{user.name}</span>
            <span class="account-email">{user.email}</span>
            <span class="choice-meta">{t(user.via === 'google' ? 'account.via.google' : 'account.via.email')}</span>
          </div>
        </section>

        <section class="card stack-s" aria-live="polite">
          <div class="sync-row">
            <span class={`sync-dot sync-dot-${line.tone}`} aria-hidden="true" />
            <div class="grow">
              <span class="choice-title">{line.title}</span>
              <span class="choice-meta">{line.sub}</span>
            </div>
            <button type="button" class="btn btn-small btn-tonal" disabled={syncing} onClick={() => void syncNow()}>
              <Icon name="refresh" size={16} />
              {t('sync.now')}
            </button>
          </div>
          {counts && (
            <span class="choice-meta sync-counts">
              {[t('count.feeds', { n: counts.feeds }), t('count.saved', { n: counts.saved }), t('count.read', { n: counts.read }), t('account.settingsWord')].join(' · ')}
            </span>
          )}
        </section>

        <h2 class="section-title">{t('account.devices')}</h2>
        <section class="card card-flat device-list">
          {!devices.value.length && <p class="choice-meta pad">{t('account.loadingDevices')}</p>}
          {devices.value.map((d) => {
            const mine = d.clientId === thisDeviceId.value;
            const mobile = /iPhone|Android|iPad/.test(d.platform);
            return (
              <div key={d.id} class="device-row">
                <span class="icon-tile" aria-hidden="true">
                  <Icon name={mobile ? 'phone' : 'laptop'} size={20} />
                </span>
                <div class="grow">
                  <span class="choice-title">{d.name}</span>
                  <span class={`choice-meta${mine ? ' text-ok' : ''}`}>{mine ? t('account.thisDevice') : t('account.seen', { time: relativeTime(d.lastSeen) })}</span>
                </div>
                {!mine && (
                  <button type="button" class="btn btn-small btn-outline" disabled={busy} aria-label={t('account.removeDeviceLabel', { name: d.name })} onClick={() => void act(() => removeDevice(d.id), 'account.deviceRemoved')}>
                    {t('account.removeDevice')}
                  </button>
                )}
              </div>
            );
          })}
        </section>

        <section class="card stack-s">
          <button type="button" class="btn btn-outline btn-block" onClick={() => void exportAll()}>
            <Icon name="download" size={18} />
            {t('account.export')}
          </button>
          {backup && (
            <button type="button" class="btn btn-link" onClick={() => download('rivo-backup.json', backup.json, 'application/json')}>
              {t('account.backup')} · {relativeTime(backup.at)}
            </button>
          )}
          <div class="action-row">
            <button type="button" class="btn btn-outline" disabled={busy} onClick={() => void act(async () => { await logout(); route('/settings'); }, 'account.loggedOut')}>
              {t('account.logout')}
            </button>
            <button type="button" class="btn btn-outline btn-danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={18} />
              {t('account.delete')}
            </button>
          </div>
          {confirmDelete && (
            <div class="notice notice-danger stack-s" role="alertdialog" aria-label={t('account.delete')}>
              <p>{t('account.deleteConfirm')}</p>
              <div class="action-row">
                <button type="button" class="btn btn-outline" onClick={() => setConfirmDelete(false)}>
                  {t('account.cancel')}
                </button>
                <button type="button" class="btn btn-outline btn-danger" disabled={busy} onClick={() => void act(async () => { await deleteAccount(); route('/settings'); }, 'account.deleted')}>
                  {t('account.deleteForever')}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
      {mergePending.value && <MergeSheet email={user.email} {...mergePending.value} />}
    </>
  );
}
