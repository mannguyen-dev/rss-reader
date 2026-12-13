import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import type { StreamItem } from '../../core/db/repo';
import type { Feed } from '../../core/db/schema';
import { Icon } from '../../core/ui/Icon';
import { showToast } from '../../core/ui/toast';
import { FeedAvatar } from '../feeds/parts';
import { formatClock } from '../../core/feed/chapters';
import { playItem, playing, track } from '../player/store';
import { setHidden, setRead, setSaved } from './store';
import { SOCIAL_CARD_PLATFORMS, redditCommentsFeed } from '../../core/feed/social';
import { PLATFORM_NAMES, SocialBody, SocialHead } from '../social/parts';
import { hideBroken } from '../../core/ui/img';

const READ_AT = 96; // px vuốt phải để đánh dấu đọc
const OPEN_AT = 72; // px vuốt trái để mở khay Ẩn/Lưu
const TRAY = 160;

export function toggleRead(item: StreamItem): void {
  const id = item.article.id;
  const read = !item.read;
  void setRead(id, read);
  showToast(read ? t('article.markedRead') : t('article.markedUnread'), { label: t('common.undo'), run: () => void setRead(id, !read) });
}

export function toggleSaved(item: StreamItem): void {
  const id = item.article.id;
  const saved = !item.state?.saved;
  void setSaved(id, saved);
  showToast(saved ? t('article.saved') : t('article.unsaved'), { label: t('common.undo'), run: () => void setSaved(id, !saved) });
}

function hide(item: StreamItem): void {
  const id = item.article.id;
  void setHidden(id, true);
  showToast(t('article.hidden'), { label: t('common.undo'), run: () => void setHidden(id, false) });
}

/** Tiến độ xem/nghe của bài media (vị trí lưu theo giây). */
export function mediaProgress(item: StreamItem): { pct?: number; text: string } | undefined {
  const m = item.article.media;
  const pos = item.state?.position ?? 0;
  if (!m || pos < 5) return undefined;
  if (m.duration) {
    const pct = Math.min(100, Math.round((pos / m.duration) * 100));
    return { pct, text: m.type === 'audio' ? t('media.left', { n: Math.max(1, Math.round((m.duration - pos) / 60)) }) : t('media.watched', { time: formatClock(pos) }) };
  }
  return { text: t('media.watched', { time: formatClock(pos) }) };
}

/**
 * Thẻ bài. Trên màn cảm ứng: vuốt phải = đã đọc/chưa đọc, vuốt trái = mở khay Ẩn/Lưu.
 * Các nút trong khay luôn có trong DOM (bàn phím, trình đọc màn hình); trên máy có chuột thì hiện khi rê chuột.
 */
