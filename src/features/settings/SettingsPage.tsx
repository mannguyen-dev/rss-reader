import { useEffect, useState } from 'preact/hooks';
import { lang, t, type MessageKey } from '../../core/i18n';
import {
  FONT_SIZE_MAX, FONT_SIZE_MIN, KEEP_DAYS, prefs, setPref, type KeepDays, type Lang, type ReaderFont, type ReaderTheme, type ThemeChoice
} from '../../core/prefs';
import { download } from '../../core/ui/download';
import { Icon } from '../../core/ui/Icon';
import { showToast } from '../../core/ui/toast';
import { exportOpml, feeds, pruneOld } from '../feeds/store';
import { canInstall, offerOpen } from '../install/install';
import { PageHeader, Segmented } from '../../core/ui/parts';
import { ACCENTS } from '../../core/ui/tokens';
import { resolvedTheme } from '../../core/ui/theme';
import { account, accountEnabled } from '../account/store';
import { ShortcutsList } from '../../app/shortcuts';
import { Switch } from '../../core/ui/parts';
import { LegalLinks } from '../legal/LegalPage';
import { syncShort } from '../account/status';
import { errorReportsOn, monitoringAvailable, setErrorReports } from '../../core/monitoring';
import { rangeFill } from '../../core/ui/range';

const THEME_KEYS: readonly ThemeChoice[] = ['light', 'sepia', 'dark', 'auto'];
const READER_THEMES: readonly ReaderTheme[] = ['auto', 'light', 'sepia', 'dark'];


function formatBytes(n: number): string {
  const mb = n / 1_048_576;
  return new Intl.NumberFormat(lang.value, { style: 'unit', unit: mb >= 1 ? 'megabyte' : 'kilobyte', maximumFractionDigits: 1 }).format(mb >= 1 ? mb : n / 1024);
}

/** Dung lượng IndexedDB + cache đang dùng (trình duyệt ước tính). */
function useStorageUsed(): number | undefined {
  const [used, setUsed] = useState<number>();
  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => setUsed(e.usage)).catch(() => undefined);
  }, []);
  return used;
}

