import { describe, expect, it } from 'vitest';
import { computeDuBaoSlDongThungKpi, type DuBaoSlDongThungKpiInput } from './kpi';

// Số theo phiếu 07/12/2026 NSC fp2: 18 buồng mẫu / 344,3 kg; 160 buồng KH; 143 buồng TT; 95%; 13 kg/thùng.
function dauVao(p: Partial<DuBaoSlDongThungKpiInput> = {}): DuBaoSlDongThungKpiInput {
  return {
    so_buong_can_mau: 18,
    tong_can_nang_mau: 344.3,
    tong_buong_nhap_ke_hoach: 160,
    ty_le_thu_hoi_ke_hoach: 0.95,
    quy_cach_dong_thung_ke_hoach: 13,
    tong_buong_nhap_thuc_te: 143,
    so_buong_4_5_nai: 0,
    ty_le_quy_doi_4_5_nai: 0.65,
    ty_le_thu_hoi_thuc_te: 0.95,
    quy_cach_dong_thung_thuc_te: 13,
    ...p,
  };
}

describe('computeDuBaoSlDongThungKpi — quy đổi buồng 4-5 nải', () => {
  it('không có buồng 4-5 nải → giữ nguyên công thức cũ (10.2 = dòng 10)', () => {
    const k = computeDuBaoSlDongThungKpi(dauVao());
    expect(k.tong_buong_quy_doi_thuc_te).toBe(143);
    expect(k.tong_khoi_luong_thuc_te).toBeCloseTo(2735.2722, 3);
    expect(k.tong_so_thung_thuc_te).toBe(200);
  });

  it('10.2 = (10 − 10.1) + 10.1 × % quy đổi; dòng 11 = BQ × 10.2', () => {
    const k = computeDuBaoSlDongThungKpi(dauVao({ so_buong_4_5_nai: 17 }));
    expect(k.tong_buong_quy_doi_thuc_te).toBeCloseTo(137.05, 6);
    expect(k.tong_khoi_luong_thuc_te).toBeCloseTo((344.3 / 18) * 137.05, 6);
    expect(k.khoi_luong_dong_thung_thuc_te).toBeCloseTo((344.3 / 18) * 137.05 * 0.95, 6);
    expect(k.tong_so_thung_thuc_te).toBe(192);
  });

  it('buồng 4-5 nải lớn hơn dòng 10 → kẹp bằng dòng 10', () => {
    const k = computeDuBaoSlDongThungKpi(dauVao({ tong_buong_nhap_thuc_te: 10, so_buong_4_5_nai: 15 }));
    expect(k.tong_buong_quy_doi_thuc_te).toBeCloseTo(6.5, 6);
  });

  it('% quy đổi ngoài [0, 1] bị kẹp; âm/NaN coi như 0', () => {
    expect(computeDuBaoSlDongThungKpi(dauVao({ so_buong_4_5_nai: 20, ty_le_quy_doi_4_5_nai: 1.5 })).tong_buong_quy_doi_thuc_te).toBe(143);
    expect(computeDuBaoSlDongThungKpi(dauVao({ so_buong_4_5_nai: 20, ty_le_quy_doi_4_5_nai: Number.NaN })).tong_buong_quy_doi_thuc_te).toBe(123);
  });

  it('phần kế hoạch (dòng 4–9) không đổi', () => {
    const cu = computeDuBaoSlDongThungKpi(dauVao());
    const moi = computeDuBaoSlDongThungKpi(dauVao({ so_buong_4_5_nai: 17 }));
    expect(moi.tong_khoi_luong_ke_hoach).toBe(cu.tong_khoi_luong_ke_hoach);
    expect(moi.tong_so_thung_ke_hoach).toBe(224);
  });
});
