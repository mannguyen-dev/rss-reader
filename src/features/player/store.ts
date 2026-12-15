import { signal } from '@preact/signals';
import { getDb } from '../../core/db/db';
import * as repo from '../../core/db/repo';
import type { StreamItem } from '../../core/db/repo';
import * as list from '../articles/store';

// Trình phát âm thanh dùng chung cho cả app: một thẻ <audio> sống ngoài component,
// nên chuyển màn vẫn phát tiếp (mini player). Vị trí nghe lưu vào trạng thái bài (giây).

export interface Track {
  articleId: string;
  title: string;
  feedTitle: string;
  src: string;
  image?: string;
}

export const RATES = [1, 1.25, 1.5, 2, 0.75] as const;
/** Hẹn giờ tắt: số phút, hoặc 'end' = hết tập. */
export const SLEEP_STEPS = [0, 15, 30, 60, 'end'] as const;
export type SleepStep = (typeof SLEEP_STEPS)[number];

export const track = signal<Track | undefined>(undefined);
export const playing = signal(false);
export const currentTime = signal(0);
export const duration = signal(0);
export const rate = signal<number>(1);
export const sleep = signal<{ step: SleepStep; at?: number }>({ step: 0 });
export const playError = signal(false);

const SAVE_EVERY = 15;
let audio: HTMLAudioElement | undefined;
let lastSaved = 0;

export function nextRate(r: number): number {
  const i = RATES.indexOf(r as (typeof RATES)[number]);
  return RATES[(i + 1) % RATES.length]!;
}

export function nextSleep(step: SleepStep): SleepStep {
  return SLEEP_STEPS[(SLEEP_STEPS.indexOf(step) + 1) % SLEEP_STEPS.length]!;
}

/** Vị trí bắt đầu: tiếp chỗ đã nghe, trừ khi gần hết (nghe lại từ đầu). */
export function resumeAt(position: number | undefined, total: number | undefined): number {
  if (!position || position < 5) return 0;
  if (total && position > total - 10) return 0;
  return position;
}

async function persist(force = false): Promise<void> {
  const t = track.value;
  if (!t || !audio) return;
  const pos = Math.floor(audio.currentTime);
  if (!force && Math.abs(pos - lastSaved) < SAVE_EVERY) return;
  lastSaved = pos;
  await repo.setPosition(await getDb(), t.articleId, pos).catch(() => undefined);
}

function checkSleep() {
  const s = sleep.value;
  if (typeof s.at === 'number' && Date.now() >= s.at) {
    audio?.pause();
    sleep.value = { step: 0 };
  }
}

function el(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio();
  a.preload = 'metadata';
  a.addEventListener('timeupdate', () => {
    currentTime.value = a.currentTime;
    checkSleep();
    void persist();
  });
  a.addEventListener('loadedmetadata', () => (duration.value = Number.isFinite(a.duration) ? a.duration : 0));
  a.addEventListener('play', () => (playing.value = true));
  a.addEventListener('pause', () => {
    playing.value = false;
    void persist(true);
  });
  a.addEventListener('ended', () => {
    playing.value = false;
    if (sleep.value.step === 'end') sleep.value = { step: 0 };
    void persist(true);
  });
  a.addEventListener('error', () => {
    playing.value = false;
    playError.value = true;
  });
  audio = a;
  return a;
}

function mediaSession(t: Track) {
  const ms = navigator.mediaSession;
  if (!ms || typeof MediaMetadata === 'undefined') return;
  ms.metadata = new MediaMetadata({ title: t.title, artist: t.feedTitle, ...(t.image ? { artwork: [{ src: t.image, sizes: '512x512' }] } : {}) });
  ms.setActionHandler('play', () => void toggle(true));
  ms.setActionHandler('pause', () => void toggle(false));
  ms.setActionHandler('seekbackward', () => seekBy(-15));
  ms.setActionHandler('seekforward', () => seekBy(30));
  ms.setActionHandler('seekto', (d) => d.seekTime !== undefined && seekTo(d.seekTime));
}

