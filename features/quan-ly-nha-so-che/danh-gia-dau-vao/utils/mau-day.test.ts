import { describe, expect, it } from 'vitest';
import { doSangTuongDoi, mauNhat, styleDayNhat } from './mau-day';

describe('mauNhat', () => {
  it.each(['#000000', '#FFFFFF', '#FDD835', '#1E88E5', '#8E24AA', '#FBC1E6'])('%s: chữ đọc rõ trên nền nhạt', (hex) => {
    const m = mauNhat(hex)!;
    expect((doSangTuongDoi(m.nen)! + 0.05) / (doSangTuongDoi(m.chu)! + 0.05)).toBeGreaterThanOrEqual(7);
  });

  it('mã sai / chưa biết màu → không tô', () => {
    expect(mauNhat('xanh')).toBeNull();
    expect(styleDayNhat(null, '#FFFFFF')).toBeUndefined();
  });
});
