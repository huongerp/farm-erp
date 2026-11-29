import { describe, expect, it } from 'vitest';
import { chuanHoaSoLit, donGiaMoiLit, laLoaiNhienLieu } from './nhien-lieu';

describe('laLoaiNhienLieu', () => {
  it('nhận theo mã hoặc tên', () => {
    expect(laLoaiNhienLieu({ ma: 'XANG-DAU', ten: 'Nhiên liệu' })).toBe(true);
    expect(laLoaiNhienLieu({ ma: 'NL', ten: 'Xăng xe' })).toBe(true);
    expect(laLoaiNhienLieu({ ma: 'NHIEN_LIEU', ten: '' })).toBe(true);
  });
  it('không nhầm loại khác', () => {
    expect(laLoaiNhienLieu({ ma: 'SUA_CHUA', ten: 'Sửa chữa' })).toBe(false);
    expect(laLoaiNhienLieu({ ma: 'BAO_DUONG', ten: 'Bảo dưỡng' })).toBe(false);
    expect(laLoaiNhienLieu(undefined)).toBe(false);
  });
});

describe('chuanHoaSoLit / donGiaMoiLit', () => {
  it('0, rỗng, âm → null', () => {
    expect(chuanHoaSoLit(0)).toBeNull();
    expect(chuanHoaSoLit('')).toBeNull();
    expect(chuanHoaSoLit(-3)).toBeNull();
    expect(chuanHoaSoLit(40.555)).toBe(40.56);
  });
  it('đơn giá = tiền / lít', () => {
    expect(donGiaMoiLit(842_400, 40.5)).toBe(20_800);
    expect(donGiaMoiLit(1_800_000, 0)).toBeNull();
  });
});
