import { describe, expect, it } from 'vitest';
import { msToiNuaDem, thongTinNgayHomNay } from './home-lich';

describe('thongTinNgayHomNay', () => {
  it('trả đúng thứ, ngày và tuần farm cho 19/12/2026', () => {
    expect(thongTinNgayHomNay(new Date(2026, 11, 19, 12, 0))).toEqual({
      ymd: '2026-12-19',
      thu: 'Thứ Bảy',
      ngay: '19/12/2026',
      tuan: 51,
      tu: '14/12/26',
      den: '20/12/26',
    });
  });

  it('Chủ nhật vẫn thuộc tuần farm bắt đầu từ thứ Hai', () => {
    const info = thongTinNgayHomNay(new Date(2026, 11, 20, 8, 0));
    expect(info.thu).toBe('Chủ nhật');
    expect(info.tuan).toBe(51);
    expect(info.tu).toBe('14/12/26');
    expect(info.den).toBe('20/12/26');
  });

  it('28/12/2026 mở tuần 1 năm farm 2027', () => {
    const info = thongTinNgayHomNay(new Date(2026, 11, 28, 8, 0));
    expect(info.thu).toBe('Thứ Hai');
    expect(info.tuan).toBe(1);
    expect(info.tu).toBe('28/12/26');
    expect(info.den).toBe('03/01/27');
  });
});

describe('msToiNuaDem', () => {
  it('tính thời gian còn lại tới sau nửa đêm', () => {
    const now = new Date(2026, 11, 19, 23, 59, 30);
    expect(msToiNuaDem(now)).toBe(31_000);
  });
});
