import type PocketBase from 'pocketbase';
import type { RecordModel } from 'pocketbase';
import { PB_URL } from '../../core/config';
import type { SyncCollection } from '../../core/db/schema';
import type { SyncClient } from '../../core/sync/engine';
import { batchErrorStatus, remoteId, type RemoteRecord, type RemoteWrite } from '../../core/sync/remote';

// Lớp mỏng quanh SDK PocketBase. SDK (~11 KB gzip) chỉ tải khi người dùng mở đăng nhập hoặc đã đăng nhập.

export const AUTH_STORAGE_KEY = 'pocketbase_auth';

let pbPromise: Promise<PocketBase> | undefined;
let pbLoaded: PocketBase | undefined;

export function loadPb(): Promise<PocketBase> {
  if (!PB_URL) return Promise.reject(new Error('pb-disabled'));
  pbPromise ??= import('pocketbase').then(({ default: PB }) => {
    pbLoaded = new PB(PB_URL);
    // Không tự huỷ request trùng: engine tự tuần tự hoá, huỷ ngầm chỉ gây lỗi khó hiểu.
    pbLoaded.autoCancellation(false);
    return pbLoaded;
  });
  return pbPromise;
}

/** SDK đã tải xong (để mở popup Google đồng bộ trong sự kiện bấm, Safari mới không chặn). */
export function pbNow(): PocketBase | undefined {
  return pbLoaded;
}

/** Có phiên đăng nhập lưu trên máy (không cần tải SDK để biết). */
export function hasStoredSession(): boolean {
  try {
    return !!localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return false;
  }
}

export interface AccountUser {
  id: string;
  email: string;
  name: string;
  /** Đăng nhập bằng Google hay email (lưu trên máy để hiện ở màn Tài khoản). */
  via?: 'google' | 'email';
}

export function toUser(r: RecordModel | null | undefined): AccountUser | null {
  if (!r || typeof r.id !== 'string') return null;
  const email = typeof r.email === 'string' ? r.email : '';
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : email.split('@')[0] ?? '';
  return { id: r.id, email, name };
}

export interface DeviceRecord {
  id: string;
  clientId: string;
  name: string;
  platform: string;
  lastSeen: number;
}

/** Client đồng bộ thật cho SyncEngine. */
export function syncClient(pb: PocketBase, userId: string): SyncClient {
  return {
    userId,
    async list(c: SyncCollection, since: string) {
      const filter = since ? pb.filter('owner = {:owner} && updated >= {:since}', { owner: userId, since }) : pb.filter('owner = {:owner}', { owner: userId });
      return pb.collection(c).getFullList<RemoteRecord>({ filter, sort: 'updated', batch: 500 });
    },
    async upsert(writes: RemoteWrite[]) {
      const batch = pb.createBatch();
      for (const w of writes) batch.collection(w.collection).upsert({ id: w.id, ...w.body });
      try {
        await batch.send();
      } catch (e) {
        const status = batchErrorStatus(e);
        throw status === 429 ? Object.assign(new Error('rate-limited'), { status }) : e;
      }
    },
    async subscribe(c: SyncCollection, cb: (r: RemoteRecord) => void) {
      return pb.collection(c).subscribe<RemoteRecord>('*', (e) => cb(e.record));
    }
  };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export async function listDevices(pb: PocketBase, userId: string): Promise<DeviceRecord[]> {
  const rows = await pb.collection('devices').getFullList({ filter: pb.filter('owner = {:owner}', { owner: userId }), sort: '-lastSeen' });
  return rows.map((r) => ({
    id: r.id, clientId: String(r.clientId ?? ''), name: String(r.name ?? '').slice(0, 100), platform: String(r.platform ?? '').slice(0, 40), lastSeen: num(r.lastSeen)
  }));
}

export async function upsertDevice(pb: PocketBase, userId: string, d: Omit<DeviceRecord, 'id'>): Promise<string> {
  const id = await remoteId(userId, 'devices', d.clientId);
  const batch = pb.createBatch();
  batch.collection('devices').upsert({ id, owner: userId, ...d });
  await batch.send();
  return id;
}
