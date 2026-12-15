import { effect, signal, untracked } from '@preact/signals';
import { saveMediaPosition } from '../reader/store';
import { closePlayer, playing as audioPlaying, registerBackgroundMedia } from './store';

// Trình phát video dùng chung: khung phát (iframe YouTube hoặc <video>) sống ở VideoHost trong khung app,
// không nằm trong màn video. Chuyển màn thì khung không bị gỡ (gỡ iframe là tải lại từ đầu),
// chỉ đổi chỗ hiển thị: phủ đúng ô video của màn bài, hoặc thành thẻ nổi ở các màn khác.

export const YT_ORIGIN = 'https://www.youtube-nocookie.com';
const SAVE_EVERY = 15;
/** Mã trạng thái "đang phát" của trình phát YouTube. */
const YT_PLAYING = 1;

export interface VideoTrack {
  articleId: string;
  title: string;
  feedTitle: string;
  youtubeId?: string;
  src?: string;
  image?: string;
  /** Giây bắt đầu lúc tạo khung; YouTube nhận qua URL nên không đổi sau đó. */
  start: number;
}

export const video = signal<VideoTrack | undefined>(undefined);
export const videoPlaying = signal(false);
export const videoTime = signal(0);
/** Ô video của màn bài đang mở (chỉ khi màn đó là của video đang phát). */
export const videoSlot = signal<HTMLElement | null>(null);

let frame: HTMLIFrameElement | null = null;
let videoEl: HTMLVideoElement | null = null;
let saved = 0;

function send(func: string, args: unknown[] = []) {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), YT_ORIGIN);
}

function persist(force = false) {
  const v = video.value;
  if (!v) return;
  const sec = videoTime.value;
  if (!force && Math.abs(sec - saved) < SAVE_EVERY) return;
  if (Math.abs(sec - saved) < 1) return;
  saved = sec;
  void saveMediaPosition(v.articleId, sec).catch(() => undefined);
}

/** Cập nhật thời gian phát (từ YouTube hoặc <video>), lưu vị trí mỗi 15 giây. */
export function trackTime(sec: number): void {
  videoTime.value = sec;
  persist();
}

export function setVideoPlaying(on: boolean): void {
  if (videoPlaying.value === on) return;
  videoPlaying.value = on;
  if (!on) persist(true);
}

/** Tin nhắn từ trình phát YouTube nhúng: chỉ nhận đúng origin và đúng khung đang giữ. */
export function onYoutubeMessage(e: MessageEvent): void {
  if (e.origin !== YT_ORIGIN || !frame || e.source !== frame.contentWindow || typeof e.data !== 'string') return;
  try {
    const data = JSON.parse(e.data) as { event?: string; info?: number | { currentTime?: number; playerState?: number } };
    const info = data.info;
    if (data.event === 'onStateChange' && typeof info === 'number') setVideoPlaying(info === YT_PLAYING);
    else if (data.event === 'infoDelivery' && info && typeof info === 'object') {
      if (typeof info.currentTime === 'number') trackTime(info.currentTime);
      if (typeof info.playerState === 'number') setVideoPlaying(info.playerState === YT_PLAYING);
    }
  } catch {
    // Tin nhắn không phải JSON: bỏ qua.
  }
}

export function attachFrame(el: HTMLIFrameElement | null): void {
  frame = el;
}

export function attachVideo(el: HTMLVideoElement | null): void {
  videoEl = el;
}

/** Đăng ký nhận sự kiện từ trình phát nhúng (gọi khi iframe tải xong). */
export function listenFrame(): void {
  frame?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN);
}

/** Bắt đầu phát một video; cùng bài đang giữ khung thì chỉ tua tới `at` và phát. Tắt podcast đang phát. */
export function startVideo(t: VideoTrack): void {
  void closePlayer();
  const cur = video.value;
  if (cur?.articleId === t.articleId) {
    seekVideo(t.start);
    return;
  }
  if (cur) persist(true);
  saved = t.start;
  videoTime.value = t.start;
  videoPlaying.value = true;
  video.value = t;
}

export function seekVideo(sec: number): void {
  if (frame) {
    send('seekTo', [sec, true]);
    send('playVideo');
  } else if (videoEl) {
    videoEl.currentTime = sec;
    void videoEl.play().catch(() => undefined);
  }
  trackTime(sec);
}

/** Phát/tạm dừng video đang giữ; trả về false nếu không có video. */
export function toggleVideo(play?: boolean): boolean {
  if (!video.value) return false;
  const shouldPlay = play ?? !videoPlaying.value;
  if (frame) {
    send(shouldPlay ? 'playVideo' : 'pauseVideo');
    // YouTube báo trạng thái lại sau; cập nhật ngay để nút đổi tức thì.
    setVideoPlaying(shouldPlay);
  } else if (videoEl) void (shouldPlay ? videoEl.play().catch(() => undefined) : videoEl.pause());
  return true;
}

/** Tắt hẳn video (nút đóng trên thẻ nổi): lưu vị trí, gỡ khung. */
export function closeVideo(): void {
  if (!video.value) return;
  persist(true);
  video.value = undefined;
  videoPlaying.value = false;
  videoSlot.value = null;
}

// Podcast bắt đầu phát thì tắt video (chỉ một nguồn tiếng một lúc).
// Chỉ theo dõi trạng thái podcast, không theo dõi video (startVideo đặt video trước khi podcast kịp dừng).
effect(() => {
  if (audioPlaying.value) untracked(closeVideo);
});

// Phím p ở các màn khác điều khiển video đang phát nền.
registerBackgroundMedia(() => toggleVideo());
