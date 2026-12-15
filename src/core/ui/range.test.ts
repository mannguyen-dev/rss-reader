import { describe, expect, it } from 'vitest';
import { rangeFill } from './range';

describe('rangeFill', () => {
  it('tính phần trăm đã kéo và giới hạn trong 0–100', () => {
    expect(rangeFill(17, 14, 24)).toEqual({ '--range-fill': '30%' });
    expect(rangeFill(50, 0, 10)).toEqual({ '--range-fill': '100%' });
    expect(rangeFill(-1, 0, 10)).toEqual({ '--range-fill': '0%' });
    expect(rangeFill(0, 0, 0)).toEqual({ '--range-fill': '0%' });
  });
});
