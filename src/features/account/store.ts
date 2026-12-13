import { signal } from '@preact/signals';
import type PocketBase from 'pocketbase';
import { PB_URL } from '../../core/config';
import { getDb } from '../../core/db/db';
import { getMeta, getSetting, saveSetting, setMeta } from '../../core/db/repo';
import { backupJson, clearOutbox, localCounts, snapshotToOutbox, wipeSyncable, type ApplyResult } from '../../core/db/syncRepo';
import { PREFS_SETTING_KEY } from '../../core/prefsSync';
import { parsePrefs, prefs } from '../../core/prefs';
import { SyncEngine, resetCursors, type SyncStatus } from '../../core/sync/engine';
import { deviceName } from '../../core/sync/remote';
import { articlesChanged, refreshOne, reloadLibrary, feedById } from '../feeds/store';
import { AUTH_STORAGE_KEY, hasStoredSession, listDevices, loadPb, pbNow, syncClient, toUser, upsertDevice, type AccountUser, type DeviceRecord } from './client';

export const accountEnabled = !!PB_URL;
export const account = signal<AccountUser | null>(null);
/** Đã biết có đăng nhập hay không (phiên lưu trên máy được đọc xong): trang Tài khoản chờ cờ này mới chuyển hướng. */
export const accountReady = signal(!accountEnabled || !hasStoredSession());
export const syncStatus = signal<SyncStatus>({ phase: 'idle', pending: 0 });
export const devices = signal<DeviceRecord[]>([]);
export const thisDeviceId = signal<string | undefined>(undefined);

export interface Counts {
  feeds: number;
  saved: number;
  read: number;
}
/** Đăng nhập lần đầu trên máy đã có dữ liệu, tài khoản cũng có dữ liệu: chờ người dùng chọn. */
export const mergePending = signal<{ local: Counts; remote: Counts } | null>(null);

export type AuthErrorCode = 'invalid' | 'exists' | 'weak' | 'email' | 'rate' | 'network' | 'unavailable' | 'cancelled';

const DEVICE_KEY = 'sync.deviceId';
const DEVICE_USER_KEY = 'sync.deviceUser';
const VIA_KEY = 'sync.via';
const MERGED_KEY = 'sync.mergedFor';
export const BACKUP_KEY = 'sync.backup';

let engine: SyncEngine | undefined;

/** Lỗi SDK → mã hiển thị. Không bao giờ hiện thông báo thô từ server. */
export function authError(e: unknown): AuthErrorCode {
  const err = e as { status?: number; isAbort?: boolean; response?: { data?: Record<string, { code?: string }> } };
  if (err?.isAbort) return 'cancelled';
  if (err?.status === 429) return 'rate';
  if (err?.status === 0 || e instanceof TypeError) return 'network';
  const data = err?.response?.data ?? {};
  if (data.email?.code === 'validation_not_unique') return 'exists';
  if (data.email) return 'email';
  if (data.password) return 'weak';
  if (err?.status === 400 || err?.status === 401 || err?.status === 403) return 'invalid';
  if (typeof err?.status === 'number' && err.status >= 500) return 'unavailable';
  return 'network';
}

async function deviceId(): Promise<string> {
  const db = await getDb();
  let id = await getMeta<string>(db, DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    await setMeta(db, DEVICE_KEY, id);
  }
  thisDeviceId.value = id;
  return id;
}

/** Áp xong thay đổi từ server: nạp lại thư viện, tải bài cho nguồn mới, cập nhật tuỳ chọn. */
async function onApplied(res: ApplyResult): Promise<void> {
  if (res.settings.includes(PREFS_SETTING_KEY)) {
    const stored = await getSetting<unknown>(await getDb(), PREFS_SETTING_KEY);
    if (stored !== undefined) prefs.value = parsePrefs(JSON.stringify(stored));
  }
  await reloadLibrary();
  await articlesChanged();
  for (const id of res.newFeeds) {
    const f = feedById.value.get(id);
    if (f && navigator.onLine) void refreshOne(f).catch(() => undefined);
  }
}

async function startEngine(pb: PocketBase, user: AccountUser): Promise<void> {
  engine?.stop();
  const db = await getDb();
  engine = new SyncEngine(db, syncClient(pb, user.id), {
    onApplied: (r) => void onApplied(r),
    onStatus: (s) => (syncStatus.value = s),
    onAuthError: () => void logout({ remote: false })
  });
  await engine.start();
  void registerDevice(pb, user).catch(() => undefined);
}

