import { t, type MessageKey } from '../../core/i18n';
import { prefs, setPref, type Lang, type ThemeChoice } from '../../core/prefs';
import { Icon } from '../../core/ui/Icon';
import { PageHeader } from '../../core/ui/parts';
import { ACCENTS } from '../../core/ui/tokens';
import { resolvedTheme } from '../../core/ui/theme';

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} class="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const THEME_KEYS: readonly ThemeChoice[] = ['light', 'sepia', 'dark', 'auto'];

export function SettingsPage() {
  const p = prefs.value;
  const dark = resolvedTheme.value === 'dark';
  const accentName = (id: string) => t(`accent.${id}` as MessageKey);
  return (
    <>
      <PageHeader title={t('nav.settings')} />
      <div class="settings">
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
        </section>
        <p class="hint">{t('settings.version', { version: __APP_VERSION__ })}</p>
      </div>
    </>
  );
}
