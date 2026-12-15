import type { Db } from '../db/db';
import type { SyncCollection } from '../db/schema';
import { getMeta, outboxListeners, peekOutbox, removeOutbox, setMeta } from '../db/repo';
import { applyRemote, backfillSavedSnapshots, countOutbox, withSavedSnapshot, type ApplyResult } from '../db/syncRepo';
import { SYNC_COLLECTIONS, coalesce, fromRemote, toRemote, type LocalFromRemote, type RemoteRecord, type RemoteWrite } from './remote';

// Đồng bộ: kéo (theo con trỏ `updated` của server) rồi đẩy (outbox, gộp theo bản ghi, theo lô).
// Không phụ thuộc SDK: client thật nằm ở features/account/client.ts, test dùng client giả.

export interface SyncClient {
  readonly userId: string;
  /** Mọi bản ghi của người dùng có updated >= since (chuỗi rỗng = tất cả), sắp theo updated. */
  list(collection: SyncCollection, since: string): Promise<RemoteRecord[]>;
  /** Upsert theo lô trong một transaction; lỗi có `status` (400 = dữ liệu bị từ chối). */
  upsert(writes: RemoteWrite[]): Promise<void>;
  /** Nghe thay đổi realtime; trả về hàm huỷ. */
  subscribe(collection: SyncCollection, cb: (r: RemoteRecord) => void): Promise<() => void>;
}

export interface SyncStatus {
  phase: 'idle' | 'syncing' | 'error' | 'offline';
  lastSyncedAt?: number;
  pending: number;
  /** Mã lỗi gần nhất: network | auth | server. */
  error?: string;
}

export interface SyncOptions {
  onApplied?: (res: ApplyResult) => void;
  onStatus?: (s: SyncStatus) => void;
  /** Lỗi xác thực (phiên hết hạn / bị đăng xuất từ máy khác). */
  onAuthError?: () => void;
  pushDelay?: number;
  now?: () => number;
  /** Chờ trước khi gửi lại khi server báo 429 (test truyền hàm không chờ). */
  sleep?: (ms: number) => Promise<void>;
}

export const BATCH_SIZE = 50;
/** Server báo quá nhiều request (429): chờ 1, 2, 4, 8, 16 giây rồi gửi lại; hết lượt thì báo lỗi, outbox giữ nguyên. */
const RATE_LIMIT_WAITS = [1000, 2000, 4000, 8000, 16000];
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const cursorKey = (c: SyncCollection) => `sync.cursor.${c}`;
export const LAST_SYNC_KEY = 'sync.lastAt';

const statusOf = (e: unknown): number | undefined => {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : undefined;
};

