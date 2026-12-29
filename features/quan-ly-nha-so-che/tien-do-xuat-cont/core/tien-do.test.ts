import { describe, expect, it } from 'vitest';
import { docTdxcData, dungBangTienDo, locKeHoach, tuanCuaNgay, type TdxcData } from './tien-do';

const goc = (): TdxcData => ({
  chi_nhanh: [
    { id: '1', ma: 'fp1', ten: 'Farm 1', co_so_che: true, sua_duoc: true, cap_nhat_duoc: true, xoa_duoc: true },
    { id: '2', ma: 'fp2', ten: 'Farm 2', co_so_che: true, sua_duoc: true, cap_nhat_duoc: true, xoa_duoc: true },
  ],
  kho: [{ id: '11', chi_nhanh_id: '1', ma: 'K1', ten: 'Kho 1' }, { id: '12', chi_nhanh_id: '2', ma: 'K2', ten: 'Kho 2' }],
  hang_hoa: [{ id: '101', ma: 'A8', ten: 'A 8', pham_cap: 'A 8', dvt: 'thùng' }],
  ke_hoach: [], phan_bo: [], giu_cho: [], chung_tu: [], chuyen_xe: [], dang_ky: [], xuat_hien: [], phieu: [], phan_anh: [], lien_ket_pa: [], ton: [],
  ton_ky: [], nhu_cau: [], thieu_ton: [], thieu_pb: [], co_thieu_pb: false, tong: 0,
  tong_hop: { tong_cont: 0, tong_nhu_cau: 0, sap_xuat_cont: 0, da_xuat_cont: 0, da_xuat_kho: 0, canh_bao_cont: 0, thieu: 0 },
});

describe('Tiến độ xuất cont', () => {
  it('ngày 30/12/2026 là tuần farm 1/2027', () => {
    expect(tuanCuaNgay('2026-12-30')).toEqual({ tuan: 1, nam: 2027 });
  });

  it('thiếu theo thứ tự xuất, không bù giữa các mã và vẫn tính phần đã ra cổng chưa có phiếu', () => {
    const d = goc();
    for (let i = 1; i <= 4; i++) {
      d.ke_hoach.push({ id: String(i), ngay_xuat_du_kien: `2027-01-0${i}`, tuan: 1, nam_tuan: 2027, khach_hang: 'RU1', port: 'HCM', so_cont: 1, kho_chinh_id: null, huong_dan: null, ghi_chu: null, trang_thai: 'cho_dong_hang', so_cont_thuc: null, tg_xuat_thuc: null });
      d.phan_bo.push({ id: String(10 + i), id_ke_hoach: String(i), id_hang_hoa: '101', id_chi_nhanh: '1', id_kho: '11', so_luong: 1080, da_xuat_kho: 0, con_lai: 1080 });
    }
    d.ton.push({ id_chi_nhanh: '1', id_kho: '11', id_hang_hoa: '101', ton: 2800, giu_cho: 4320, kha_dung: -1520 });
    const kq = dungBangTienDo(d);
    expect(kq.map((k) => k.thieu)).toEqual([1080, 440, 0, 0]);
    expect(kq.map((k) => k.id)).toEqual(['4', '3', '2', '1']);
  });

  it('ưu tiên số thiếu server đã tính trên toàn bộ kế hoạch, không tính lại theo trang', () => {
    const data = docTdxcData({
      ke_hoach: [{ id: 7, ngay_xuat_du_kien: '2027-01-05', tuan: 1, nam_tuan: 2027, khach_hang: 'RU1', so_cont: 1, trang_thai: 'cho_dong_hang', thieu: 440 }],
      phan_bo: [{ id: 70, id_ke_hoach: 7, id_hang_hoa: 101, id_chi_nhanh: 1, id_kho: 11, so_luong: 1080, da_xuat_kho: 0, con_lai: 1080 }],
      thieu_pb: [{ id_phan_bo: 70, thieu: 440 }],
      ton: [{ id_chi_nhanh: 1, id_kho: 11, id_hang_hoa: 101, ton: 640, giu_cho: 1080, kha_dung: -440 }],
    });
    const k = dungBangTienDo(data)[0];
    expect(k.thieu).toBe(440);
    expect(k.phan_bo[0].thieu).toBe(440);
  });

  it('chuyến cuối đã ra cổng tự nhận xuất; phiếu xuất một phần giữ phần còn lại', () => {
    const d = goc();
    d.ke_hoach.push({ id: '1', ngay_xuat_du_kien: '2027-01-03', tuan: 1, nam_tuan: 2027, khach_hang: 'TQ3', port: 'SH', so_cont: 1, kho_chinh_id: null, huong_dan: null, ghi_chu: null, trang_thai: 'dang_dong_cont', so_cont_thuc: null, tg_xuat_thuc: null });
    d.phan_bo.push({ id: '10', id_ke_hoach: '1', id_hang_hoa: '101', id_chi_nhanh: '1', id_kho: '11', so_luong: 1080, da_xuat_kho: 400, con_lai: 680 });
    d.dang_ky.push({ id: '20', id_chi_nhanh: '1', ten_chi_nhanh: 'Farm 1', so_cont: 'TGHU001', so_xe: '51C-1', khach_hang: 'TQ3', ngay_dang_ky: '2027-01-03', trang_thai: 'da_ra', tg_ra_thuc_te: '2027-01-03T02:00:00Z' });
    d.chuyen_xe.push({ id: '30', id_ke_hoach: '1', id_dang_ky: '20', la_chuyen_cuoi: true });
    d.xuat_hien.push({ id_dang_ky: '20', id_hang_hoa: '101', so_luong: 1080 });
    d.chung_tu.push({ id: '40', id_phan_bo: '10', id_phieu_kho: '50', id_hang_hoa: '101', loai: 'xuat', id_kho_nguon: '11', id_kho_den: null, so_luong: 400, tg_tao: '' });
    d.phieu.push({ id: '50', so_phieu: 'PXK-001', ngay: '2027-01-03', loai: 'xuất', trang_thai: 'Chờ duyệt', kho_id: '11', kho_den_id: null, id_dang_ky: '20', ten_kho: 'Kho 1', ten_kho_den: null, dong: [{ id_hang_hoa: '101', so_luong: 400 }] });
    d.ton.push({ id_chi_nhanh: '1', id_kho: '11', id_hang_hoa: '101', ton: 700, giu_cho: 680, kha_dung: 20 });
    const k = dungBangTienDo(d)[0];
    expect(k.da_xuat).toBe(true);
    expect(k.thuc_so_cont).toBe('TGHU001');
    expect(k.thuc_xep).toBe(1080);
    expect(k.da_xuat_kho).toBe(400);
    expect(k.con_lai).toBe(680);
    expect(k.thieu).toBe(0);
    expect(locKeHoach([k], { q: '', chiNhanh: '', tu: '', den: '', trangThai: 'da_xuat', chiThieu: false })).toHaveLength(1);
  });
});
