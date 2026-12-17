import { describe, expect, it } from 'vitest';
import { phamCapTuHangThanhPham, tongPhieuNhapTheoPhamCap } from './phieu-nhap-thanh-pham';
import { lookupPhieuNhapSoLuong, sumPhieuNhapRefForRows } from './pham-cap';

describe('phamCapTuHangThanhPham', () => {
  it.each([
    ['HQ1 (8H)', 'XK', 'nải'],
    ['fpB (4H)', 'XK', 'nải'],
    ['TQ3 (12CP)', 'XK', 'cp'],
    ['NB2-1 (28CP)', 'XK', 'cp'],
    ['HQEN3 (CP3KG)', 'XK', 'cp'],
    ['fpB (CL)', 'XK', 'cl'],
    ['HQEN3 (CL3KG)', 'XK', 'cl'],
    ['Siêu Thị (6kg)', 'NĐ', 'nội địa 8kg'],
    ['Siêu Thị CP (6kg)', 'NĐ', 'nội địa 8kg'],
    ['Siêu thị trái đơn', 'NĐ', 'nội địa'],
    ['Suất ăn rời nhỏ', 'NĐ', 'nội địa'],
  ])('%s (%s) → %s', (ten, pc, expected) => {
    expect(phamCapTuHangThanhPham(ten, pc)).toBe(expected);
  });

  it('CP đóng thùng 18kg (mô tả hàng) → CP 18kg; CL 18kg vẫn là CL', () => {
    expect(phamCapTuHangThanhPham('NB2-2 (LCP34)', 'XK', 'Thùng 18kg')).toBe('cp 18kg');
    expect(phamCapTuHangThanhPham('NB1 (28CP)', 'XK', ' thùng 18 KG ')).toBe('cp 18kg');
    expect(phamCapTuHangThanhPham('TQ3 (12CP)', 'XK', 'Thùng 13kg')).toBe('cp');
    expect(phamCapTuHangThanhPham('NB2-1 (13CP)', 'XK', null)).toBe('cp');
    expect(phamCapTuHangThanhPham('RU2 (CL)', 'XK', 'Thùng 18kg')).toBe('cl');
  });

  it('bỏ qua hàng không quy được', () => {
    expect(phamCapTuHangThanhPham('TQ2 (F)', 'XK')).toBeNull();
    expect(phamCapTuHangThanhPham('Mộc 15CP', 'XK')).toBeNull();
    expect(phamCapTuHangThanhPham('Xăng', null)).toBeNull();
  });
});

describe('tongPhieuNhapTheoPhamCap', () => {
  it('cộng đúng như báo cáo fp6 ngày 13/12/2026', () => {
    const map = tongPhieuNhapTheoPhamCap([
      { ten_hang_hoa: 'HQ1 (8H)', pham_cap: 'XK', so_luong: '30.0000' },
      { ten_hang_hoa: 'NB2-1 (13CP)', pham_cap: 'XK', so_luong: 32 },
      { ten_hang_hoa: 'NB2-1 (28CP)', pham_cap: 'XK', so_luong: 82 },
      { ten_hang_hoa: 'Siêu Thị (6kg)', pham_cap: 'NĐ', so_luong: 27 },
      { ten_hang_hoa: 'Siêu thị trái đơn', pham_cap: 'NĐ', so_luong: 16 },
      { ten_hang_hoa: 'Suất ăn lớn', pham_cap: 'NĐ', so_luong: 28 },
      { ten_hang_hoa: 'Suất ăn nhỏ', pham_cap: 'NĐ', so_luong: 64 },
      { ten_hang_hoa: 'Suất ăn rời nhỏ', pham_cap: 'NĐ', so_luong: 28 },
    ]);
    expect(map).toEqual({ nải: 30, cp: 114, 'cp 18kg': 0, cl: 0, 'nội địa': 136, 'nội địa 8kg': 27 });
    expect(lookupPhieuNhapSoLuong(map, ' Nội địa 8kg ')).toBe(27);
    expect(lookupPhieuNhapSoLuong(map, 'Khác')).toBeUndefined();
  });

  it('phiếu FNK-0824 fp3 16/12/2026: tách CP 13kg / CP 18kg; dòng cũ «18KG» nhận số CP 18kg', () => {
    const t13 = 'Thùng 13kg';
    const t18 = 'Thùng 18kg';
    const map = tongPhieuNhapTheoPhamCap([
      { ten_hang_hoa: 'TQ3 (4H)', pham_cap: 'XK', so_luong: 80, mo_ta: t13 },
      { ten_hang_hoa: 'TQ3 (5H)', pham_cap: 'XK', so_luong: 141, mo_ta: t13 },
      { ten_hang_hoa: 'TQ3 (12CP)', pham_cap: 'XK', so_luong: 75, mo_ta: t13 },
      { ten_hang_hoa: 'TQ5 (8H)', pham_cap: 'XK', so_luong: 70, mo_ta: t13 },
      { ten_hang_hoa: 'HQ1 (6H)', pham_cap: 'XK', so_luong: 143, mo_ta: t13 },
      { ten_hang_hoa: 'HQ1 (10CP)', pham_cap: 'XK', so_luong: 60, mo_ta: t13 },
      { ten_hang_hoa: 'HQ1 (15CP)', pham_cap: 'XK', so_luong: 85, mo_ta: t13 },
      { ten_hang_hoa: 'NB2-2 (LCP34)', pham_cap: 'XK', so_luong: 29, mo_ta: t18 },
      { ten_hang_hoa: 'NB2-2 (LCP38)', pham_cap: 'XK', so_luong: 16, mo_ta: t18 },
      { ten_hang_hoa: 'Siêu Thị (6kg)', pham_cap: 'NĐ', so_luong: 22, mo_ta: 'Thùng 6kg' },
      { ten_hang_hoa: 'Suất ăn lớn', pham_cap: 'NĐ', so_luong: 58, mo_ta: t13 },
    ]);
    expect(map.nải).toBe(434);
    expect(lookupPhieuNhapSoLuong(map, 'CP')).toBe(220);
    expect(lookupPhieuNhapSoLuong(map, 'CP 18kg')).toBe(45);
    expect(lookupPhieuNhapSoLuong(map, '18KG')).toBe(45);
    expect(sumPhieuNhapRefForRows(map, [{ ten_pham_cap: 'CP 18kg' }, { ten_pham_cap: '18KG' }])).toBe(45);
  });

  it('ngày không có phiếu nhập thành phẩm → map rỗng (không điền 0)', () => {
    expect(tongPhieuNhapTheoPhamCap([{ ten_hang_hoa: 'Mộc 8H', pham_cap: 'XK', so_luong: 5 }])).toEqual({});
  });
});
