import { describe, expect, it } from 'vitest';
import {
  dmKeToanMacDinh,
  gomHangCanGhiDmKt,
  phanLoaiMacDinh,
  phanLoaiTheoDanhMucHangHoa,
  thayTheoMacDinh,
} from './mac-dinh';

describe('dmKeToanMacDinh', () => {
  const theoDanhMuc = { '10': '7', '3': '9' };
  it('ưu tiên DM KT của hàng, rồi cấp 2, rồi cấp 1', () => {
    expect(dmKeToanMacDinh({ id_danh_muc_ke_toan: '1', danh_muc_id: '10', danh_muc_cha_id: '3' }, theoDanhMuc)).toEqual({ id: '1', nguon: 'hang' });
    expect(dmKeToanMacDinh({ danh_muc_id: '10', danh_muc_cha_id: '3' }, theoDanhMuc)).toEqual({ id: '7', nguon: 'nhom' });
    expect(dmKeToanMacDinh({ danh_muc_id: '11', danh_muc_cha_id: '3' }, theoDanhMuc)).toEqual({ id: '9', nguon: 'nhom-cha' });
    expect(dmKeToanMacDinh({ danh_muc_id: '11', danh_muc_cha_id: '4' }, theoDanhMuc)).toEqual({ id: null, nguon: null });
    expect(dmKeToanMacDinh(null, theoDanhMuc)).toEqual({ id: null, nguon: null });
  });
});

describe('phanLoaiTheoDanhMucHangHoa', () => {
  it.each([
    ['Nhiên liệu', 'Nhớt', 'Nhiên liệu'],
    ['HTT', 'Phốt', 'Hạ tầng'],
    ['VT', 'Hạ tầng', 'Hạ tầng'],
    ['Công trình nhà thầu', 'Thoát nước', 'Hạ tầng'],
    ['Cây giống', 'Chuối', 'Cây giống'],
    ['VT', 'Bình+Bình điện+chích bắp', 'Chi phí vận hành'],
    ['Văn phòng', 'VPP', 'Chi phí vận hành'],
    ['Điện', null, 'Nhiên liệu'],
  ])('%s / %s → %s', (cap1, cap2, kq) => {
    expect(phanLoaiTheoDanhMucHangHoa(cap1, cap2)).toBe(kq);
  });

  it('không có danh mục → null', () => {
    expect(phanLoaiTheoDanhMucHangHoa(undefined, '  ')).toBeNull();
  });
});

describe('phanLoaiMacDinh', () => {
  it('Phân loại của DM KT thắng luật từ khoá', () => {
    expect(phanLoaiMacDinh({ phan_loai: 'Phân thuốc' }, 'Nhiên liệu', null)).toBe('Phân thuốc');
    expect(phanLoaiMacDinh({ phan_loai: ' ' }, 'Nhiên liệu', null)).toBe('Nhiên liệu');
    expect(phanLoaiMacDinh(null, null, null)).toBeNull();
  });
});

describe('thayTheoMacDinh', () => {
  it('chỉ thay khi trống hoặc đang là giá trị tự điền cũ', () => {
    expect(thayTheoMacDinh(null, 'A', 'B')).toBe('B');
    expect(thayTheoMacDinh('A', 'A', 'B')).toBe('B');
    expect(thayTheoMacDinh('C', 'A', 'B')).toBe('C');
    expect(thayTheoMacDinh('A', 'A', null)).toBeNull();
  });
});

describe('gomHangCanGhiDmKt', () => {
  const dmCu: Record<string, string | null> = { h1: null, h2: '5', h3: '6', h4: null };
  it('gom hàng chưa có / khác DM KT; bỏ hàng trùng mặc định và hàng nhiều DM KT', () => {
    const kq = gomHangCanGhiDmKt(
      [
        { id_hang_hoa: 'h1', id_danh_muc_ke_toan: '5' },
        { id_hang_hoa: 'h1', id_danh_muc_ke_toan: '5' },
        { id_hang_hoa: 'h2', id_danh_muc_ke_toan: '7' },
        { id_hang_hoa: 'h3', id_danh_muc_ke_toan: '6' },
        { id_hang_hoa: 'h4', id_danh_muc_ke_toan: '1' },
        { id_hang_hoa: 'h4', id_danh_muc_ke_toan: '2' },
        { id_hang_hoa: 'h5', id_danh_muc_ke_toan: null },
      ],
      (id) => dmCu[id]
    );
    expect(kq).toEqual([
      { id_hang_hoa: 'h1', id_dm_moi: '5', id_dm_cu: null, chonSan: true },
      { id_hang_hoa: 'h2', id_dm_moi: '7', id_dm_cu: '5', chonSan: false },
    ]);
  });
});
