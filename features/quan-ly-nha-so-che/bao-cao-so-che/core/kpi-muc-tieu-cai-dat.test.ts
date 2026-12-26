import { describe, expect, it } from 'vitest';
import {
  docDanhSachPhamCap,
  khoangApDung,
  mucTieuKpiTheoNgay,
  phamCapXuatKhauDeLuu,
  dongNangSuatTinhLai,
  tinhLaiDongKpiPreset,
  type KpiMucTieuCaiDatRow,
} from './kpi-muc-tieu-cai-dat';
import { BCSC_MUC_THUONG_GOC } from './kpi-thuong-cong-thuc';

const rows: KpiMucTieuCaiDatRow[] = [
  {
    id_chi_nhanh: 1,
    ap_dung_tu: '2026-11-20',
    muc_tieu_nang_suat: '3.2',
    muc_tieu_loi: '1.5',
    muc_tieu_xuat_khau: '70',
    nguong_xuat_khau: 0, // ngưỡng 0 hợp lệ (mọi thực tế đều có thưởng)
    pham_cap_xuat_khau: ['Nải', 'CP', 'CL', '18KG'],
  },
  { id_chi_nhanh: 1, ap_dung_tu: '2026-11-01', muc_tieu_nang_suat: 3.5, muc_tieu_loi: 1 },
  { id_chi_nhanh: 2, ap_dung_tu: '2026-10-01', muc_tieu_nang_suat: 4, muc_tieu_loi: null },
];

describe('mucTieuKpiTheoNgay', () => {
  it('trước mốc đầu → null', () => {
    expect(mucTieuKpiTheoNgay(rows, 1, '2026-10-31')).toBeNull();
  });
  it('đúng mốc và giữa hai mốc lấy bản gần nhất ≤ ngày', () => {
    expect(mucTieuKpiTheoNgay(rows, 1, '2026-11-01')).toEqual({ nangSuat: 3.5, loi: 1, xuatKhau: null, nguongXuatKhau: null, phamCapXuatKhau: null, apDungTu: '2026-11-01' });
    expect(mucTieuKpiTheoNgay(rows, '1', '2026-11-19')?.nangSuat).toBe(3.5);
    expect(mucTieuKpiTheoNgay(rows, 1, '2026-11-25')).toEqual({ nangSuat: 3.2, loi: 1.5, xuatKhau: 70, nguongXuatKhau: 0, phamCapXuatKhau: ['Nải', 'CP', 'CL', '18KG'], apDungTu: '2026-11-20' });
  });
  it('không lẫn farm khác; cột không cài = null', () => {
    expect(mucTieuKpiTheoNgay(rows, 2, '2026-11-25')).toEqual({ nangSuat: 4, loi: null, xuatKhau: null, nguongXuatKhau: null, phamCapXuatKhau: null, apDungTu: '2026-10-01' });
    expect(mucTieuKpiTheoNgay(rows, 3, '2026-11-25')).toBeNull();
    expect(mucTieuKpiTheoNgay(rows, '', '2026-11-25')).toBeNull();
  });
});

describe('docDanhSachPhamCap', () => {
  it('bỏ trống, bỏ trùng không phân biệt hoa thường; rỗng / không phải mảng → null', () => {
    expect(docDanhSachPhamCap([' Nải ', 'CP', 'cp', '', '18KG', '18kg'])).toEqual(['Nải', 'CP', '18KG']);
    expect(docDanhSachPhamCap([])).toBeNull();
    expect(docDanhSachPhamCap(['  '])).toBeNull();
    expect(docDanhSachPhamCap(null)).toBeNull();
    expect(docDanhSachPhamCap('Nải')).toBeNull();
  });
  it('phamCapXuatKhauDeLuu: trùng mặc định Nải + CP + CP lớn + CP nhỏ + CP 18kg (mọi thứ tự / hoa thường) → null', () => {
    expect(phamCapXuatKhauDeLuu(['cp nhỏ', 'cp', 'Nải', 'CP 18KG', 'CP LỚN'])).toBeNull();
    expect(phamCapXuatKhauDeLuu(['cp nhỏ', 'cp', 'Nải', 'CP LỚN'])).toEqual(['cp nhỏ', 'cp', 'Nải', 'CP LỚN']);
    expect(phamCapXuatKhauDeLuu(['cp', 'Nải'])).toEqual(['cp', 'Nải']);
    expect(phamCapXuatKhauDeLuu([])).toBeNull();
    expect(phamCapXuatKhauDeLuu(['Nải', 'CP', 'CL', '18KG'])).toEqual(['Nải', 'CP', 'CL', '18KG']);
    expect(phamCapXuatKhauDeLuu(['Nải'])).toEqual(['Nải']);
  });
});

