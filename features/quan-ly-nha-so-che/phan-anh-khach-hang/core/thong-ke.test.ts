import { describe, expect, it } from 'vitest';
import { theoNhan, theoTuan, tuanIso } from './thong-ke';

describe('tuanIso — khớp EXTRACT(week/isoyear) của Postgres', () => {
  it('ngày xuất cont mẫu SEKU9364115 (03/11/2026) là tuần 45', () => {
    expect(tuanIso('2026-11-03')).toEqual({ nam: 2026, tuan: 45 });
  });
  it('đầu/cuối năm rơi vào năm ISO khác', () => {
    expect(tuanIso('2027-01-01')).toEqual({ nam: 2026, tuan: 53 });
    expect(tuanIso('2025-12-29')).toEqual({ nam: 2026, tuan: 1 });
  });
  it('chuỗi sai → null', () => {
    expect(tuanIso('')).toBeNull();
  });
});

const dong = (id: string, p: Partial<Parameters<typeof theoTuan>[0][number]>) => ({
  id_vu_viec: id,
  tuan: null,
  nam_tuan: null,
  ngay_nhan: '2026-11-20',
  ten_nhom_nguyen_nhan: null,
  khach_hang: null,
  sl_thung_loi: 0,
  boi_thuong_usd: 0,
  ...p,
});

describe('theoTuan / theoNhan', () => {
  it('ưu tiên tuần xuất cont, thiếu thì lấy tuần ngày nhận; đếm vụ khác nhau', () => {
    const kq = theoTuan([
      dong('1', { tuan: 45, nam_tuan: 2026, sl_thung_loi: 10 }),
      dong('1', { tuan: 45, nam_tuan: 2026, sl_thung_loi: 5 }),
      dong('2', { ngay_nhan: '2026-11-20', sl_thung_loi: 7, boi_thuong_usd: 12.345 }),
    ]);
    expect(kq).toEqual([
      { key: '2026-45', ten: 'T45/2026', so_vu: 1, thung_loi: 15, boi_thuong_usd: 0 },
      { key: '2026-47', ten: 'T47/2026', so_vu: 1, thung_loi: 7, boi_thuong_usd: 12.35 },
    ]);
  });

  it('gom theo khách hàng, nhãn trống thành —, nhiều thùng lỗi lên trước', () => {
    const kq = theoNhan(
      [dong('1', { khach_hang: 'HQ1', sl_thung_loi: 3 }), dong('2', { khach_hang: ' ', sl_thung_loi: 9 })],
      'khach_hang',
    );
    expect(kq.map((r) => [r.ten, r.thung_loi])).toEqual([
      ['—', 9],
      ['HQ1', 3],
    ]);
  });
});
