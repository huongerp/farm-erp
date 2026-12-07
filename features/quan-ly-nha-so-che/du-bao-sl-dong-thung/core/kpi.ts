import type { FarmDuBaoSlDongThung } from './types';

/** Đầu vào số (tỷ lệ thu hồi dạng 0–1). */
export interface DuBaoSlDongThungKpiInput {
  so_buong_can_mau: number;
  tong_can_nang_mau: number;
  tong_buong_nhap_ke_hoach: number;
  ty_le_thu_hoi_ke_hoach: number;
  quy_cach_dong_thung_ke_hoach: number;
  tong_buong_nhap_thuc_te: number;
  /** Dòng 10.1 — buồng 4-5 nải (nằm trong dòng 10). */
  so_buong_4_5_nai: number;
  /** % quy đổi 4-5 nải dạng 0–1. */
  ty_le_quy_doi_4_5_nai: number;
  ty_le_thu_hoi_thuc_te: number;
  quy_cach_dong_thung_thuc_te: number;
}

export interface DuBaoSlDongThungKpi {
  can_nang_binh_quan_buong: number | null;
  tong_khoi_luong_ke_hoach: number;
  khoi_luong_dong_thung_ke_hoach: number;
  tong_so_thung_ke_hoach: number;
  /** Dòng 10.2 — tổng buồng quy đổi chuẩn. */
  tong_buong_quy_doi_thuc_te: number;
  tong_khoi_luong_thuc_te: number;
  khoi_luong_dong_thung_thuc_te: number;
  tong_so_thung_thuc_te: number;
}

function safeDiv(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return 0;
  return a / b;
}

function roundBoxes(packingKg: number, kgPerBox: number): number {
  if (!Number.isFinite(packingKg) || !Number.isFinite(kgPerBox) || kgPerBox <= 0) return 0;
  return Math.round(packingKg / kgPerBox);
}

export function computeDuBaoSlDongThungKpiFromFarm(row: FarmDuBaoSlDongThung): DuBaoSlDongThungKpi {
  /* Nếu DB đã có GENERATED columns → đọc trực tiếp để đồng nhất với DB.
     Fallback sang compute khi cột chưa tồn tại (trước khi chạy migration). */
  const hasGenerated =
    row.can_nang_binh_quan_buong !== undefined &&
    row.tong_khoi_luong_ke_hoach !== undefined &&
    row.tong_so_thung_ke_hoach !== undefined &&
    row.tong_buong_quy_doi_thuc_te !== undefined &&
    row.tong_khoi_luong_thuc_te !== undefined &&
    row.tong_so_thung_thuc_te !== undefined;

  if (hasGenerated) {
    const canBQ = row.can_nang_binh_quan_buong;
    const r6 = Math.min(1, Math.max(0, Number(row.ty_le_thu_hoi_ke_hoach) || 0));
    const r12 = Math.min(1, Math.max(0, Number(row.ty_le_thu_hoi_thuc_te) || 0));
    return {
      can_nang_binh_quan_buong: canBQ,
      tong_khoi_luong_ke_hoach: row.tong_khoi_luong_ke_hoach,
      khoi_luong_dong_thung_ke_hoach: row.tong_khoi_luong_ke_hoach * r6,
      tong_so_thung_ke_hoach: row.tong_so_thung_ke_hoach,
      tong_buong_quy_doi_thuc_te: row.tong_buong_quy_doi_thuc_te ?? row.tong_buong_nhap_thuc_te,
      tong_khoi_luong_thuc_te: row.tong_khoi_luong_thuc_te,
      khoi_luong_dong_thung_thuc_te: row.tong_khoi_luong_thuc_te * r12,
      tong_so_thung_thuc_te: row.tong_so_thung_thuc_te,
    };
  }

  return computeDuBaoSlDongThungKpi({
    so_buong_can_mau: row.so_buong_can_mau,
    tong_can_nang_mau: row.tong_can_nang_mau,
    tong_buong_nhap_ke_hoach: row.tong_buong_nhap_ke_hoach,
    ty_le_thu_hoi_ke_hoach: row.ty_le_thu_hoi_ke_hoach,
    quy_cach_dong_thung_ke_hoach: row.quy_cach_dong_thung_ke_hoach,
    tong_buong_nhap_thuc_te: row.tong_buong_nhap_thuc_te,
    so_buong_4_5_nai: row.so_buong_4_5_nai ?? 0,
    ty_le_quy_doi_4_5_nai: row.ty_le_quy_doi_4_5_nai ?? 0.65,
    ty_le_thu_hoi_thuc_te: row.ty_le_thu_hoi_thuc_te,
    quy_cach_dong_thung_thuc_te: row.quy_cach_dong_thung_thuc_te,
  });
}

export function computeDuBaoSlDongThungKpi(v: DuBaoSlDongThungKpiInput): DuBaoSlDongThungKpi {
  const n = Math.max(0, Math.floor(Number(v.so_buong_can_mau) || 0));
  const w = Number(v.tong_can_nang_mau) || 0;
  const canBQ = n > 0 ? safeDiv(w, n) : null;

  const b4 = Math.max(0, Math.floor(Number(v.tong_buong_nhap_ke_hoach) || 0));
  const r6 = Math.min(1, Math.max(0, Number(v.ty_le_thu_hoi_ke_hoach) || 0));
  const s8 = Math.max(0, Number(v.quy_cach_dong_thung_ke_hoach) || 0);

  const b10 = Math.max(0, Math.floor(Number(v.tong_buong_nhap_thuc_te) || 0));
  const r12 = Math.min(1, Math.max(0, Number(v.ty_le_thu_hoi_thuc_te) || 0));
  const s14 = Math.max(0, Number(v.quy_cach_dong_thung_thuc_te) || 0);
  // 10.1 nằm trong dòng 10 nên kẹp ≤ dòng 10; 10.2 = (10 − 10.1) + 10.1 × tỷ lệ quy đổi.
  const b45 = Math.min(b10, Math.max(0, Math.floor(Number(v.so_buong_4_5_nai) || 0)));
  const rQd = Math.min(1, Math.max(0, Number(v.ty_le_quy_doi_4_5_nai) || 0));
  const buongQuyDoi = b10 - b45 + b45 * rQd;

  const tongKlKh = canBQ != null ? canBQ * b4 : 0;
  const dongThungKh = tongKlKh * r6;
  const thungKh = roundBoxes(dongThungKh, s8);

  const tongKlTt = canBQ != null ? canBQ * buongQuyDoi : 0;
  const dongThungTt = tongKlTt * r12;
  const thungTt = roundBoxes(dongThungTt, s14);

  return {
    can_nang_binh_quan_buong: canBQ,
    tong_khoi_luong_ke_hoach: tongKlKh,
    khoi_luong_dong_thung_ke_hoach: dongThungKh,
    tong_so_thung_ke_hoach: thungKh,
    tong_buong_quy_doi_thuc_te: buongQuyDoi,
    tong_khoi_luong_thuc_te: tongKlTt,
    khoi_luong_dong_thung_thuc_te: dongThungTt,
    tong_so_thung_thuc_te: thungTt,
  };
}
