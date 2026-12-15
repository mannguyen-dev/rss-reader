import { signal } from '@preact/signals';

// Mời cài PWA: hiện sau lần đọc thứ 3; "Để sau" ẩn 14 ngày. Trạng thái riêng từng máy → localStorage, không đồng bộ.

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const KEY = 'rivo.install';
const READS_BEFORE_OFFER = 3;
const SNOOZE_MS = 14 * 86_400_000;

interface InstallState {
  reads: number;
  snoozedUntil: number;
  installed: boolean;
}

function load(): InstallState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<InstallState>;
    return {
      reads: Number.isFinite(v.reads) ? Number(v.reads) : 0,
      snoozedUntil: Number.isFinite(v.snoozedUntil) ? Number(v.snoozedUntil) : 0,
      installed: v.installed === true
    };
  } catch {
    return { reads: 0, snoozedUntil: 0, installed: false };
  }
}

function save(s: InstallState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Không lưu được thì lần sau hỏi lại: chấp nhận được.
  }
}

let deferred: InstallEvent | undefined;
/** Trình duyệt cho cài (Chromium) hoặc là Safari iOS (cài thủ công qua Chia sẻ). */
export const canInstall = signal(false);
export const isIos = signal(false);
/** Đang hiện lời mời. */
export const offerOpen = signal(false);

function standalone(): boolean {
  return matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Quyết định có mời không (tách riêng để test). */
export function shouldOffer(s: InstallState, now: number, available: boolean): boolean {
  return available && !s.installed && s.reads >= READS_BEFORE_OFFER && now >= s.snoozedUntil;
}

export function startInstall(): void {
  if (typeof window === 'undefined' || standalone()) return;
  const ua = navigator.userAgent;
  isIos.value = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  canInstall.value = isIos.value;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // tự hiện lời mời theo thời điểm của RSS Reader
    deferred = e as InstallEvent;
    canInstall.value = true;
  });
  window.addEventListener('appinstalled', () => {
    save({ ...load(), installed: true });
    canInstall.value = false;
    offerOpen.value = false;
  });
}

/** Gọi khi mở một bài; đủ số lần đọc thì mời (lần sau quay về danh sách). */
export function noteArticleRead(): void {
  const s = load();
  s.reads++;
  save(s);
}

export function maybeOffer(now = Date.now()): void {
  if (shouldOffer(load(), now, canInstall.value)) offerOpen.value = true;
}

export function snooze(now = Date.now()): void {
  save({ ...load(), snoozedUntil: now + SNOOZE_MS });
  offerOpen.value = false;
}

export async function install(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = undefined;
  canInstall.value = false;
  offerOpen.value = false;
  if (outcome === 'accepted') save({ ...load(), installed: true });
  return outcome === 'accepted';
}
