import { describe, expect, it } from 'vitest';
import { ghepHangNsc, taoBangMaHangMuaHang } from './ghep-hang-nsc';

const bang = taoBangMaHangMuaHang([
  { id: '1', ma_hang_hoa: 'VT-001' },
  { id: '2', ma_hang_hoa: ' vt-002 ' },
  { id: '3', ma_hang_hoa: 'TRUNG' },
  { id: '4', ma_hang_hoa: 'trung' },
  { id: '5', ma_hang_hoa: '' },
]);

describe('ghepHangNsc', () => {
  it('khớp theo mã, bỏ khoảng trắng và hoa thường', () => {
    expect(ghepHangNsc('VT-001', bang)).toBe('1');
    expect(ghepHangNsc('VT-002', bang)).toBe('2');
  });

  it('không có mã bên Mua hàng → null', () => {
    expect(ghepHangNsc('VT-999', bang)).toBeNull();
  });

  it('mã NSC trống → null (không khớp nhầm hàng mã trống)', () => {
    expect(ghepHangNsc('', bang)).toBeNull();
    expect(ghepHangNsc(undefined, bang)).toBeNull();
  });

  it('mã trùng nhiều hàng Mua hàng → null để người lập chọn tay', () => {
    expect(ghepHangNsc('Trung', bang)).toBeNull();
  });
});
