import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { StreamItem } from '../../core/db/repo';
import type { Feed } from '../../core/db/schema';
import { formatClock, parseChapters, type Chapter } from '../../core/feed/chapters';
import { youtubeEmbedUrl } from '../../core/feed/sanitize';
import { t } from '../../core/i18n';
import { relativeTime } from '../../core/i18n/format';
import { Icon } from '../../core/ui/Icon';
import { FeedAvatar } from '../feeds/parts';
import { moreFromFeed, saveMediaPosition } from '../reader/store';
import { registerPageMedia, resumeAt } from './store';
import { hideBroken } from '../../core/ui/img';

const YT_ORIGIN = 'https://www.youtube-nocookie.com';
const SAVE_EVERY = 15;

/** Văn bản giữ xuống dòng từ HTML đã sanitize (để tách chương và hiện mô tả). */
export function htmlToLines(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n');
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function send(frame: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), YT_ORIGIN);
}

/**
 * Video: YouTube nhúng qua youtube-nocookie, chỉ tải khi bấm phát (không gửi request tới YouTube trước đó).
 * Điều khiển bằng postMessage của trình phát nhúng nên không cần nạp script YouTube (CSP giữ nguyên).
 */
export function VideoView({ item, feed }: { item: StreamItem; feed?: Feed }) {
  const a = item.article;
  const media = a.media!;
  const [start, setStart] = useState<number | undefined>(undefined);
  const [more, setMore] = useState<StreamItem[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  const videoEl = useRef<HTMLVideoElement>(null);
  const pos = useRef(item.state?.position ?? 0);
  const ytState = useRef(-1);
  const saved = useRef(pos.current);
  const description = htmlToLines(a.contentHtml || a.summary);
  const chapters: Chapter[] = parseChapters(description);

  // Layout effect: reset trước khi màn hiện ra, để lệnh phát (bấm p ngay khi mở) không bị reset đè lên.
  useLayoutEffect(() => {
    void moreFromFeed(a.feedId, a.id).then(setMore);
    setStart(undefined);
    pos.current = item.state?.position ?? 0;
    saved.current = pos.current;
    return () => {
      if (Math.abs(pos.current - saved.current) >= 1) void saveMediaPosition(a.id, pos.current);
    };
  }, [a.id]);

  const track = (sec: number) => {
    pos.current = sec;
    if (Math.abs(sec - saved.current) >= SAVE_EVERY) {
      saved.current = sec;
      void saveMediaPosition(a.id, sec);
    }
  };

  // Nhận thời gian phát từ trình phát YouTube.
  useEffect(() => {
    if (start === undefined || !media.youtubeId) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const data = JSON.parse(e.data) as { event?: string; info?: number | { currentTime?: number; playerState?: number } };
        const info = data.info;
        if (data.event === 'onStateChange' && typeof info === 'number') ytState.current = info;
        else if (data.event === 'infoDelivery' && info && typeof info === 'object') {
          if (typeof info.currentTime === 'number') track(info.currentTime);
          if (typeof info.playerState === 'number') ytState.current = info.playerState;
        }
      } catch {
        // Tin nhắn không phải JSON: bỏ qua.
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [start, a.id]);

  const play = (at?: number) => {
    const from = at ?? resumeAt(pos.current, media.duration);
    if (media.youtubeId) {
      if (start !== undefined && frame.current) {
        send(frame.current, 'seekTo', [from, true]);
        send(frame.current, 'playVideo');
      } else setStart(from);
    } else {
      setStart(from);
      const v = videoEl.current;
      if (v) {
        v.currentTime = from;
        void v.play().catch(() => undefined);
      }
    }
  };

  // Phím p: chưa phát thì phát; đang phát thì tạm dừng; tạm dừng thì phát tiếp.
  const togglePlay = () => {
    if (start === undefined) return play();
    if (media.youtubeId) {
      // 1 = đang phát (mã trạng thái của trình phát YouTube).
      send(frame.current, ytState.current === 1 ? 'pauseVideo' : 'playVideo');
      return;
    }
    const v = videoEl.current;
    if (v) void (v.paused ? v.play().catch(() => undefined) : v.pause());
  };
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  // Layout effect: đăng ký ngay khi màn vẽ xong, phím p bấm sớm vẫn có tác dụng.
  useLayoutEffect(() => registerPageMedia(() => togglePlayRef.current()), []);

  const listen = () => {
    // Đăng ký nhận sự kiện từ trình phát nhúng.
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN);
  };

  const src = media.youtubeId
    ? `${youtubeEmbedUrl(media.youtubeId)}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&start=${Math.floor(start ?? 0)}&origin=${encodeURIComponent(location.origin)}`
    : undefined;

  return (
    <div class="video-view">
      <div class="video-frame">
        {media.youtubeId ? (
          start === undefined ? (
            <button type="button" class="video-poster" aria-label={`${t('media.play')}: ${a.title}`} onClick={() => play()}>
              {a.thumbUrl && <img src={a.thumbUrl} alt="" referrerpolicy="no-referrer" onError={hideBroken} />}
              <span class="video-play">
                <Icon name="play" size={28} />
              </span>
              {pos.current > 5 && <span class="video-badge">{t('media.watched', { time: formatClock(pos.current) })}</span>}
            </button>
          ) : (
            <iframe
              ref={frame}
              src={src}
              title={t('media.videoTitle', { title: a.title })}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              // YouTube cần script + cùng origin của chính nó; popup để mở "Xem trên YouTube".
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
              referrerpolicy="strict-origin-when-cross-origin"
              onLoad={listen}
            />
          )
        ) : (
          <video
            ref={videoEl}
            src={media.url}
            controls
            playsInline
            preload="metadata"
            {...(a.thumbUrl ? { poster: a.thumbUrl } : {})}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              const from = resumeAt(pos.current, v.duration);
              if (from) v.currentTime = from;
            }}
            onTimeUpdate={(e) => track(e.currentTarget.currentTime)}
          />
        )}
      </div>
      {media.youtubeId && (
        // Đường dự phòng khi YouTube chặn trình phát nhúng (vd. bắt "xác nhận không phải bot" qua VPN):
        // trên điện thoại link này mở app YouTube, đúng chỗ đang xem.
        <div class="video-tools">
          <a class="btn btn-outline btn-small" href={`https://www.youtube.com/watch?v=${encodeURIComponent(media.youtubeId)}${(start ?? pos.current) > 5 ? `&t=${Math.floor(start ?? pos.current)}s` : ''}`} target="_blank" rel="noopener noreferrer">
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
