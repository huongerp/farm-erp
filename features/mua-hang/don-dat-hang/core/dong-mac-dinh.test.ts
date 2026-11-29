import { describe, expect, it } from 'vitest';
import { dienMacDinhDong, doiDmKeToanTrenDong, doiHangTrenDong } from './dong-mac-dinh';

const dm = { '1': { phan_loai: 'Hạ tầng' }, '2': { phan_loai: 'Nhiên liệu' } };
const hangA = { id_danh_muc_ke_toan_mac_dinh: '1', ten_danh_muc_cap1: 'VT', ten_danh_muc_cap2: 'Ống PVC' };
const hangB = { id_danh_muc_ke_toan_mac_dinh: '2', ten_danh_muc_cap1: 'Nhiên liệu' };
const hangKhongDm = { ten_danh_muc_cap1: 'Văn phòng', ten_danh_muc_cap2: 'VPP' };

describe('dong-mac-dinh', () => {
  it('điền chỗ trống, giữ giá trị đã có', () => {
    expect(dienMacDinhDong({ phan_loai: null, id_danh_muc_ke_toan: null }, hangA, dm)).toEqual({ phan_loai: 'Hạ tầng', id_danh_muc_ke_toan: '1' });
    expect(dienMacDinhDong({ phan_loai: 'Công tác', id_danh_muc_ke_toan: '2' }, hangA, dm)).toEqual({ phan_loai: 'Công tác', id_danh_muc_ke_toan: '2' });
    expect(dienMacDinhDong({ phan_loai: null }, hangKhongDm, dm)).toEqual({ phan_loai: 'Chi phí vận hành', id_danh_muc_ke_toan: null });
  });

  it('đổi hàng: thay giá trị tự điền, giữ giá trị tự chọn', () => {
    const dong = dienMacDinhDong({ phan_loai: null, id_danh_muc_ke_toan: null }, hangA, dm);
    expect(doiHangTrenDong(dong, hangA, hangB, dm)).toEqual({ phan_loai: 'Nhiên liệu', id_danh_muc_ke_toan: '2' });
    expect(doiHangTrenDong({ phan_loai: 'Công tác', id_danh_muc_ke_toan: '1' }, hangA, hangB, dm)).toEqual({ phan_loai: 'Công tác', id_danh_muc_ke_toan: '2' });
  });

  it('đổi DM KT: phân loại đi theo nếu chưa tự sửa', () => {
    expect(doiDmKeToanTrenDong({ phan_loai: 'Hạ tầng', id_danh_muc_ke_toan: '1' }, '2', hangA, dm).phan_loai).toBe('Nhiên liệu');
    expect(doiDmKeToanTrenDong({ phan_loai: 'Công tác', id_danh_muc_ke_toan: '1' }, '2', hangA, dm).phan_loai).toBe('Công tác');
  });
});
