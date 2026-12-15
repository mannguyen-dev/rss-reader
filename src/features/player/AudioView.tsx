import { useLayoutEffect } from 'preact/hooks';
import type { StreamItem } from '../../core/db/repo';
import type { Feed } from '../../core/db/schema';
import { formatClock } from '../../core/feed/chapters';
import { lang, t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { Icon } from '../../core/ui/Icon';
import { SafeHtml } from '../../core/ui/SafeHtml';
import { FeedAvatar } from '../feeds/parts';
import { currentTime, cycleRate, cycleSleep, duration, playError, playItem, playing, rate, registerPageMedia, seekBy, seekTo, sleep, toggle, track } from './store';
import { hideBroken } from '../../core/ui/img';
import { rangeFill } from '../../core/ui/range';

export function rateLabel(r: number): string {
  return `${new Intl.NumberFormat(lang.value, { maximumFractionDigits: 2 }).format(r)}×`;
}

function sleepLabel(): string {
  const s = sleep.value.step;
  if (s === 0) return t('media.sleepOff');
  if (s === 'end') return t('media.sleepEnd');
  return t('media.sleepMin', { n: s });
}

/** Màn nghe podcast (trong màn đọc). Âm thanh phát qua trình phát dùng chung nên rời màn vẫn nghe tiếp. */
export function AudioView({ item, feed }: { item: StreamItem; feed?: Feed }) {
  const a = item.article;
  const active = track.value?.articleId === a.id;
  const total = active ? duration.value || a.media?.duration || 0 : a.media?.duration || 0;
  const now = active ? currentTime.value : (item.state?.position ?? 0);
  const isPlaying = active && playing.value;
  const start = () => void playItem(item, feed?.title ?? '');
  // playItem tự phát/tạm dừng khi bài này đã là bài đang nghe.
  useLayoutEffect(() => registerPageMedia(start), [a.id, feed?.title]);

  return (
    <div class="audio-view">
      <div class="audio-art">
        {a.thumbUrl ? <img src={a.thumbUrl} alt="" referrerpolicy="no-referrer" onError={hideBroken} /> : feed ? <FeedAvatar feed={feed} size={120} /> : <Icon name="media" size={64} />}
      </div>
      <div class="audio-head">
        <span class="audio-kicker">{active ? t('media.nowPlaying') : t('media.podcast')}</span>
        <h1 class="reader-title">{a.title}</h1>
        <span class="reader-meta">
          {feed && <a href={`/s/feed/${feed.id}`}>{feed.title}</a>}
          <span>· {relativeTime(a.publishedAt)}</span>
        </span>
      </div>
      <div class="audio-seek">
        <input
          type="range" min={0} max={Math.max(1, Math.floor(total))} step={1} value={Math.floor(now)} aria-label={t('media.seek')}
          style={rangeFill(Math.floor(now), 0, Math.max(1, Math.floor(total)))}
          aria-valuetext={`${formatClock(now)} / ${formatClock(total)}`}
          disabled={!active}
          onInput={(e) => seekTo(Number((e.target as HTMLInputElement).value))}
        />
        <div class="audio-times">
          <span>{formatClock(now)}</span>
          <span>{total ? `-${formatClock(Math.max(0, total - now))}` : ''}</span>
        </div>
      </div>
      <div class="audio-controls">
        <button type="button" class="ctl-small" aria-label={t('media.speed', { rate: rateLabel(rate.value) })} onClick={cycleRate}>
          {rateLabel(rate.value)}
        </button>
        <button type="button" class="ctl" aria-label={t('media.back15')} disabled={!active} onClick={() => seekBy(-15)}>
          <Icon name="replay" size={24} />
          <span>15</span>
        </button>
        <button type="button" class="ctl-main" aria-label={isPlaying ? t('media.pause') : t('media.play')} onClick={() => (active ? void toggle() : start())}>
          <Icon name={isPlaying ? 'pause' : 'play'} size={30} />
        </button>
        <button type="button" class="ctl ctl-fwd" aria-label={t('media.fwd30')} disabled={!active} onClick={() => seekBy(30)}>
          <Icon name="replay" size={24} />
          <span>30</span>
        </button>
        <button type="button" class={`ctl-small${sleep.value.step !== 0 ? ' is-on' : ''}`} aria-label={sleepLabel()} title={sleepLabel()} onClick={() => cycleSleep()}>
          <Icon name="timer" size={20} />
          {typeof sleep.value.step === 'number' && sleep.value.step > 0 && <small>{sleep.value.step}</small>}
        </button>
      </div>
      {active && playError.value && (
        <p class="notice" role="alert">
          {t('media.error')}
        </p>
      )}
      <section class="audio-notes">
        <h2>{t('media.notes')}</h2>
        <SafeHtml class="reader-body" html={a.contentHtml || a.summary} {...(a.url ? { base: a.url } : {})} />
        <p class="hint">{t('media.remember')}</p>
      </section>
    </div>
  );
}
