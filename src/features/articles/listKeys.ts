// Phím tắt trên danh sách bài (kiểu Feedly/Inoreader): j/k chọn bài, Enter/o mở, s lưu, m đã đọc, Shift+A đọc hết.
// Phím điều hướng toàn app (1–5, g…, /, ?, p) nghe ở pha capture trong app/shortcuts.tsx nên không đụng nhau.
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect } from 'preact/hooks';
import type { StreamItem } from '../../core/db/repo';
import { reading } from '../reader/store';
import { toggleRead, toggleSaved } from './ArticleCard';
import { items } from './store';

/** Bài đang được chọn bằng bàn phím. Giữ theo id vì danh sách tải lại khi đánh dấu đọc/lưu. */
export const selectedId = signal<string | null>(null);
let lastIndex = -1;

/** Id kế tiếp khi bấm j (dir 1) / k (dir -1). Chưa chọn (hoặc bài đã chọn không còn) → bài đầu. */
export function stepSelection(ids: readonly string[], current: string | null, dir: 1 | -1): string | undefined {
  if (!ids.length) return undefined;
  const i = current ? ids.indexOf(current) : -1;
  if (i < 0) return ids[0];
  return ids[Math.max(0, Math.min(ids.length - 1, i + dir))];
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

function selectedCardLink(): HTMLAnchorElement | null {
  return document.querySelector<HTMLAnchorElement>('.article-list .card-wrap.is-selected .a-card');
}

export function useListShortcuts(open: (id: string) => void, markAll: () => void): void {
  // Quay lại từ màn đọc: chọn sẵn bài vừa đọc để j/k đi tiếp từ đó.
  useLayoutEffect(() => {
    const last = reading.value?.article.id;
    if (last) selectedId.value = last;
  }, []);

  // Layout effect: phím có tác dụng ngay khi danh sách vừa hiện (vd. j ngay sau khi quay lại từ màn đọc).
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector('dialog[open]')) return;
      const list = items.value;
      const ids = list.map((it) => it.article.id);
      const sel = selectedId.value && ids.includes(selectedId.value) ? selectedId.value : null;
      const item: StreamItem | undefined = sel ? list.find((it) => it.article.id === sel) : undefined;
      const key = e.key;
      let handled = true;
      if (key === 'j' || key === 'k') {
        const next = stepSelection(ids, sel, key === 'j' ? 1 : -1);
        if (next) selectedId.value = next;
        else handled = false;
      } else if (key === 'Enter' || key === 'o') {
        // Enter trên nút/link khác (bộ lọc, Tải thêm…) giữ hành vi gốc.
        const onCard = e.target === document.body || e.target === selectedCardLink();
        const target = sel ?? ids[0];
        if ((key === 'Enter' && !onCard) || !target) handled = false;
        else {
          selectedId.value = target;
          open(target);
        }
      } else if ((key === 's' || key === 'm') && item) {
        if (key === 's') toggleSaved(item);
        else toggleRead(item);
      } else if (key === 'A' && e.shiftKey) {
        markAll();
      } else if (key === 'Escape' && sel) {
        selectedId.value = null;
        (document.activeElement as HTMLElement | null)?.blur();
      } else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, markAll]);

  // Bài đã chọn biến khỏi danh sách (vd. bấm m trong bộ lọc Chưa đọc): chọn bài đứng ở đúng vị trí đó.
  const list = items.value;
  useEffect(() => {
    const ids = list.map((it) => it.article.id);
    const cur = selectedId.value;
    if (!cur || ids.includes(cur)) return;
    selectedId.value = lastIndex >= 0 && ids.length ? ids[Math.min(lastIndex, ids.length - 1)]! : null;
  }, [list]);

  // Bài được chọn: đưa vào tầm nhìn và giữ focus để Enter, Tab, trình đọc màn hình đi đúng chỗ.
  const sel = selectedId.value;
  useEffect(() => {
    lastIndex = sel ? list.findIndex((it) => it.article.id === sel) : -1;
    const link = selectedCardLink();
    if (!link) return;
    if (document.activeElement !== link) link.focus({ preventScroll: true });
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    link.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [sel]);
}
