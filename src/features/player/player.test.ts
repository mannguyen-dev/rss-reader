import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { cycleSleep, nextRate, nextSleep, resumeAt, sleep } from './store';

describe('trình phát', () => {
  it('xoay vòng tốc độ phát', () => {
    expect(nextRate(1)).toBe(1.25);
    expect(nextRate(0.75)).toBe(1);
    expect(nextRate(3)).toBe(1);
  });

  it('hẹn giờ tắt: tắt → 15 → 30 → 60 → hết tập → tắt', () => {
    expect([0, 15, 30, 60, 'end'].map((s) => nextSleep(s as 0))).toEqual([15, 30, 60, 'end', 0]);
    cycleSleep(1000);
    expect(sleep.value).toEqual({ step: 15, at: 1000 + 15 * 60_000 });
  });

  it('nghe tiếp từ chỗ cũ, trừ khi mới bắt đầu hoặc gần hết', () => {
    expect(resumeAt(undefined, 600)).toBe(0);
    expect(resumeAt(3, 600)).toBe(0);
    expect(resumeAt(120, 600)).toBe(120);
    expect(resumeAt(595, 600)).toBe(0);
    expect(resumeAt(120, undefined)).toBe(120);
  });
});
