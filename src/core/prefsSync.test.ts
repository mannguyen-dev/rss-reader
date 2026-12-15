import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openRivoDb } from './db/db';
import { getSetting, peekOutbox, saveSetting } from './db/repo';
import { DEFAULT_PREFS, prefs } from './prefs';
import { PREFS_SETTING_KEY, startPrefsSync } from './prefsSync';

const flush = () => new Promise((r) => setTimeout(r, 20));

describe('startPrefsSync', () => {
  it('ghi tuỳ chọn vào settings và outbox khi đổi', async () => {
    const db = await openRivoDb('prefs-1');
    prefs.value = { ...DEFAULT_PREFS };
    const stop = await startPrefsSync(db, true);
    prefs.value = { ...DEFAULT_PREFS, lang: 'en' };
    await flush();
    expect(await getSetting(db, PREFS_SETTING_KEY)).toMatchObject({ lang: 'en' });
    expect((await peekOutbox(db)).map((e) => e.recordId)).toEqual([PREFS_SETTING_KEY, PREFS_SETTING_KEY]);
    stop();
    db.close();
  });

  it('khôi phục từ IndexedDB khi localStorage trống, bỏ giá trị lạ', async () => {
    const db = await openRivoDb('prefs-2');
    await saveSetting(db, PREFS_SETTING_KEY, { lang: 'en', theme: 'sepia', accent: 'evil' });
    prefs.value = { ...DEFAULT_PREFS };
    const stop = await startPrefsSync(db, false);
    expect(prefs.value).toEqual({ ...DEFAULT_PREFS, lang: 'en', theme: 'sepia', accent: 'orange' });
    stop();
    db.close();
  });
});