/** Ghi nhận máy này; nếu máy này đã bị đăng xuất từ máy khác (bản ghi bị xoá) thì tự đăng xuất. */
async function registerDevice(pb: PocketBase, user: AccountUser): Promise<void> {
  const db = await getDb();
  const id = await deviceId();
  const list = await listDevices(pb, user.id);
  const registered = (await getMeta<string>(db, DEVICE_USER_KEY)) === user.id;
  if (registered && !list.some((d) => d.clientId === id)) {
    await logout({ remote: false });
    return;
  }
  const { name, platform } = deviceName(navigator.userAgent);
  const rid = await upsertDevice(pb, user.id, { clientId: id, name, platform, lastSeen: Date.now() });
  // Bị đăng xuất từ máy khác khi đang mở app.
  void pb.collection('devices').subscribe(rid, (e) => {
    if (e.action === 'delete') void logout({ remote: false });
  }).catch(() => undefined);
  await setMeta(db, DEVICE_USER_KEY, user.id);
  devices.value = await listDevices(pb, user.id);
}

/** Khởi động lúc mở app: chỉ tải SDK khi có phiên đăng nhập lưu trên máy. */
export async function initAccount(): Promise<void> {
  if (!accountEnabled) return;
  if (!hasStoredSession()) {
    // Chưa đăng nhập: outbox không cần giữ (lần đăng nhập đầu sẽ chụp lại toàn bộ dữ liệu), tránh phình mãi.
    await clearOutbox(await getDb()).catch(() => undefined);
    return;
  }
  try {
    const pb = await loadPb();
    const user = toUser(pb.authStore.record);
    if (!pb.authStore.isValid || !user) {
      pb.authStore.clear();
      return;
    }
    const db = await getDb();
    const via = (await getMeta<'google' | 'email'>(db, VIA_KEY)) ?? 'email';
    account.value = { ...user, via };
    accountReady.value = true;
    // Lần trước đăng nhập xong nhưng chưa chọn cách gộp: hỏi lại thay vì đồng bộ thẳng.
    if ((await getMeta<string>(db, MERGED_KEY)) !== user.id) await afterAuth(pb, via);
    else await startEngine(pb, user);
    // Làm mới token khi có mạng; 401 thì SDK tự xoá phiên, engine sẽ báo lỗi xác thực.
    if (navigator.onLine) void pb.collection('users').authRefresh().catch((e: unknown) => {
      if (authError(e) === 'invalid') void logout({ remote: false });
    });
  } catch {
    // Không tải được SDK (offline lần đầu…): app vẫn chạy trên máy.
  } finally {
    accountReady.value = true;
  }
}

async function remoteCounts(pb: PocketBase, userId: string): Promise<Counts> {
  const total = async (c: string, extra: string) =>
    (await pb.collection(c).getList(1, 1, { filter: pb.filter(`owner = {:owner} && ${extra}`, { owner: userId }), skipTotal: false })).totalItems;
  const [feeds, saved, read] = await Promise.all([total('feeds', 'deleted = false'), total('item_states', 'saved = true'), total('item_states', 'read = true')]);
  return { feeds, saved, read };
}

const isEmpty = (c: Counts) => !c.feeds && !c.saved && !c.read;

/** Sau khi xác thực: gộp tự động nếu một bên trống, không thì hỏi người dùng. Trả về true nếu cần hỏi. */
async function afterAuth(pb: PocketBase, via: 'google' | 'email'): Promise<boolean> {
  const user = toUser(pb.authStore.record);
  if (!user) throw new Error('no-user');
  const db = await getDb();
  await setMeta(db, VIA_KEY, via);
  account.value = { ...user, via };
  const [local, remote] = await Promise.all([localCounts(db), remoteCounts(pb, user.id)]);
  if (!isEmpty(local) && !isEmpty(remote)) {
    mergePending.value = { local, remote };
    return true;
  }
  await finishMerge(isEmpty(local) ? 'account' : 'merge');
  return false;
}

export async function login(email: string, password: string): Promise<{ needsMerge: boolean }> {
  const pb = await loadPb();
  await pb.collection('users').authWithPassword(email.trim(), password);
  return { needsMerge: await afterAuth(pb, 'email') };
}

