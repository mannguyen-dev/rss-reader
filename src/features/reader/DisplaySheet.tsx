import { t } from '../../core/i18n';
import { FONT_SIZE_MAX, FONT_SIZE_MIN, prefs, setPref, type AccentId, type ReaderFont, type ReaderTheme } from '../../core/prefs';
import { Icon } from '../../core/ui/Icon';
import { Sheet } from '../../core/ui/Sheet';
import { THEMES, accentById, onAccent } from '../../core/ui/tokens';
import { rangeFill } from '../../core/ui/range';

const THEME_ORDER: readonly ReaderTheme[] = ['auto', 'light', 'sepia', 'dark'];
const FONTS: readonly ReaderFont[] = ['serif', 'sans'];

/** Biến CSS cho vùng đọc khi chọn chủ đề đọc khác chủ đề app. 'auto' = dùng biến của app. */
export function readerVars(theme: ReaderTheme, accentId: AccentId): Record<string, string> | undefined {
  if (theme === 'auto') return undefined;
  const c = THEMES[theme];
  const a = accentById(accentId);
  return {
    '--bg': c.readBg, '--surface': c.surface, '--surface-2': c.surface2, '--text': c.text, '--muted': c.muted,
    '--line': c.line, '--read-bg': c.readBg, '--read-text': c.readText,
    '--accent': theme === 'dark' ? a.dark : a.light, '--on-accent': onAccent(theme),
    colorScheme: theme === 'dark' ? 'dark' : 'light'
  };
}

export function DisplaySheet({ onClose }: { onClose: () => void }) {
  const p = prefs.value;
  return (
    <Sheet title={t('reader.display')} onClose={onClose}>
      <div class="display-group" role="radiogroup" aria-label={t('reader.theme')}>
        <span class="display-label">{t('reader.theme')}</span>
        <div class="segmented">
          {THEME_ORDER.map((th) => (
            <button key={th} type="button" role="radio" aria-checked={p.readerTheme === th} onClick={() => setPref('readerTheme', th)}>
              {t(`reader.theme.${th}`)}
            </button>
          ))}
        </div>
      </div>
      <div class="display-group">
        <span class="display-label" id="fs-label">
          {t('reader.fontSize')} · {p.fontSize}px
        </span>
        <div class="display-size" role="group" aria-labelledby="fs-label">
          <button type="button" class="btn btn-outline" aria-label={t('reader.smaller')} disabled={p.fontSize <= FONT_SIZE_MIN} onClick={() => setPref('fontSize', p.fontSize - 1)}>
            <Icon name="minus" size={18} />
          </button>
          <input
            type="range" min={FONT_SIZE_MIN} max={FONT_SIZE_MAX} step={1} value={p.fontSize} aria-label={t('reader.fontSize')}
            style={rangeFill(p.fontSize, FONT_SIZE_MIN, FONT_SIZE_MAX)}
            onInput={(e) => setPref('fontSize', Number((e.target as HTMLInputElement).value))}
          />
          <button type="button" class="btn btn-outline" aria-label={t('reader.larger')} disabled={p.fontSize >= FONT_SIZE_MAX} onClick={() => setPref('fontSize', p.fontSize + 1)}>
            <Icon name="plus" size={18} />
          </button>
        </div>
      </div>
      <div class="display-group" role="radiogroup" aria-label={t('reader.font')}>
        <span class="display-label">{t('reader.font')}</span>
        <div class="segmented">
          {FONTS.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={p.readerFont === f} data-font={f} onClick={() => setPref('readerFont', f)}>
              {t(`reader.font.${f}`)}
            </button>
          ))}
        </div>
      </div>
      <p class="display-preview" data-font={p.readerFont} style={{ ...readerVars(p.readerTheme, p.accent), fontSize: `${p.fontSize}px` }}>
        {t('reader.preview')}
      </p>
    </Sheet>
  );
}