describe('khoangApDung', () => {
  it('đến trước mốc kế tiếp của farm', () => {
    expect(khoangApDung(rows, 1, '2026-11-01')).toEqual({ tu: '2026-11-01', denTruoc: '2026-11-20' });
    expect(khoangApDung(rows, 1, '2026-11-10')).toEqual({ tu: '2026-11-10', denTruoc: '2026-11-20' });
    expect(khoangApDung(rows, 1, '2026-11-20')).toEqual({ tu: '2026-11-20', denTruoc: null });
    expect(khoangApDung(rows, 2, '2026-09-01')).toEqual({ tu: '2026-09-01', denTruoc: '2026-10-01' });
  });
});

describe('tinhLaiDongKpiPreset', () => {
  const ns = { ten_hang_muc: 'Năng suất sơ chế', thuc_te: '3.2', danh_gia: 'Không đạt' };
  const loi = { ten_hang_muc: 'Tỷ lệ nải chuỗi lỗi', thuc_te: '0.8', danh_gia: 'Không đạt' };

  it('năng suất: thực tế ≥ mục tiêu → Đạt, thưởng đủ mức', () => {
    const r = tinhLaiDongKpiPreset(ns, 0, 3.2, BCSC_MUC_THUONG_GOC)!;
    expect(r.muc_tieu).toBe('3.2');
    expect(r.phan_tram).toBe(100);
    expect(r.danh_gia).toBe('Đạt');
    expect(r.thuong_ql).toBe(BCSC_MUC_THUONG_GOC.ql.nangSuat);
  });
  it('năng suất dưới ngưỡng 90% → Không đạt, thưởng 0', () => {
    const r = tinhLaiDongKpiPreset({ ...ns, thuc_te: '2.7621' }, 0, 3.5, BCSC_MUC_THUONG_GOC)!;
    expect(r.danh_gia).toBe('Không đạt');
    expect(r.thuong_ql).toBe(0);
    expect(r.thuong_nhom_tia).toBe(0);
  });
  it('lỗi càng thấp càng tốt: thực tế ≤ mục tiêu → Đạt, tỉa không có thưởng lỗi', () => {
    const r = tinhLaiDongKpiPreset(loi, 1, 1, BCSC_MUC_THUONG_GOC)!;
    expect(r.danh_gia).toBe('Đạt');
    expect(r.phan_tram).toBe(100);
    expect(r.thuong_ql).toBe(BCSC_MUC_THUONG_GOC.ql.loi);
    expect(r.thuong_nhom_tia).toBe(0);
    expect(r.thuong_nhom_cp).toBe(BCSC_MUC_THUONG_GOC.cp.loi);
  });
  it('thiếu thực tế → thưởng 0, giữ đánh giá cũ, vẫn ghi mục tiêu mới', () => {
    const r = tinhLaiDongKpiPreset({ ...loi, thuc_te: null }, 1, 1.5, BCSC_MUC_THUONG_GOC)!;
    expect(r.muc_tieu).toBe('1.5');
    expect(r.phan_tram).toBeNull();
    expect(r.danh_gia).toBe('Không đạt');
    expect(r.thuong_ql).toBe(0);
  });
  it('không đụng: mục tiêu null, dòng ngoài preset, tên không khớp', () => {
    expect(tinhLaiDongKpiPreset(ns, 0, null, BCSC_MUC_THUONG_GOC)).toBeNull();
    expect(tinhLaiDongKpiPreset({ ...ns, ten_hang_muc: 'Tỷ lệ thu hồi' }, 2, 3, BCSC_MUC_THUONG_GOC)).toBeNull();
    expect(tinhLaiDongKpiPreset({ ...ns, ten_hang_muc: 'Hạng mục khác' }, 0, 3, BCSC_MUC_THUONG_GOC)).toBeNull();
  });
  it('thùng xuất khẩu: thucTeMoi (đổi danh sách phẩm cấp) thay thực tế đã lưu', () => {
    const xk = { ten_hang_muc: 'Số lượng thùng xuất khẩu', thuc_te: '79.87', danh_gia: 'Không đạt' };
    const r = tinhLaiDongKpiPreset(xk, 2, 85, BCSC_MUC_THUONG_GOC, 80, 92.5)!;
    expect(r.thuc_te).toBe('92.5');
    expect(r.danh_gia).toBe('Đạt');
    expect(r.thuong_ql).toBe(BCSC_MUC_THUONG_GOC.ql.xuatKhau);
    // undefined = giữ thực tế đã lưu; null = phiếu chưa có kg → xoá thực tế, thưởng 0
    expect(tinhLaiDongKpiPreset(xk, 2, 85, BCSC_MUC_THUONG_GOC, 80)!.thuc_te).toBe('79.87');
    const rong = tinhLaiDongKpiPreset(xk, 2, 85, BCSC_MUC_THUONG_GOC, 80, null)!;
    expect(rong.thuc_te).toBeNull();
    expect(rong.thuong_ql).toBe(0);
  });
  it('thùng xuất khẩu theo mục tiêu / ngưỡng farm (70% / 65%)', () => {
    const xk = { ten_hang_muc: 'Số lượng thùng xuất khẩu', thuc_te: '68', danh_gia: 'Không đạt' };
    const dat = tinhLaiDongKpiPreset(xk, 2, 70, BCSC_MUC_THUONG_GOC, 65)!;
    expect(dat.muc_tieu).toBe('70');
    expect(dat.danh_gia).toBe('Đạt');
    expect(dat.thuong_ql).toBe(Math.round((68 / 70) * BCSC_MUC_THUONG_GOC.ql.xuatKhau));
    expect(dat.thuong_nhom_tia).toBe(Math.round((68 / 70) * BCSC_MUC_THUONG_GOC.tia.xuatKhau));
    expect(dat.thuong_nhom_cp).toBe(0);
    // Mặc định 85 / 80: cùng thực tế 68% → không đạt, không thưởng
    const macDinh = tinhLaiDongKpiPreset(xk, 2, 85, BCSC_MUC_THUONG_GOC, 80)!;
    expect(macDinh.danh_gia).toBe('Không đạt');
    expect(macDinh.thuong_ql).toBe(0);
    expect(macDinh.thuong_nhom_tia).toBe(0);
  });
});