export async function register(name: string, email: string, password: string): Promise<{ needsMerge: boolean }> {
  const pb = await loadPb();
  await pb.collection('users').create({ name: name.trim().slice(0, 100), email: email.trim(), password, passwordConfirm: password, emailVisibility: false });
  await pb.collection('users').authWithPassword(email.trim(), password);
  return { needsMerge: await afterAuth(pb, 'email') };
}

/** Phải gọi đồng bộ trong sự kiện bấm (SDK đã tải sẵn) để popup không bị chặn. */
export function loginGoogle(): Promise<{ needsMerge: boolean }> {
  const pb = pbNow();
  if (!pb) return Promise.reject(new Error('pb-not-loaded'));
  return pb.collection('users').authWithOAuth2({ provider: 'google' }).then(async () => ({ needsMerge: await afterAuth(pb, 'google') }));
}

export async function googleAvailable(): Promise<boolean> {
  try {
    const pb = await loadPb();
    const m = await pb.collection('users').listAuthMethods();
    return m.oauth2.enabled && m.oauth2.providers.some((p) => p.name === 'google');
  } catch {
    return false;
  }
}

/**
 * Hoàn tất lần đăng nhập đầu tiên trên máy này. Luôn sao lưu dữ liệu máy trước.
 * merge: giữ cả hai (đã đọc/đã lưu ở đâu cũng giữ). account: thay dữ liệu máy bằng dữ liệu tài khoản.
 */
export async function finishMerge(mode: 'merge' | 'account'): Promise<void> {
  const pb = await loadPb();
  const user = toUser(pb.authStore.record);
  if (!user) throw new Error('no-user');
  const db = await getDb();
  await setMeta(db, BACKUP_KEY, { at: Date.now(), json: await backupJson(db) });
  await resetCursors(db);
  const probe = new SyncEngine(db, syncClient(pb, user.id));
  if (mode === 'account') {
    await wipeSyncable(db);
    const res = await probe.pull();
    await onApplied(res);
    // Tài khoản chưa có tuỳ chọn giao diện: giữ tuỳ chọn hiện tại của máy này.
    if ((await getSetting(db, PREFS_SETTING_KEY)) === undefined) await saveSetting(db, PREFS_SETTING_KEY, prefs.value);
  } else {
    const res = await probe.pull(true);
    await snapshotToOutbox(db);
    await onApplied(res);
  }
  await setMeta(db, MERGED_KEY, user.id);
  mergePending.value = null;
  await startEngine(pb, user);
}

export function syncNow(): Promise<void> {
  return engine?.syncNow() ?? Promise.resolve();
}

export async function refreshDevices(): Promise<void> {
  const pb = pbNow();
  const user = account.value;
  if (!pb || !user) return;
  devices.value = await listDevices(pb, user.id);
}

/** Đăng xuất máy khác: xoá bản ghi thiết bị; máy đó tự đăng xuất ở lần đồng bộ sau. */
export async function removeDevice(id: string): Promise<void> {
  const pb = await loadPb();
  await pb.collection('devices').delete(id);
  devices.value = devices.value.filter((d) => d.id !== id);
}

/** Đăng xuất: giữ dữ liệu trên máy, dừng đồng bộ. remote=true thì gỡ cả bản ghi thiết bị trên server. */
export async function logout({ remote = true }: { remote?: boolean } = {}): Promise<void> {
  engine?.stop();
  engine = undefined;
  const pb = pbNow();
  const user = account.value;
  if (pb && user && remote) {
    const mine = devices.value.find((d) => d.clientId === thisDeviceId.value);
    if (mine) await pb.collection('devices').delete(mine.id).catch(() => undefined);
  }
  pb?.realtime.unsubscribe().catch(() => undefined);
  pb?.authStore.clear();
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
  const db = await getDb();
  await resetCursors(db);
  await clearOutbox(db);
  await db.delete('meta', DEVICE_USER_KEY);
  await db.delete('meta', MERGED_KEY);
  account.value = null;
  devices.value = [];
  mergePending.value = null;
  syncStatus.value = { phase: 'idle', pending: 0 };
}

/** Xoá tài khoản: server xoá mọi dữ liệu đồng bộ (cascade). Dữ liệu trên máy giữ nguyên. */
export async function deleteAccount(): Promise<void> {
  const pb = await loadPb();
  const user = account.value;
  if (!user) return;
  engine?.stop();
  await pb.collection('users').delete(user.id);
  await logout({ remote: false });
}

/** Bản sao toàn bộ dữ liệu trên máy (JSON). */
export async function exportJson(): Promise<string> {
  return backupJson(await getDb());
}
