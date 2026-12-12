import { openDB, type IDBPDatabase, type IDBPTransaction, type StoreNames } from 'idb';
import type { RivoDB } from './schema';

export const DB_NAME = 'rivo';
export type Db = IDBPDatabase<RivoDB>;
type UpgradeTx = IDBPTransaction<RivoDB, StoreNames<RivoDB>[], 'versionchange'>;

/**
 * Migration theo phiên bản: phần tử thứ i nâng từ version i lên i+1.
 * Chỉ thêm vào cuối, không sửa migration đã phát hành.
 */
export const MIGRATIONS: ReadonlyArray<(db: Db, tx: UpgradeTx) => void> = [
  (db) => {
    db.createObjectStore('folders', { keyPath: 'id' });
    const feeds = db.createObjectStore('feeds', { keyPath: 'id' });
    feeds.createIndex('by_url', 'url', { unique: false });
    const articles = db.createObjectStore('articles', { keyPath: 'id' });
    articles.createIndex('by_feed_published', ['feedId', 'publishedAt']);
    articles.createIndex('by_published', 'publishedAt');
    // Chỉ bài đã lưu mới có savedAt, nên index này chỉ chứa bài đã lưu.
    const states = db.createObjectStore('states', { keyPath: 'articleId' });
    states.createIndex('by_saved', 'savedAt');
    db.createObjectStore('watermarks', { keyPath: 'feedId' });
    db.createObjectStore('settings', { keyPath: 'key' });
    db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
    db.createObjectStore('meta', { keyPath: 'key' });
  }
];

export const DB_VERSION = MIGRATIONS.length;

export function openRivoDb(name = DB_NAME): Promise<Db> {
  return openDB<RivoDB>(name, DB_VERSION, {
    upgrade(db, oldVersion, _newVersion, tx) {
      for (let v = oldVersion; v < DB_VERSION; v++) MIGRATIONS[v]?.(db, tx);
    },
    blocking() {
      // Tab khác cần nâng schema: đóng kết nối cũ để không chặn nó; tab này tải lại khi người dùng quay lại.
      dbPromise?.then((db) => db.close());
      dbPromise = undefined;
    }
  });
}

let dbPromise: Promise<Db> | undefined;

/** Kết nối dùng chung cho app. Test nên gọi openRivoDb với tên riêng. */
export function getDb(): Promise<Db> {
  dbPromise ??= openRivoDb();
  return dbPromise;
}
