import { describe, expect, it } from 'vitest';
import { phamCapTuHangThanhPham, tongPhieuNhapTheoPhamCap } from './phieu-nhap-thanh-pham';
import { lookupPhieuNhapSoLuong } from './pham-cap';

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
    expect(map).toEqual({ nải: 30, cp: 114, cl: 0, 'nội địa': 136, 'nội địa 8kg': 27 });
    expect(lookupPhieuNhapSoLuong(map, ' Nội địa 8kg ')).toBe(27);
    expect(lookupPhieuNhapSoLuong(map, '18KG')).toBeUndefined();
  });

  it('ngày không có phiếu nhập thành phẩm → map rỗng (không điền 0)', () => {
    expect(tongPhieuNhapTheoPhamCap([{ ten_hang_hoa: 'Mộc 8H', pham_cap: 'XK', so_luong: 5 }])).toEqual({});
  });
});
