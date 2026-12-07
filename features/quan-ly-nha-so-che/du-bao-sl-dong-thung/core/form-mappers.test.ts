import { describe, expect, it } from 'vitest';
import {
  apBuong45DgdvVaoDuBaoForm,
  apCanMauDgdvVaoDuBaoForm,
  apTongThuDgdvVaoDuBaoForm,
  computeKpiFromForm,
  defaultFormValues,
} from './form-mappers';

const base = {
  ...defaultFormValues(),
  ngay: '2026-10-27',
  id_chi_nhanh: '1',
  so_buong_can_mau: 10,
  tong_can_nang_mau: 250, // 25 kg/buồng
  tong_buong_nhap_thuc_te: 40, // số cũ đã lưu
  ty_le_thu_hoi_thuc_te_pct: 80,
  quy_cach_dong_thung_thuc_te: 13,
};

const khongTon = { ton_dau: 0, ton_cuoi: 0 };

describe('apCanMauDgdvVaoDuBaoForm', () => {
  it('qua mốc (ap_dung) → đè dòng 1–2 bằng Σ cân mẫu các chuyến', () => {
    const v = apCanMauDgdvVaoDuBaoForm(base, { so_buong: 12, tong_kg: 218.4, ap_dung: true });
    expect([v.so_buong_can_mau, v.tong_can_nang_mau]).toEqual([12, 218.4]);
    // KPI tính lại theo số mới: 218,4 / 12 = 18,2 kg/buồng × 40 buồng = 728 kg
    const kpi = computeKpiFromForm(apTongThuDgdvVaoDuBaoForm(v, null, khongTon));
    expect(kpi.can_nang_binh_quan_buong).toBeCloseTo(18.2, 4);
    expect(kpi.tong_khoi_luong_thuc_te).toBeCloseTo(728, 4);
  });

  it('trước mốc (ap_dung false) / chưa tải (undefined) → giữ số nhập tay', () => {
    const v = apCanMauDgdvVaoDuBaoForm(base, { so_buong: 12, tong_kg: 218.4, ap_dung: false });
    expect(v).toBe(base);
    expect(apCanMauDgdvVaoDuBaoForm(base, undefined)).toBe(base);
  });
});

describe('apTongThuDgdvVaoDuBaoForm', () => {
  it('dòng 10 = tồn đầu + Tổng thu ĐGĐV − tồn cuối, dòng 11/13/15 tính lại theo số này', () => {
    const v = apTongThuDgdvVaoDuBaoForm(base, 90, { ton_dau: 20, ton_cuoi: 10 });
    expect(v.tong_buong_nhap_thuc_te).toBe(100);
    const kpi = computeKpiFromForm(v);
    expect(kpi.tong_khoi_luong_thuc_te).toBe(2500);
    expect(kpi.khoi_luong_dong_thung_thuc_te).toBe(2000);
    expect(kpi.tong_so_thung_thuc_te).toBe(154); // 2000 / 13 = 153,8 → 154
  });

  it('số thật: fp1 29/10 = 55 + 506 − 0 = 561; fp3 29/10 = 105 + 814 − 231 = 688', () => {
    expect(apTongThuDgdvVaoDuBaoForm(base, 506, { ton_dau: 55, ton_cuoi: 0 }).tong_buong_nhap_thuc_te).toBe(561);
    expect(apTongThuDgdvVaoDuBaoForm(base, 814, { ton_dau: 105, ton_cuoi: 231 }).tong_buong_nhap_thuc_te).toBe(688);
  });

  it('chưa có Báo cáo sơ chế (tồn 0) → bằng Tổng thu; Tổng thu 0 vẫn ghi đè số cũ', () => {
    expect(apTongThuDgdvVaoDuBaoForm(base, 506, khongTon).tong_buong_nhap_thuc_te).toBe(506);
    expect(apTongThuDgdvVaoDuBaoForm(base, 0, khongTon).tong_buong_nhap_thuc_te).toBe(0);
  });

  it('trừ buồng không sơ chế (KSC) cùng ngày: 55 + 506 − 12 − 0 = 549', () => {
    expect(apTongThuDgdvVaoDuBaoForm(base, 506, { ton_dau: 55, ton_cuoi: 0 }, 12).tong_buong_nhap_thuc_te).toBe(549);
    expect(apTongThuDgdvVaoDuBaoForm(base, 814, { ton_dau: 105, ton_cuoi: 231 }, null).tong_buong_nhap_thuc_te).toBe(688);
  });

  it('tồn cuối lớn hơn tồn đầu + thu → 0, không âm', () => {
    expect(apTongThuDgdvVaoDuBaoForm(base, 10, { ton_dau: 0, ton_cuoi: 30 }).tong_buong_nhap_thuc_te).toBe(0);
  });

  it('thiếu Tổng thu hoặc tồn (null/undefined) → giữ số đã lưu', () => {
    expect(apTongThuDgdvVaoDuBaoForm(base, null, khongTon)).toBe(base);
    expect(apTongThuDgdvVaoDuBaoForm(base, undefined, khongTon)).toBe(base);
    expect(apTongThuDgdvVaoDuBaoForm(base, 100, null)).toBe(base);
    expect(apTongThuDgdvVaoDuBaoForm(base, 100, undefined)).toBe(base);
  });
});

describe('apBuong45DgdvVaoDuBaoForm', () => {
  it('đè dòng 10.1 theo ĐGĐV, rồi KPI quy đổi: 40 buồng, 10 buồng 4-5 nải, 65% → 36,5 buồng', () => {
    const v = apBuong45DgdvVaoDuBaoForm(base, 10);
    expect(v.so_buong_4_5_nai).toBe(10);
    expect(v.ty_le_quy_doi_4_5_nai_pct).toBe(65);
    const kpi = computeKpiFromForm(v);
    expect(kpi.tong_buong_quy_doi_thuc_te).toBeCloseTo(36.5, 6);
    expect(kpi.tong_khoi_luong_thuc_te).toBeCloseTo(25 * 36.5, 6);
  });

  it('chưa tải được (null/undefined/NaN) → giữ số đã lưu; số âm → 0', () => {
    expect(apBuong45DgdvVaoDuBaoForm(base, null)).toBe(base);
    expect(apBuong45DgdvVaoDuBaoForm(base, undefined)).toBe(base);
    expect(apBuong45DgdvVaoDuBaoForm(base, Number.NaN)).toBe(base);
    expect(apBuong45DgdvVaoDuBaoForm(base, -3).so_buong_4_5_nai).toBe(0);
  });
});
