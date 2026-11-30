import { describe, expect, it } from 'vitest';
import { tongHopTheoDonVi, tongHopTheoLoaiLoi, xepLoai, type DongKpiInput } from './kpi';

const farm = (id: string, ten: string) => ({ loai_don_vi: 'farm' as const, id_chi_nhanh: id, ten_chi_nhanh: ten });
const loi = (id: string, ten: string) => ({ id_loai_loi: id, ten_loai_loi: ten });

/** 5 vụ mẫu trong file Excel Quan_Ly_Customer_Complaint_Theo_Cont_2026 (sheet THEO_DOI_COMPLAINT). */
const MAU_EXCEL: DongKpiInput[] = [
  { id_vu_viec: '1', loai_don_vi: 'van_tai_cang', id_chi_nhanh: null, ten_chi_nhanh: null, ...loi('4', 'Chín vàng'), sl_thung_xuat: 1080, sl_thung_loi: 162, boi_thuong_usd: 850 },
  { id_vu_viec: '2', ...farm('6', 'fp6'), ...loi('1', 'Cấn dập'), sl_thung_xuat: 540, sl_thung_loi: 45, boi_thuong_usd: 220 },
  { id_vu_viec: '3', ...farm('2', 'fp2'), ...loi('5', 'Nấm xanh'), sl_thung_xuat: 600, sl_thung_loi: 72, boi_thuong_usd: 410 },
  { id_vu_viec: '4', ...farm('6', 'fp6'), ...loi('2', 'Thối trái'), sl_thung_xuat: 540, sl_thung_loi: 38, boi_thuong_usd: 290 },
  { id_vu_viec: '5', ...farm('3', 'fp3'), ...loi('6', 'Sai quy cách/Tem'), sl_thung_xuat: 1080, sl_thung_loi: 18, boi_thuong_usd: 90 },
];

describe('xepLoai — ngưỡng như cột «Đánh giá mức độ» của Excel', () => {
  it('0 vụ → đạt chuẩn; > ngưỡng → cảnh báo đỏ; đúng ngưỡng → cần khắc phục', () => {
    expect(xepLoai(0, 0, 5)).toBe('dat_chuan');
    expect(xepLoai(1, 0.0501, 5)).toBe('canh_bao_do');
    expect(xepLoai(1, 0.05, 5)).toBe('can_khac_phuc');
    expect(xepLoai(1, 0.0167, 5)).toBe('can_khac_phuc');
  });
});

describe('tongHopTheoDonVi', () => {
  it('khớp sheet TONG_HOP_KPI_FARM với 5 vụ mẫu', () => {
    const { rows, tong } = tongHopTheoDonVi(MAU_EXCEL, 5, [
      { loai_don_vi: 'farm', id_chi_nhanh: '1', ten: 'fp1' },
      { loai_don_vi: 'farm', id_chi_nhanh: '2', ten: 'fp2' },
      { loai_don_vi: 'farm', id_chi_nhanh: '3', ten: 'fp3' },
      { loai_don_vi: 'farm', id_chi_nhanh: '6', ten: 'fp6' },
      { loai_don_vi: 'van_tai_cang', id_chi_nhanh: null, ten: 'Vận tải / Cảng' },
    ]);
    const theo = Object.fromEntries(rows.map((r) => [r.ten, r]));
    expect(theo.fp1).toMatchObject({ so_vu: 0, thung_xuat: 0, thung_loi: 0, xep_loai: 'dat_chuan' });
    expect(theo.fp2).toMatchObject({ so_vu: 1, thung_xuat: 600, thung_loi: 72, boi_thuong_usd: 410, xep_loai: 'canh_bao_do' });
    expect(theo.fp3).toMatchObject({ so_vu: 1, thung_xuat: 1080, thung_loi: 18, boi_thuong_usd: 90, xep_loai: 'can_khac_phuc' });
    expect(theo.fp6).toMatchObject({ so_vu: 2, thung_xuat: 1080, thung_loi: 83, boi_thuong_usd: 510, xep_loai: 'canh_bao_do' });
    expect(theo.fp6.ty_le_loi).toBeCloseTo(0.07685, 4);
    expect(theo['Vận tải / Cảng']).toMatchObject({ so_vu: 1, thung_loi: 162, boi_thuong_usd: 850 });
    expect(rows.map((r) => r.ten)).toEqual(['fp1', 'fp2', 'fp3', 'fp6', 'Vận tải / Cảng']);
    expect(tong).toMatchObject({ so_vu: 5, thung_xuat: 3840, thung_loi: 335, boi_thuong_usd: 1860 });
    expect(tong.ty_le_loi).toBeCloseTo(0.08724, 4);
  });

  it('một vụ, cùng farm 2 loại lỗi: đếm 1 vụ, thùng xuất lấy MAX không cộng dồn', () => {
    const { rows } = tongHopTheoDonVi(
      [
        { id_vu_viec: '9', ...farm('6', 'fp6'), ...loi('1', 'Cấn dập'), sl_thung_xuat: 540, sl_thung_loi: 20, boi_thuong_usd: 100 },
        { id_vu_viec: '9', ...farm('6', 'fp6'), ...loi('2', 'Thối trái'), sl_thung_xuat: 540, sl_thung_loi: 10, boi_thuong_usd: 50.5 },
      ],
      5,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ so_vu: 1, thung_xuat: 540, thung_loi: 30, boi_thuong_usd: 150.5 });
  });

  it('không có dữ liệu → tỷ lệ 0, không chia cho 0', () => {
    const { tong } = tongHopTheoDonVi([], 5);
    expect(tong).toEqual({ so_vu: 0, thung_xuat: 0, thung_loi: 0, ty_le_loi: 0, boi_thuong_usd: 0 });
  });
});

describe('tongHopTheoLoaiLoi', () => {
  it('khớp bảng «Cơ cấu loại lỗi» của Excel, giữ loại 0 vụ', () => {
    const { rows, tong } = tongHopTheoLoaiLoi(MAU_EXCEL, [
      { id: '1', ten: 'Cấn dập' },
      { id: '3', ten: 'Chín xanh' },
      { id: '4', ten: 'Chín vàng' },
    ]);
    const theo = Object.fromEntries(rows.map((r) => [r.ten, r]));
    expect(theo['Chín xanh']).toMatchObject({ so_vu: 0, thung_loi: 0, ty_trong: 0 });
    expect(theo['Chín vàng'].ty_trong).toBeCloseTo(0.48358, 4);
    expect(theo['Cấn dập']).toMatchObject({ so_vu: 1, thung_loi: 45, boi_thuong_usd: 220 });
    expect(tong).toEqual({ so_vu: 5, thung_loi: 335, ty_trong: 1, boi_thuong_usd: 1860 });
  });
});