export class SyncEngine {
  private running: Promise<void> | undefined;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unsubs: (() => void)[] = [];
  private stopped = false;
  private status: SyncStatus = { phase: 'idle', pending: 0 };
  private readonly listener = () => this.schedulePush();
  private readonly onOnline = () => void this.syncNow();
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') void this.syncNow();
  };

  constructor(private readonly db: Db, private readonly client: SyncClient, private readonly opts: SyncOptions = {}) {}

  private now(): number {
    return (this.opts.now ?? Date.now)();
  }

  private setStatus(patch: Partial<SyncStatus>): void {
    this.status = { ...this.status, ...patch };
    this.opts.onStatus?.(this.status);
  }

  /** Kéo thay đổi từ server cho mọi collection. Trả về tổng hợp những gì đã đổi trên máy. */
  async pull(union = false): Promise<ApplyResult> {
    const total: ApplyResult = { changed: 0, newFeeds: [], settings: [] };
    for (const c of SYNC_COLLECTIONS) {
      const since = (await getMeta<string>(this.db, cursorKey(c))) ?? '';
      const records = await this.client.list(c, since);
      if (!records.length) continue;
      const items = records.map((r) => fromRemote(c, r)).filter((x): x is LocalFromRemote => !!x);
      const res = await applyRemote(this.db, items, { union });
      total.changed += res.changed;
      total.newFeeds.push(...res.newFeeds);
      total.settings.push(...res.settings);
      // Con trỏ là `updated` lớn nhất đã thấy; lần sau lọc >= nên bản ghi cùng mili-giây không bị sót (áp lại vô hại).
      const max = records.reduce((m, r) => (r.updated > m ? r.updated : m), since);
      await setMeta(this.db, cursorKey(c), max);
    }
    return total;
  }

  /** Đẩy outbox lên server cho tới khi hết. */
  async push(): Promise<void> {
    for (;;) {
      const entries = await peekOutbox(this.db, 500);
      if (!entries.length) return;
      const groups = coalesce(entries);
      const ready: { write: RemoteWrite; seqs: number[] }[] = [];
      const skip: number[] = [];
      for (const g of groups) {
        const write = await toRemote(this.client.userId, await withSavedSnapshot(this.db, g.latest));
        if (write) ready.push({ write, seqs: g.seqs });
        else skip.push(...g.seqs);
      }
      if (skip.length) await removeOutbox(this.db, skip);
      for (let i = 0; i < ready.length; i += BATCH_SIZE) {
        const chunk = ready.slice(i, i + BATCH_SIZE);
        await this.sendChunk(chunk);
        await removeOutbox(this.db, chunk.flatMap((x) => x.seqs));
      }
    }
  }

  /** Cả lô bị từ chối vì một bản ghi hỏng (400): gửi từng cái, bỏ cái server không nhận để không kẹt mãi. */
  private async sendChunk(chunk: { write: RemoteWrite }[]): Promise<void> {
    try {
      await this.upsert(chunk.map((x) => x.write));
    } catch (e) {
      if (statusOf(e) !== 400) throw e;
      for (const x of chunk) {
        try {
          await this.upsert([x.write]);
        } catch (err) {
          if (statusOf(err) !== 400) throw err;
        }
      }
    }
  }

  /** Upsert, gặp 429 thì chờ rồi gửi lại (lần gộp đầu có thể vượt giới hạn tốc độ của server). */
  private async upsert(writes: RemoteWrite[]): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.client.upsert(writes);
      } catch (e) {
        if (statusOf(e) !== 429 || attempt >= RATE_LIMIT_WAITS.length || this.stopped) throw e;
        await (this.opts.sleep ?? wait)(RATE_LIMIT_WAITS[attempt]!);
      }
    }
  }

  /** Kéo rồi đẩy; gọi chồng nhau thì gộp thành một lượt nữa sau lượt đang chạy. */
  syncNow(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.run().finally(() => {
      this.running = undefined;
      if (this.again && !this.stopped) {
        this.again = false;
        void this.syncNow();
      }
    });
    return this.running;
  }

  private async run(): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus({ phase: 'offline', pending: await countOutbox(this.db) });
      return;
    }
    this.setStatus({ phase: 'syncing', error: undefined });
    try {
      const res = await this.pull();
      if (res.changed) this.opts.onApplied?.(res);
      await this.push();
      const at = this.now();
      await setMeta(this.db, LAST_SYNC_KEY, at);
      this.setStatus({ phase: 'idle', lastSyncedAt: at, pending: await countOutbox(this.db) });
    } catch (e) {
      const s = statusOf(e);
      const error = s === 401 || s === 403 ? 'auth' : s && s >= 400 ? 'server' : 'network';
      this.setStatus({ phase: 'error', error, pending: await countOutbox(this.db).catch(() => 0) });
      if (error === 'auth') this.opts.onAuthError?.();
    }
  }

  schedulePush(): void {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.syncNow(), this.opts.pushDelay ?? 1500);
  }

  /** Lượt đầu, nghe realtime, hẹn giờ khi có thay đổi trên máy, khi có mạng lại và khi quay lại app. */
  async start(): Promise<void> {
    this.stopped = false;
    // Bài lưu trước khi có tóm tắt đồng bộ (ADR-021): gửi bù một lần.
    await backfillSavedSnapshots(this.db).catch(() => 0);
    this.setStatus({ lastSyncedAt: await getMeta<number>(this.db, LAST_SYNC_KEY), pending: await countOutbox(this.db) });
    outboxListeners.add(this.listener);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      document.addEventListener('visibilitychange', this.onVisible);
    }
    await this.syncNow();
    for (const c of SYNC_COLLECTIONS) {
      try {
        const off = await this.client.subscribe(c, (r) => void this.onRealtime(c, r));
        if (this.stopped) off();
        else this.unsubs.push(off);
      } catch {
        // Không có realtime (mạng chặn SSE…): vẫn đồng bộ khi mở app / có thay đổi.
      }
    }
  }

  private async onRealtime(c: SyncCollection, r: RemoteRecord): Promise<void> {
    if (this.stopped) return;
    const item = fromRemote(c, r);
    if (!item) return;
    const res = await applyRemote(this.db, [item]);
    if (res.changed) this.opts.onApplied?.(res);
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
    outboxListeners.delete(this.listener);
    for (const off of this.unsubs.splice(0)) off();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      document.removeEventListener('visibilitychange', this.onVisible);
    }
  }
}

/** Xoá con trỏ kéo (đăng xuất / đổi tài khoản): lần đăng nhập sau kéo lại từ đầu. */
export async function resetCursors(db: Db): Promise<void> {
  for (const c of SYNC_COLLECTIONS) await db.delete('meta', cursorKey(c));
  await db.delete('meta', LAST_SYNC_KEY);
}