export function SettingsPage() {
  const p = prefs.value;
  const dark = resolvedTheme.value === 'dark';
  const accentName = (id: string) => t(`accent.${id}` as MessageKey);
  const used = useStorageUsed();
  const prune = async () => showToast(t('settings.pruned', { n: await pruneOld(p.keepDays) }));
  return (
    <>
      <PageHeader title={t('nav.settings')} />
      <div class="settings">
        {accountEnabled && (
          <a class="card switch-row account-row" href={account.value ? '/account' : '/login'}>
            <span class="icon-tile" aria-hidden="true">
              <Icon name={account.value ? 'cloud' : 'user'} />
            </span>
            <span class="choice-text">
              <span class="choice-title">{t('account.row')}</span>
              <span class="choice-meta">{account.value ? `${account.value.email} · ${syncShort.value}` : t('account.rowHint')}</span>
            </span>
            <Icon name="chevron" />
          </a>
        )}
        <h2 class="section-title">{t('settings.appearance')}</h2>
        <section class="card stack">
          <div class="field">
            <div class="field-head">
              <span>{t('settings.language')}</span>
              <small>{t('settings.languageHint')}</small>
            </div>
            <Segmented<Lang>
              label={t('settings.language')}
              value={p.lang}
              options={[
                ['vi', 'Tiếng Việt'],
                ['en', 'English']
              ]}
              onChange={(v) => setPref('lang', v)}
            />
          </div>
          <div class="field">
            <div class="field-head">
              <span>{t('settings.theme')}</span>
            </div>
            <Segmented<ThemeChoice>
              label={t('settings.theme')}
              value={p.theme}
              options={THEME_KEYS.map((k) => [k, t(`settings.theme.${k}` as MessageKey)] as [ThemeChoice, string])}
              onChange={(v) => setPref('theme', v)}
            />
          </div>
          <div class="field">
            <div class="field-head">
              <span>{t('settings.accent')}</span>
              <small class="accent-name">{accentName(p.accent)}</small>
            </div>
            <div role="radiogroup" aria-label={t('settings.accent')} class="swatches">
              {ACCENTS.map((a) => {
                const on = a.id === p.accent;
                const color = dark ? a.dark : a.light;
                return (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={accentName(a.id)}
                    class="swatch"
                    style={{ background: color, color: dark ? '#15171a' : '#ffffff', boxShadow: on ? `0 0 0 2px var(--surface), 0 0 0 4px ${color}` : 'none' }}
                    onClick={() => setPref('accent', a.id)}
                  >
                    {on && <Icon name="check" size={18} stroke={3} />}
                  </button>
                );
              })}
            </div>
          </div>
          <Switch label={t('settings.feedIcons')} hint={t('settings.feedIconsHint')} on={p.feedIcons} onChange={(v) => setPref('feedIcons', v)} />
        </section>
        <h2 class="section-title">{t('settings.reading')}</h2>
        <section class="card stack">
          <div class="field">
            <div class="field-head">
              <span>{t('settings.readerTheme')}</span>
            </div>
            <Segmented<ReaderTheme>
              label={t('settings.readerTheme')}
              value={p.readerTheme}
              options={READER_THEMES.map((k) => [k, t(`reader.theme.${k}`)] as [ReaderTheme, string])}
              onChange={(v) => setPref('readerTheme', v)}
            />
          </div>
          <div class="field">
            <div class="field-head">
              <label for="font-size">{t('settings.fontSize')}</label>
              <small>{p.fontSize} px</small>
            </div>
            <div class="display-size">
              <span aria-hidden="true" class="size-a">A</span>
              <input
                id="font-size" type="range" min={FONT_SIZE_MIN} max={FONT_SIZE_MAX} step={1} value={p.fontSize}
                style={rangeFill(p.fontSize, FONT_SIZE_MIN, FONT_SIZE_MAX)}
                onInput={(e) => setPref('fontSize', Number((e.target as HTMLInputElement).value))}
              />
              <span aria-hidden="true" class="size-a size-a-big">A</span>
            </div>
          </div>
          <div class="field">
            <label class="field-head" for="font">
              <span>{t('settings.font')}</span>
            </label>
            <select id="font" class="input" value={p.readerFont} onChange={(e) => setPref('readerFont', (e.target as HTMLSelectElement).value as ReaderFont)}>
              <option value="serif">{t('settings.font.serif')}</option>
              <option value="sans">{t('settings.font.sans')}</option>
            </select>
          </div>
        </section>

        <h2 class="section-title">{t('keys.title')}</h2>
        <section class="card stack keys-card">
          <p class="field-hint">{t('keys.settingsHint')}</p>
          <ShortcutsList />
        </section>

        <h2 class="section-title">{t('settings.storage')}</h2>
        <section class="card stack">
          <Switch label={t('settings.autoRefresh')} hint={t('settings.autoRefreshHint')} on={p.autoRefresh} onChange={(v) => setPref('autoRefresh', v)} />
          <div class="field">
            <label class="field-head" for="keep">
              <span>{t('settings.keep')}</span>
            </label>
            <select id="keep" class="input" value={String(p.keepDays)} onChange={(e) => setPref('keepDays', Number((e.target as HTMLSelectElement).value) as KeepDays)}>
              {KEEP_DAYS.map((d) => (
                <option key={d} value={String(d)}>
                  {t('settings.keepDays', { n: d })}
                </option>
              ))}
            </select>
            <small class="field-hint">{t('settings.keepHint')}</small>
          </div>
        </section>

        <h2 class="section-title">{t('settings.data')}</h2>
        <section class="card stack">
          {monitoringAvailable && (
            <Switch label={t('settings.errorReports')} hint={t('settings.errorReportsHint')} on={errorReportsOn.value} onChange={setErrorReports} />
          )}
          {canInstall.value && (
            <button type="button" class="switch-row" onClick={() => (offerOpen.value = true)}>
              <span class="choice-text">
                <span class="choice-title">{t('settings.install')}</span>
                <span class="choice-meta">{t('settings.installHint')}</span>
              </span>
              <Icon name="download" />
            </button>
          )}
          <div class="action-row">
            <button type="button" class="btn btn-outline" disabled={!feeds.value.length} onClick={() => download('rivo-feeds.opml', exportOpml(), 'text/x-opml')}>
              <Icon name="download" size={18} />
              {t('settings.exportOpml')}
            </button>
            <button type="button" class="btn btn-outline" onClick={() => void prune()}>
              <Icon name="trash" size={18} />
              {t('settings.prune')}
            </button>
          </div>
        </section>
        <p class="hint">
          {used !== undefined && `${t('settings.used', { size: formatBytes(used) })} · `}
          {t('settings.version', { version: __APP_VERSION__ })} · <LegalLinks />
        </p>
      </div>
    </>
  );
}
