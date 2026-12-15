import { signal } from '@preact/signals';
import { useLayoutEffect } from 'preact/hooks';
import { t, type MessageKey } from '../core/i18n';
import { Sheet } from '../core/ui/Sheet';
import { STREAMS } from './nav';
import { togglePlayback } from '../features/player/store';

/** Bảng phím tắt đang mở (phím ? hoặc nút trên thanh bên). */
export const shortcutsOpen = signal(false);

// Phím 1–5: các dòng tin đúng thứ tự trên thanh bên. Chuỗi "g rồi phím" (kiểu Gmail) cho các trang khác.
export const GO_KEYS: Readonly<Record<string, { href: string; label: MessageKey }>> = {
  f: { href: '/feeds', label: 'nav.feeds' },
  a: { href: '/feeds/add', label: 'nav.addFeed' },
  s: { href: '/settings', label: 'nav.settings' }
};
const G_WINDOW_MS = 1500;

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

/** Đích điều hướng của một phím (sau `g` nếu `afterG`); undefined nếu phím không thuộc điều hướng. */
export function navTarget(key: string, afterG: boolean): string | undefined {
  if (afterG) return GO_KEYS[key.toLowerCase()]?.href;
  const n = Number(key);
  if (Number.isInteger(n) && n >= 1 && n <= STREAMS.length) return STREAMS[n - 1]!.href;
  if (key === '/') return '/search';
  return undefined;
}

/**
 * Phím tắt điều hướng toàn app. Nghe ở pha capture để phím sau `g` không lọt xuống phím tắt của màn đọc
 * (vd. `g s` là Cài đặt, không phải "lưu bài").
 */
export function useNavShortcuts(go: (href: string) => void): void {
  // Layout effect: phím có tác dụng ngay khi app vừa hiện, không chờ nhịp vẽ sau.
  useLayoutEffect(() => {
    let gAt = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector('dialog[open]')) return;
      // Màn chào mừng/đăng nhập không có điều hướng: không cho phím tắt nhảy ra khỏi luồng.
      if (/^\/(welcome|login)\b/.test(location.pathname)) return;
      const afterG = Date.now() - gAt < G_WINDOW_MS;
      gAt = 0;
      let href: string | undefined;
      let handled = true;
      if (afterG) href = navTarget(e.key, true);
      else if (e.key === 'g' || e.key === 'G') gAt = Date.now();
      else if (e.key === '?') shortcutsOpen.value = true;
      else if (e.key === 'p' || e.key === 'P') handled = togglePlayback();
      else {
        href = navTarget(e.key, false);
        handled = !!href;
      }
      if (!handled) return;
      e.preventDefault();
      e.stopPropagation();
      if (href) go(href);
      // autofocus chỉ có tác dụng lúc tải trang: tự đặt con trỏ vào ô tìm kiếm sau khi trang đã vẽ.
      if (href === '/search') focusSearch(20);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);
}

function focusSearch(tries: number): void {
  const input = document.querySelector<HTMLInputElement>('main input[type="search"]');
  if (input) input.focus();
  else if (tries > 0) requestAnimationFrame(() => focusSearch(tries - 1));
}

type Row = [keys: string[], label: string];

function Keys({ keys }: { keys: string[] }) {
  return (
    <span class="keys">
      {keys.map((k, i) =>
        k === '·' ? (
          <span key={i} class="keys-then">
            {t('keys.then')}
          </span>
        ) : (
          <kbd key={i}>{k}</kbd>
        )
      )}
    </span>
  );
}

/** Danh sách phím tắt: dùng chung cho bảng phím tắt (phím ?) và mục Phím tắt trong Cài đặt. */
export function ShortcutsList() {
  const nav: Row[] = [
    ...STREAMS.map((s, i): Row => [[String(i + 1)], t(s.label)]),
    ...Object.entries(GO_KEYS).map(([k, v]): Row => [['g', '·', k], t(v.label)]),
    [['/'], t('nav.search')],
    [['?'], t('keys.help')],
    [['p'], t('keys.play')]
  ];
  const list: Row[] = [
    [['j', 'k'], t('keys.select')],
    [['Enter', 'o'], t('keys.openSelected')],
    [['s'], t('keys.save')],
    [['m'], t('keys.mark')],
    [['⇧ A'], t('keys.markAllRead')],
    [['Esc'], t('keys.clearSelection')]
  ];
  const reader: Row[] = [
    [['j', 'k'], t('keys.nextPrev')],
    [['n', '↓'], t('keys.scrollDown')],
    [['u', '↑'], t('keys.scrollUp')],
    [['Space'], t('keys.pageDown')],
    [['⇧ Space'], t('keys.pageUp')],
    [['s'], t('keys.save')],
    [['m'], t('keys.mark')],
    [['o'], t('keys.open')],
    [['t'], t('keys.fullText')],
    [['f'], t('keys.focus')],
    [['Esc'], t('keys.exitFocus')]
  ];
  const section = (area: string, title: string, rows: Row[]) => (
    <section class={`keys-section keys-${area}`}>
      <h3>{title}</h3>
      <dl>
        {rows.map(([keys, label]) => (
          <div key={label} class="keys-row">
            <dt>{label}</dt>
            <dd>
              <Keys keys={keys} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <div class="keys-sheet">
      {section('nav', t('keys.nav'), nav)}
      {section('list', t('keys.list'), list)}
      {section('reader', t('keys.reader'), reader)}
    </div>
  );
}

export function ShortcutsSheet() {
  if (!shortcutsOpen.value) return null;
  return (
    <Sheet title={t('keys.title')} wide onClose={() => (shortcutsOpen.value = false)}>
      <ShortcutsList />
    </Sheet>
  );
}
