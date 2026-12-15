import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { youtubeEmbedUrl } from '../../core/feed/sanitize';
import { formatClock } from '../../core/feed/chapters';
import { t } from '../../core/i18n';
import { Icon } from '../../core/ui/Icon';
import {
  attachFrame,
  attachVideo,
  closeVideo,
  listenFrame,
  onYoutubeMessage,
  setVideoPlaying,
  toggleVideo,
  trackTime,
  video,
  videoPlaying,
  videoSlot,
  videoTime
} from './video';

/**
 * Phủ khung phát lên ô video của màn bài: vị trí theo ô (fixed), cắt phần bị thanh trên/thanh chân
 * của màn đọc che hoặc đã cuộn ra khỏi khung, để khung không nổi đè lên chúng.
 */
function placeOver(host: HTMLElement, slot: HTMLElement) {
  const r = slot.getBoundingClientRect();
  let top = 0;
  let bottom = window.innerHeight;
  const scroller = slot.closest('.content');
  if (scroller) {
    const s = scroller.getBoundingClientRect();
    top = Math.max(top, s.top);
    bottom = Math.min(bottom, s.bottom);
  }
  const bar = document.querySelector('.reader-bar');
  if (bar) top = Math.max(top, bar.getBoundingClientRect().bottom);
  const foot = document.querySelector('.reader-foot');
  if (foot) bottom = Math.min(bottom, foot.getBoundingClientRect().top);
  const clipTop = Math.max(0, top - r.top);
  const clipBottom = Math.max(0, r.bottom - bottom);
  const hidden = clipTop + clipBottom >= r.height;
  host.style.cssText =
    `top:${r.top}px;left:${r.left}px;width:${r.width}px;height:${r.height}px;` +
    `clip-path:inset(${clipTop}px 0 ${clipBottom}px 0);${hidden ? 'visibility:hidden;' : ''}`;
}

/**
 * Khung phát video dùng chung, đặt một lần trong khung app nên không bị gỡ khi chuyển màn.
 * Ở màn của chính video: phủ đúng ô video. Ở màn khác: thẻ nổi có tên bài, phát/tạm dừng, đóng.
 */
export function VideoHost() {
  const host = useRef<HTMLDivElement>(null);
  const v = video.value;
  const slot = videoSlot.value;
  const docked = !!slot;

  useEffect(() => {
    if (!v?.youtubeId) return;
    window.addEventListener('message', onYoutubeMessage);
    return () => window.removeEventListener('message', onYoutubeMessage);
  }, [v?.articleId]);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!slot) {
      el.removeAttribute('style');
      // Ở màn đọc bài khác, thẻ nổi đứng trên thanh chân màn đọc: theo chiều cao thật của thanh đó.
      const fit = () => {
        const foot = document.querySelector<HTMLElement>('.reader-foot');
        if (foot) el.style.setProperty('--reader-foot-h', `${foot.offsetHeight}px`);
        else el.style.removeProperty('--reader-foot-h');
      };
      fit();
      const timer = window.setInterval(fit, 500);
      return () => window.clearInterval(timer);
    }
    const update = () => placeOver(el, slot);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(slot);
    ro.observe(document.documentElement);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    // Bố cục quanh ô có thể đổi mà ô không đổi cỡ (thanh trên hiện/ẩn, ảnh phía trên tải xong): kiểm tra lại định kỳ.
    const timer = window.setInterval(update, 300);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      window.clearInterval(timer);
    };
  }, [slot, v?.articleId]);

  if (!v) return null;
  const src = v.youtubeId
    ? `${youtubeEmbedUrl(v.youtubeId)}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&start=${Math.floor(v.start)}&origin=${encodeURIComponent(location.origin)}`
    : undefined;
  return (
    <div ref={host} class={docked ? 'video-host is-docked' : 'video-host video-float'} role="region" aria-label={t('media.videoPlayer')}>
      <div class="video-host-frame">
        {src ? (
          <iframe
            key={v.articleId}
            ref={attachFrame}
            src={src}
            title={t('media.videoTitle', { title: v.title })}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            // YouTube cần script + cùng origin của chính nó; popup để mở "Xem trên YouTube".
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
            referrerpolicy="strict-origin-when-cross-origin"
            onLoad={listenFrame}
          />
        ) : (
          <video
            key={v.articleId}
            ref={attachVideo}
            src={v.src}
            controls
            autoplay
            playsInline
            preload="metadata"
            {...(v.image ? { poster: v.image } : {})}
            onLoadedMetadata={(e) => {
              if (v.start) e.currentTarget.currentTime = v.start;
            }}
            onTimeUpdate={(e) => trackTime(e.currentTarget.currentTime)}
            onPlay={() => setVideoPlaying(true)}
            onPause={() => setVideoPlaying(false)}
          />
        )}
      </div>
      {!docked && (
        <div class="video-float-bar">
          <a class="mini-info" href={`/a/${v.articleId}`}>
            <span class="choice-text">
              <span class="choice-title">{v.title}</span>
              <span class="choice-meta">
                {v.feedTitle} · {formatClock(videoTime.value)}
              </span>
            </span>
          </a>
          <button type="button" class="btn-icon mini-play" aria-label={videoPlaying.value ? t('media.pause') : t('media.play')} onClick={() => toggleVideo()}>
            <Icon name={videoPlaying.value ? 'pause' : 'play'} size={18} />
          </button>
          <button type="button" class="btn-icon" aria-label={t('media.closeVideo')} onClick={closeVideo}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