export function ArticleCard({ item, feed, active, selected, note }: { item: StreamItem; feed?: Feed; active?: boolean; selected?: boolean; note?: ComponentChildren }) {
  const a = item.article;
  const saved = !!item.state?.saved;
  const [dx, setDx] = useState(0);
  const [open, setOpen] = useState(false);
  const drag = useRef<{ x: number; y: number; id: number; horizontal?: boolean; moved: boolean } | null>(null);

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (d.horizontal === undefined && Math.abs(mx) + Math.abs(my) > 10) d.horizontal = Math.abs(mx) > Math.abs(my);
    if (!d.horizontal) return;
    d.moved = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const base = open ? -TRAY : 0;
    setDx(Math.max(-TRAY - 24, Math.min(READ_AT + 40, base + mx)));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    if (dx >= READ_AT) toggleRead(item);
    const nextOpen = dx <= -OPEN_AT;
    setOpen(nextOpen);
    setDx(nextOpen ? -TRAY : 0);
  };
  const onClickCapture = (e: MouseEvent) => {
    // Vừa vuốt xong hoặc khay đang mở: không mở bài.
    if (open || dx !== 0) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setDx(0);
    }
  };

  const time = relativeTime(a.publishedAt);
  const progress = mediaProgress(item);
  const nowPlaying = track.value?.articleId === a.id && playing.value;
  const source = feed?.title ?? '';
  const social = feed?.platform && SOCIAL_CARD_PLATFORMS.has(feed.platform) ? feed : undefined;
  const dot = <span class={item.read ? 'dot dot-read' : 'dot'} aria-label={item.read ? t('article.read') : t('article.unread')} role="img" />;
  return (
    <article class={`card-wrap${item.read ? ' is-read' : ''}${selected ? ' is-selected' : ''}${dx > 0 ? ' swiping-right' : dx < 0 ? ' swiping-left' : ''}`} aria-current={active ? 'true' : undefined}>
      <span class="swipe-read" aria-hidden="true">
        <Icon name="check" size={20} />
        {item.read ? t('article.unread') : t('article.read')}
      </span>
      <div class="card-tray" role="group" aria-label={t('article.actions')}>
        <button type="button" class="act-read" onClick={() => toggleRead(item)}>
          <Icon name={item.read ? 'unread' : 'check'} size={18} />
          <span>{item.read ? t('article.markUnread') : t('article.markRead')}</span>
        </button>
        <button type="button" class="act-hide" onClick={() => hide(item)}>
          <Icon name="close" size={18} />
          <span>{t('article.hide')}</span>
        </button>
        <button type="button" class="act-save" aria-pressed={saved} onClick={() => toggleSaved(item)}>
          <Icon name="saved" size={18} />
          <span>{saved ? t('article.unsave') : t('article.save')}</span>
        </button>
      </div>
      <a
        href={`/a/${a.id}`}
        class={social ? 'a-card a-social' : 'a-card'}
        style={dx ? { transform: `translateX(${dx}px)`, transition: drag.current ? 'none' : undefined } : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={onClickCapture}
      >
        {social ? (
          <div class="card-main">
            <SocialHead article={a} feed={social} time={time} lead={dot} />
            <SocialBody article={a} feed={social} />
          </div>
        ) : (
          <>
            <div class="card-main">
              <div class="card-meta">
                {dot}
                {feed && <FeedAvatar feed={feed} size={16} />}
                <span class="card-source">{source}</span>
                <span>· {time}</span>
                {a.media && (
                  <span class="tag">
                    {a.media.type === 'audio' ? t('media.podcast') : t('media.video')}
                    {a.media.duration ? ` · ${formatClock(a.media.duration)}` : ''}
                  </span>
                )}
                {saved && (
                  <span class="card-saved" aria-label={t('article.saved')} role="img">
                    <Icon name="saved" size={14} />
                  </span>
                )}
              </div>
              <h2 class="card-title">{a.title}</h2>
              {note ?? (progress ? (
                <span class="card-note">
                  {progress.text}
                  {progress.pct !== undefined && (
                    <span class="card-progress" aria-hidden="true">
                      <span style={{ width: `${progress.pct}%` }} />
                    </span>
                  )}
                </span>
              ) : (
                a.summary && a.summary !== a.title && <p class="card-excerpt">{a.summary}</p>
              ))}
            </div>
            {a.thumbUrl && (
              <span class="card-thumb">
                <img src={a.thumbUrl} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onError={(e) => hideBroken(e, !a.media)} />
                {a.media?.duration ? (
                  <span class="video-badge">{formatClock(a.media.duration)}</span>
                ) : a.media ? (
                  <span class="card-play" aria-hidden="true">
                    <Icon name="media" size={16} />
                  </span>
                ) : null}
              </span>
            )}
          </>
        )}
      </a>
      {social && (
        <div class="social-actions">
          {social.platform === 'reddit' && redditCommentsFeed(a.url) && (
            <a class="social-act" href={`/a/${a.id}#comments`}>
              <Icon name="social" size={18} />
              {t('social.viewComments')}
            </a>
          )}
          <span class="grow" />
          <button type="button" class="social-icon" aria-pressed={saved} aria-label={`${saved ? t('article.unsave') : t('article.save')}: ${a.title}`} onClick={() => toggleSaved(item)}>
            <Icon name="saved" size={18} />
          </button>
          {a.url && (
            <a class="social-icon" href={a.url} target="_blank" rel="noopener noreferrer" aria-label={t('social.openOn', { platform: PLATFORM_NAMES[social.platform!] })}>
              <Icon name="external" size={18} />
            </a>
          )}
        </div>
      )}
      {a.media?.type === 'audio' && dx === 0 && (
        <button
          type="button"
          class="card-listen"
          aria-label={nowPlaying ? t('media.pause') : `${t('media.playEpisode')}: ${a.title}`}
          onClick={() => void playItem(item, source)}
        >
          <Icon name={nowPlaying ? 'pause' : 'play'} size={18} />
        </button>
      )}
    </article>
  );
}
