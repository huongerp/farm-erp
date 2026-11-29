import { describe, it, expect } from 'vitest';
import { IMPORT_ROW_KEY } from '../../../../lib/import-types';
import { planDanhMucKeToanImport } from './import-danh-muc-ke-toan';

const row = (r: number, over: Record<string, unknown> = {}) => ({
  [IMPORT_ROW_KEY]: r,
  ten: 'Xăng dầu',
  phan_loai: 'Nhiên liệu',
  ...over,
});

describe('planDanhMucKeToanImport', () => {
  it('mặc định đang hoạt động, thứ tự 0; mã trống thành undefined; nhận trạng thái ngừng + thứ tự', () => {
    const plan = planDanhMucKeToanImport([row(2), row(3, { ten: 'Tiền điện', ma_dm: 'DMKT-02', trang_thai: 'ngừng', thu_tu: '5' })]);
    expect(plan.errors).toEqual([]);
    expect(plan.toCreate[0].data).toMatchObject({ ten: 'Xăng dầu', trang_thai: 'Đang hoạt động', thu_tu: 0 });
    expect(plan.toCreate[0].data.ma_dm).toBeUndefined();
    expect(plan.toCreate[1].data).toMatchObject({ ma_dm: 'DMKT-02', trang_thai: 'Ngừng hoạt động', thu_tu: 5 });
  });

  it('thiếu tên / trạng thái lạ / tên trùng trong file (không phân biệt hoa thường) → lỗi đúng dòng', () => {
    const plan = planDanhMucKeToanImport([
      row(2, { ten: '' }),
      row(3, { ten: 'A', trang_thai: 'tạm dừng' }),
      row(4, { ten: 'Lương' }),
      row(5, { ten: 'LƯƠNG' }),
    ]);
    expect(plan.errors.map((e) => e.row)).toEqual([2, 3, 5]);
    expect(plan.errors[0].values).not.toHaveProperty(IMPORT_ROW_KEY);
  });

  it('mã trùng trong file dù tên khác → lỗi dòng sau', () => {
    const plan = planDanhMucKeToanImport([row(2, { ma_dm: 'x1' }), row(3, { ten: 'Khác', ma_dm: 'X1' })]);
    expect(plan.errors.map((e) => e.row)).toEqual([3]);
  });
});
