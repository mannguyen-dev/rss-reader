import { formatClock } from '../../core/feed/chapters';
import { t } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';
import { closePlayer, currentTime, duration, playing, seekBy, toggle, track } from './store';

/**
 * Thanh phát nhỏ: hiện khi đang có tập nghe và không ở màn của chính tập đó.
 * - `float`: nổi ở đáy màn hình (mobile, tablet).
 * - `docked`: nằm trong thanh chân màn đọc, ngay trên các nút (không nổi đè lên chữ).
 * - `side`: thẻ "Đang phát" trong sidebar desktop, ngay trên dòng đồng bộ — không đè nút nào.
 */
export type MiniVariant = 'float' | 'docked' | 'side';

const VARIANT_CLASS: Record<MiniVariant, string> = {
  float: 'mini-player mini-float',
  docked: 'mini-player mini-docked',
  side: 'mini-player mini-side'
};

export function MiniPlayer({ path, variant = 'float' }: { path: string; variant?: MiniVariant }) {
  const tr = track.value;
  if (!tr || path === `/a/${tr.articleId}`) return null;
  const clock = formatClock(currentTime.value) + (duration.value ? ` / ${formatClock(duration.value)}` : '');
  const pct = duration.value ? Math.min(100, (currentTime.value / duration.value) * 100) : 0;
  return (
    <div class={VARIANT_CLASS[variant]} role="region" aria-label={t('media.miniPlayer')}>
      <a class="mini-info" href={`/a/${tr.articleId}`}>
        {tr.image ? <img src={tr.image} alt="" referrerpolicy="no-referrer" /> : <span class="mini-art"><Icon name="media" size={20} /></span>}
        <span class="choice-text">
          <span class="choice-title">{tr.title}</span>
          <span class="choice-meta">
            <span class="mini-feed">{tr.feedTitle}</span><span class="mini-sep"> · </span><span class="mini-clock">{clock}</span>
          </span>
        </span>
      </a>
      {variant === 'side' ? (
        <div class="mini-controls">
          <button type="button" class="btn-icon mini-skip" aria-label={t('media.back15')} onClick={() => seekBy(-15)}>
            −15
          </button>
          <button type="button" class="btn-icon mini-play" aria-label={playing.value ? t('media.pause') : t('media.play')} onClick={() => void toggle()}>
            <Icon name={playing.value ? 'pause' : 'play'} size={18} />
          </button>
          <button type="button" class="btn-icon mini-skip" aria-label={t('media.fwd30')} onClick={() => seekBy(30)}>
            +30
          </button>
          <button type="button" class="btn-icon" aria-label={t('media.close')} onClick={() => void closePlayer()}>
            <Icon name="close" size={18} />
          </button>
        </div>
      ) : (
        <>
          <button type="button" class="btn-icon" aria-label={playing.value ? t('media.pause') : t('media.play')} onClick={() => void toggle()}>
            <Icon name={playing.value ? 'pause' : 'play'} />
          </button>
          <button type="button" class="btn-icon" aria-label={t('media.close')} onClick={() => void closePlayer()}>
            <Icon name="close" size={20} />
          </button>
        </>
      )}
      <span class="mini-progress" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}
