import { formatClock } from '../../core/feed/chapters';
import { t } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';
import { closePlayer, currentTime, duration, playing, toggle, track } from './store';

/**
 * Thanh phát nhỏ: hiện khi đang có tập nghe và không ở màn của chính tập đó.
 * `docked`: nằm trong thanh chân màn đọc, ngay trên các nút (không nổi đè lên chữ).
 */
export function MiniPlayer({ path, docked = false }: { path: string; docked?: boolean }) {
  const tr = track.value;
  if (!tr || path === `/a/${tr.articleId}`) return null;
  const clock = formatClock(currentTime.value) + (duration.value ? ` / ${formatClock(duration.value)}` : '');
  const pct = duration.value ? Math.min(100, (currentTime.value / duration.value) * 100) : 0;
  return (
    <div class={docked ? 'mini-player mini-docked' : 'mini-player'} role="region" aria-label={t('media.miniPlayer')}>
      <a class="mini-info" href={`/a/${tr.articleId}`}>
        {tr.image ? <img src={tr.image} alt="" referrerpolicy="no-referrer" /> : <span class="mini-art"><Icon name="media" size={20} /></span>}
        <span class="choice-text">
          <span class="choice-title">{tr.title}</span>
          <span class="choice-meta">
            <span class="mini-feed">{tr.feedTitle}</span><span class="mini-sep"> · </span><span class="mini-clock">{clock}</span>
          </span>
        </span>
      </a>
      <button type="button" class="btn-icon" aria-label={playing.value ? t('media.pause') : t('media.play')} onClick={() => void toggle()}>
        <Icon name={playing.value ? 'pause' : 'play'} />
      </button>
      <button type="button" class="btn-icon" aria-label={t('media.close')} onClick={() => void closePlayer()}>
        <Icon name="close" size={20} />
      </button>
      <span class="mini-progress" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}
