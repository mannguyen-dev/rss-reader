import { computed } from '@preact/signals';
import { t, type MessageKey } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import type { SyncStatus } from '../../core/sync/engine';
import { account, syncStatus } from './store';

/** Dòng trạng thái đồng bộ cho màn Tài khoản. */
export function syncLine(s: SyncStatus): { title: string; sub: string; tone: 'ok' | 'busy' | 'warn' } {
  if (s.phase === 'syncing') return { title: t('sync.syncing'), sub: s.pending ? t('sync.pending', { n: s.pending }) : '', tone: 'busy' };
  if (s.phase === 'offline') return { title: t('sync.offline'), sub: s.pending ? t('sync.pending', { n: s.pending }) : '', tone: 'warn' };
  if (s.phase === 'error') return { title: t('sync.error'), sub: t(`sync.err.${s.error ?? 'network'}` as MessageKey), tone: 'warn' };
  return { title: t('sync.synced'), sub: s.lastSyncedAt ? t('sync.last', { time: relativeTime(s.lastSyncedAt) }) : t('sync.never'), tone: 'ok' };
}

/** Chữ ngắn ở chân thanh bên / danh sách: "Lưu trên máy này" hoặc trạng thái đồng bộ. */
export const syncShort = computed(() => {
  if (!account.value) return t('sync.local');
  const s = syncStatus.value;
  if (s.phase === 'syncing') return t('sync.syncing');
  if (s.phase === 'offline' || s.phase === 'error') return t('sync.error');
  return t('sync.synced');
});
