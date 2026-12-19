import { describe, expect, it } from 'vitest';
import { farmSchema } from './farm-schema';
import { TRANG_THAI } from '../../../../lib/constants';

const hopLe = {
  ma_chi_nhanh: 'FP6',
  ten_chi_nhanh: 'Farm fp6',
  co_so_che: true,
  trang_thai: TRANG_THAI.DANG_DUNG,
};

describe('farmSchema', () => {
  it('chấp nhận farm hợp lệ và chuẩn hoá khoảng trắng', () => {
    const kq = farmSchema.parse({ ...hopLe, ten_chi_nhanh: '  Farm fp6  ' });
    expect(kq.ten_chi_nhanh).toBe('Farm fp6');
    expect(kq.co_so_che).toBe(true);
  });

  it('từ chối mã có ký tự lạ và tên quá ngắn', () => {
    expect(farmSchema.safeParse({ ...hopLe, ma_chi_nhanh: 'farm 6' }).success).toBe(false);
    expect(farmSchema.safeParse({ ...hopLe, ten_chi_nhanh: 'A' }).success).toBe(false);
  });

  it('bắt buộc có cờ có sơ chế', () => {
    const { co_so_che: _bo, ...thieuCo } = hopLe;
    expect(farmSchema.safeParse(thieuCo).success).toBe(false);
  });
});
