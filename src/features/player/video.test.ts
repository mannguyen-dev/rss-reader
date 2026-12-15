import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { playing, togglePlayback } from './store';
import { closeVideo, startVideo, toggleVideo, video, videoTime } from './video';

const yt = { articleId: 'a1', title: 'Video 1', feedTitle: 'Kênh', youtubeId: 'abcdefghij1', start: 90 };

describe('video phát nền', () => {
  it('bắt đầu phát giữ bài và vị trí; đóng thì gỡ', () => {
    startVideo(yt);
    expect(video.value?.articleId).toBe('a1');
    expect(videoTime.value).toBe(90);
    closeVideo();
    expect(video.value).toBeUndefined();
    expect(toggleVideo()).toBe(false);
  });

  it('podcast bắt đầu phát thì tắt video (chỉ một nguồn tiếng)', () => {
    startVideo(yt);
    playing.value = true;
    expect(video.value).toBeUndefined();
    playing.value = false;
  });

  it('phím p ở màn khác điều khiển video đang phát nền', () => {
    expect(togglePlayback()).toBe(false);
    startVideo(yt);
    expect(togglePlayback()).toBe(true);
    closeVideo();
  });
});