describe('dongNangSuatTinhLai — duyệt giờ chờ chuối sau khi đã lưu Báo cáo sơ chế', () => {
  const ns = { ten_hang_muc: 'Năng suất sơ chế', thuc_te: '2.9', danh_gia: 'Không đạt', muc_tieu: '3.3' };

  it('trừ giờ chờ kéo năng suất qua ngưỡng 90% → có thưởng', () => {
    const cu = tinhLaiDongKpiPreset(ns, 0, 3.3, BCSC_MUC_THUONG_GOC)!;
    expect(cu.thuong_ql).toBe(0);
    const moi = dongNangSuatTinhLai(ns, 3.3, 3.3, BCSC_MUC_THUONG_GOC)!;
    expect(moi).toMatchObject({ thuc_te: '3.3', phan_tram: 100, danh_gia: 'Đạt', thuong_ql: BCSC_MUC_THUONG_GOC.ql.nangSuat });
  });
  it('farm chưa cài mục tiêu → dùng mục tiêu đã lưu; không có mục tiêu nào → chỉ đổi thực tế', () => {
    expect(dongNangSuatTinhLai(ns, 3.3, null, BCSC_MUC_THUONG_GOC)).toMatchObject({ muc_tieu: '3.3', danh_gia: 'Đạt' });
    expect(dongNangSuatTinhLai({ ...ns, muc_tieu: null }, 3.3, null, BCSC_MUC_THUONG_GOC)).toEqual({ thuc_te: '3.3' });
  });
  it('chưa có năng suất hoặc dòng đầu không phải Năng suất → không đụng', () => {
    expect(dongNangSuatTinhLai(ns, null, 3.3, BCSC_MUC_THUONG_GOC)).toBeNull();
    expect(dongNangSuatTinhLai({ ...ns, ten_hang_muc: 'Khác' }, 3.3, 3.3, BCSC_MUC_THUONG_GOC)).toBeNull();
  });
});