/** Phát một bài có audio. Cùng bài đang mở thì chỉ phát/tạm dừng. */
export async function playItem(item: StreamItem, feedTitle: string): Promise<void> {
  const a = item.article;
  if (!a.media || a.media.type !== 'audio') return;
  if (track.value?.articleId === a.id) return toggle();
  await persist(true);
  const t: Track = { articleId: a.id, title: a.title, feedTitle, src: a.media.url, ...(a.thumbUrl ? { image: a.thumbUrl } : {}) };
  const player = el();
  track.value = t;
  playError.value = false;
  currentTime.value = 0;
  duration.value = a.media.duration ?? 0;
  player.src = t.src;
  player.playbackRate = rate.value;
  const start = resumeAt(item.state?.position, a.media.duration);
  if (start) player.currentTime = start;
  lastSaved = start;
  mediaSession(t);
  if (!item.read) void list.setRead(a.id, true);
  await toggle(true);
}

// Màn đang mở một video/podcast thì phím p điều khiển chính nó; còn lại p điều khiển trình phát nền (mini player).
// Giữ danh sách chứ không một biến: lúc chuyển bài, màn cũ còn vẽ lại một nhịp rồi mới gỡ, không được xoá đăng ký của màn mới.
const pageMedia: Array<() => void> = [];

/** Đăng ký hàm phát/tạm dừng của màn hiện tại; trả về hàm huỷ đăng ký. */
export function registerPageMedia(fn: () => void): () => void {
  pageMedia.push(fn);
  return () => {
    const i = pageMedia.indexOf(fn);
    if (i >= 0) pageMedia.splice(i, 1);
  };
}

// Trình phát nền khác (video đang phát ở thẻ nổi) tự đăng ký vào đây, để store này không phải import nó.
const backgroundMedia: Array<() => boolean> = [];

/** Đăng ký hàm phát/tạm dừng của một trình phát nền; hàm trả về false khi không có gì để phát. */
export function registerBackgroundMedia(fn: () => boolean): void {
  if (!backgroundMedia.includes(fn)) backgroundMedia.push(fn);
}

/** Phím tắt phát/tạm dừng. Trả về false nếu không có gì để phát. */
export function togglePlayback(): boolean {
  const own = pageMedia[pageMedia.length - 1];
  if (own) {
    own();
    return true;
  }
  if (backgroundMedia.some((fn) => fn())) return true;
  if (!track.value) return false;
  void toggle();
  return true;
}

export async function toggle(play?: boolean): Promise<void> {
  if (!audio || !track.value) return;
  const shouldPlay = play ?? audio.paused;
  if (!shouldPlay) return audio.pause();
  try {
    await audio.play();
  } catch {
    // Trình duyệt chặn tự phát (chưa có thao tác người dùng): để người dùng bấm phát.
    playing.value = false;
  }
}

export function seekTo(sec: number): void {
  if (!audio) return;
  const max = duration.value || audio.duration || Infinity;
  audio.currentTime = Math.max(0, Math.min(sec, max));
  currentTime.value = audio.currentTime;
}

export function seekBy(delta: number): void {
  if (audio) seekTo(audio.currentTime + delta);
}

export function cycleRate(): void {
  rate.value = nextRate(rate.value);
  if (audio) audio.playbackRate = rate.value;
}

export function cycleSleep(now = Date.now()): void {
  const step = nextSleep(sleep.value.step);
  sleep.value = typeof step === 'number' && step > 0 ? { step, at: now + step * 60_000 } : { step };
}

/** Tắt hẳn trình phát (nút đóng trên mini player). */
export async function closePlayer(): Promise<void> {
  await persist(true);
  audio?.pause();
  if (audio) audio.removeAttribute('src');
  track.value = undefined;
  playing.value = false;
  sleep.value = { step: 0 };
}
