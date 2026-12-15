import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { StreamItem } from '../../core/db/repo';
import type { Feed } from '../../core/db/schema';
import { formatClock, parseChapters, type Chapter } from '../../core/feed/chapters';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { Icon } from '../../core/ui/Icon';
import { FeedAvatar } from '../feeds/parts';
import { moreFromFeed } from '../reader/store';
import { registerPageMedia, resumeAt } from './store';
import { seekVideo, startVideo, toggleVideo, video, videoSlot, videoTime } from './video';
import { hideBroken } from '../../core/ui/img';

/** Văn bản giữ xuống dòng từ HTML đã sanitize (để tách chương và hiện mô tả). */
export function htmlToLines(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n');
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Video: YouTube nhúng qua youtube-nocookie, chỉ tải khi bấm phát (không gửi request tới YouTube trước đó).
 * Khung phát nằm ở VideoHost (khung app) và được phủ lên ô video ở đây, nên rời màn vẫn xem tiếp ở thẻ nổi.
 */
export function VideoView({ item, feed }: { item: StreamItem; feed?: Feed }) {
  const a = item.article;
  const media = a.media!;
  const [more, setMore] = useState<StreamItem[]>([]);
  const slot = useRef<HTMLDivElement>(null);
  const pos = useRef(item.state?.position ?? 0);
  const active = video.value?.articleId === a.id;
  const description = htmlToLines(a.contentHtml || a.summary);
  const chapters: Chapter[] = parseChapters(description);

  useLayoutEffect(() => {
    void moreFromFeed(a.feedId, a.id).then(setMore);
    pos.current = item.state?.position ?? 0;
  }, [a.id]);

  // Video của bài này đang phát (kể cả đang nổi ở màn khác): đưa khung phát về đúng ô video của màn này.
  useLayoutEffect(() => {
    const el = slot.current;
    if (!active || !el) return;
    videoSlot.value = el;
    return () => {
      if (videoSlot.peek() === el) videoSlot.value = null;
    };
  }, [active, a.id]);

  const play = (at?: number) => {
    if (active) {
      if (at === undefined) toggleVideo(true);
      else seekVideo(at);
      return;
    }
    startVideo({
      articleId: a.id,
      title: a.title,
      feedTitle: feed?.title ?? '',
      ...(media.youtubeId ? { youtubeId: media.youtubeId } : { src: media.url }),
      ...(a.thumbUrl ? { image: a.thumbUrl } : {}),
      start: at ?? resumeAt(pos.current, media.duration)
    });
  };

  // Phím p: chưa phát thì phát; đang phát thì tạm dừng; tạm dừng thì phát tiếp.
  const togglePlay = () => {
    if (video.peek()?.articleId === a.id) toggleVideo();
    else play();
  };
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  // Layout effect: đăng ký ngay khi màn vẽ xong, phím p bấm sớm vẫn có tác dụng.
  useLayoutEffect(() => registerPageMedia(() => togglePlayRef.current()), []);

  const at = active ? videoTime.value : pos.current;
  return (
    <div class="video-view">
      <div class="video-frame" ref={slot}>
        {!active && (
          <button type="button" class="video-poster" aria-label={`${t('media.play')}: ${a.title}`} onClick={() => play()}>
            {a.thumbUrl && <img src={a.thumbUrl} alt="" referrerpolicy="no-referrer" onError={hideBroken} />}
            <span class="video-play">
              <Icon name="play" size={28} />
            </span>
            {pos.current > 5 && <span class="video-badge">{t('media.watched', { time: formatClock(pos.current) })}</span>}
          </button>
        )}
      </div>
      {media.youtubeId && (
        // Đường dự phòng khi YouTube chặn trình phát nhúng (vd. bắt "xác nhận không phải bot" qua VPN):
        // trên điện thoại link này mở app YouTube, đúng chỗ đang xem.
        <div class="video-tools">
          <a class="btn btn-outline btn-small" href={`https://www.youtube.com/watch?v=${encodeURIComponent(media.youtubeId)}${at > 5 ? `&t=${Math.floor(at)}s` : ''}`} target="_blank" rel="noopener noreferrer">
            {t('media.openYoutube')}
            <Icon name="external" size={16} />
          </a>
        </div>
      )}
      <div class="video-body">
        <h1 class="reader-title">{a.title}</h1>
        <div class="reader-meta">
          {feed && <FeedAvatar feed={feed} size={20} />}
          {feed && <a href={`/s/feed/${feed.id}`}>{feed.title}</a>}
          <span>
            · {relativeTime(a.publishedAt)}
            {media.duration ? ` · ${t('media.duration', { time: formatClock(media.duration) })}` : ''}
          </span>
        </div>
        {chapters.length > 0 && (
          <section class="chapters" aria-label={t('media.chapters')}>
            <h2>{t('media.chapters')}</h2>
            {chapters.map((c) => (
              <button key={c.t} type="button" class="chapter" aria-label={t('media.jumpTo', { time: formatClock(c.t), label: c.label })} onClick={() => play(c.t)}>
                <span class="chapter-time">{formatClock(c.t)}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </section>
        )}
        {description && (
          <details class="video-desc" open={!chapters.length}>
            <summary>{t('media.description')}</summary>
            <p>{description}</p>
          </details>
        )}
        {more.length > 0 && (
          <section class="more-media">
            <h2>{t('media.moreFromFeed')}</h2>
            {more.map((m) => (
              <a key={m.article.id} class="more-item" href={`/a/${m.article.id}`}>
                <span class="more-thumb">
                  {m.article.thumbUrl && <img src={m.article.thumbUrl} alt="" loading="lazy" referrerpolicy="no-referrer" onError={hideBroken} />}
                  {m.article.media?.duration ? <span class="video-badge">{formatClock(m.article.media.duration)}</span> : null}
                </span>
                <span class="choice-text">
                  <span class="choice-title">{m.article.title}</span>
                  <span class="choice-meta">
                    {feed?.title} · {relativeTime(m.article.publishedAt)}
                  </span>
                </span>
              </a>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
