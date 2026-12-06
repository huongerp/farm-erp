import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDateRangeFromPreset, getPresetFromDates } from './datePresets';

function homNay(iso: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(iso));
}

afterEach(() => vi.useRealTimers());

describe('getDateRangeFromPreset', () => {
  beforeEach(() => homNay('2026-03-15T10:00:00'));

  it('all / id lạ → rỗng', () => {
    expect(getDateRangeFromPreset('all')).toEqual({ dateFrom: '', dateTo: '' });
    expect(getDateRangeFromPreset('xyz')).toEqual({ dateFrom: '', dateTo: '' });
  });
  it('thisMonth: từ mùng 1 đến hôm nay', () => {
    expect(getDateRangeFromPreset('thisMonth')).toEqual({ dateFrom: '2026-03-01', dateTo: '2026-03-15' });
  });
  it('lastMonth: tháng 2 không nhuận kết thúc 28', () => {
    expect(getDateRangeFromPreset('lastMonth')).toEqual({ dateFrom: '2026-02-01', dateTo: '2026-02-28' });
  });
  it('thisQuarter: quý 1 bắt đầu 01/01', () => {
    expect(getDateRangeFromPreset('thisQuarter').dateFrom).toBe('2026-01-01');
  });
  it('thisYear', () => {
    expect(getDateRangeFromPreset('thisYear')).toEqual({ dateFrom: '2026-01-01', dateTo: '2026-03-15' });
  });
});

describe('getDateRangeFromPreset — biên', () => {
  it('tháng 1: lastMonth lùi sang tháng 12 năm trước', () => {
    homNay('2026-01-10T10:00:00');
    expect(getDateRangeFromPreset('lastMonth')).toEqual({ dateFrom: '2025-12-01', dateTo: '2025-12-31' });
  });
  it('tháng 3 năm nhuận: lastMonth kết thúc 29/02', () => {
    homNay('2028-03-05T10:00:00');
    expect(getDateRangeFromPreset('lastMonth').dateTo).toBe('2028-02-29');
  });
  it('quý 4 bắt đầu 01/10', () => {
    homNay('2026-11-20T10:00:00');
    expect(getDateRangeFromPreset('thisQuarter').dateFrom).toBe('2026-10-01');
  });
});

describe('getPresetFromDates', () => {
  beforeEach(() => homNay('2026-03-15T10:00:00'));

  it('thiếu một đầu → all', () => {
    expect(getPresetFromDates('', '2026-03-15')).toBe('all');
  });
  it('khớp preset → trả id', () => {
    expect(getPresetFromDates('2026-03-01', '2026-03-15')).toBe('thisMonth');
    expect(getPresetFromDates('2026-02-01', '2026-02-28')).toBe('lastMonth');
  });
  it('không khớp preset nào → custom', () => {
    expect(getPresetFromDates('2026-03-02', '2026-03-15')).toBe('custom');
  });
});
