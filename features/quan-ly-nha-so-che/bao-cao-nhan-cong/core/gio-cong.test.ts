import { describe, expect, it } from 'vitest';
import { docGioCong, GIO_CONG_GOC, gioCongTuNhap, lichGioCongTuDb } from './gio-cong';
import { caiDatKemGioChuan, gioCongTaiNgay } from './lich-cai-dat';

/** Đúng dòng gieo của migration 154 (PostgREST trả numeric dạng số hoặc chuỗi). */
const GIEO = { tu_ngay: '2000-01-01', gio_ca_ngay: '7.50', gio_sang: 3.75, gio_chieu: '3.75', gio_nua_ngay: 4 };
const MOI = { tu_ngay: '2027-01-01', gio_ca_ngay: 8, gio_sang: 4, gio_chieu: 4, gio_nua_ngay: 4 };

describe('lịch giờ công', () => {
  it('mốc gieo ra đúng số cũ trong code', () => {
    const lich = lichGioCongTuDb([GIEO]);
    expect(gioCongTaiNgay(lich, '2026-12-22')).toEqual({ CA_NGAY: 7.5, SANG: 3.75, CHIEU: 3.75, NUA_NGAY: 4, NGHI: 0 });
    expect(gioCongTaiNgay(lich, '2026-12-22')).toEqual(GIO_CONG_GOC);
  });

  it('ngày D dùng mốc lớn nhất ≤ D, không phụ thuộc thứ tự dòng; chưa có mốc nào → số gốc', () => {
    const lich = lichGioCongTuDb([MOI, GIEO]);
    expect(gioCongTaiNgay(lich, '2026-12-31').CA_NGAY).toBe(7.5);
    expect(gioCongTaiNgay(lich, '2027-01-01').CA_NGAY).toBe(8);
    expect(gioCongTaiNgay(lich, '2027-06-01').CA_NGAY).toBe(8);
    expect(gioCongTaiNgay([], '2026-12-22')).toBe(GIO_CONG_GOC);
  });

  it('cài đặt thưởng của ngày nhận giờ chuẩn 1 công theo mốc giờ công của ngày đó', () => {
    const lichGio = lichGioCongTuDb([GIEO, MOI]);
    expect(caiDatKemGioChuan([], lichGio, '2026-12-31').gioCongChuan).toBe(7.5);
    expect(caiDatKemGioChuan([], lichGio, '2027-01-01').gioCongChuan).toBe(8);
  });
});

describe('ô nhập giờ công', () => {
  it('nhận dấu phẩy; trống / 0 / quá 24 / hơn 2 số lẻ / chữ → null', () => {
    expect(docGioCong('7,5')).toBe(7.5);
    expect(docGioCong('24')).toBe(24);
    for (const sai of ['', ' ', '0', '-1', '24,5', '3,755', 'abc', null]) expect(docGioCong(sai)).toBeNull();
  });

  it('còn một ô sai → không lưu được cả mốc', () => {
    expect(gioCongTuNhap({ CA_NGAY: '8', SANG: '4', CHIEU: '4', NUA_NGAY: '4' })).toEqual({ CA_NGAY: 8, SANG: 4, CHIEU: 4, NUA_NGAY: 4, NGHI: 0 });
    expect(gioCongTuNhap({ CA_NGAY: '8', SANG: '', CHIEU: '4', NUA_NGAY: '4' })).toBeNull();
  });
});
