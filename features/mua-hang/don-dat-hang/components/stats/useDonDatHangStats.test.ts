import { describe, expect, it } from 'vitest';
import { computeDonDatHangCategoryStats } from './useDonDatHangStats';

describe('computeDonDatHangCategoryStats', () => {
  it('cộng số dòng + thành tiền theo DM kế toán của dòng và nhóm chi tiết (cấp 2), xếp theo tiền giảm dần', () => {
    const r = computeDonDatHangCategoryStats([
      { id_hang_hoa: '1', phan_loai: 'Hạ tầng', ten_danh_muc_ke_toan: 'HTT', ten_danh_muc_cap2: 'Ống PVC', thanh_tien: 100_000 },
      { id_hang_hoa: '2', phan_loai: null, ten_danh_muc_ke_toan: 'HTT', ten_danh_muc_cap2: 'Cơ khí', thanh_tien: 50_000 },
      { id_hang_hoa: '3', phan_loai: null, ten_danh_muc_ke_toan: 'Xăng dầu', ten_danh_muc_cap2: 'VPP', thanh_tien: 900_000 },
    ]);
    expect(r.byDanhMucKeToan).toEqual([
      { name: 'Xăng dầu', value: 1, amount: 900_000 },
      { name: 'HTT', value: 2, amount: 150_000 },
    ]);
    expect(r.byNhomChiTiet.map((x) => x.name)).toEqual(['VPP', 'Ống PVC', 'Cơ khí']);
  });

  it('dòng chưa gắn DM KT gom vào nhãn truyền vào, thành tiền rỗng tính 0', () => {
    const r = computeDonDatHangCategoryStats(
      [
        { id_hang_hoa: '1', phan_loai: null, ten_danh_muc_ke_toan: null, thanh_tien: null },
        { id_hang_hoa: '2', phan_loai: null, ten_danh_muc_ke_toan: '  ', thanh_tien: 20_000 },
      ],
      'Chưa gắn DM KT'
    );
    expect(r.byDanhMucKeToan).toEqual([{ name: 'Chưa gắn DM KT', value: 2, amount: 20_000 }]);
    expect(r.byNhomChiTiet).toEqual([{ name: '—', value: 2, amount: 20_000 }]);
    expect(r.byPhanLoai).toEqual([{ name: '—', value: 2 }]);
  });
});
