/**
 * Hằng số cột, kiểu dòng DB và hàm map dòng sang kiểu app.
 * (Tách từ phieu-kho-pt-db.service.ts — file gốc là barrel re-export.)
 */
import type { PhieuKhoPT, PhieuKhoPTChiTiet, LoaiPhieuKhoPT, ChiTietPhieuKhoPTFlat, TrangThaiPhieuKhoPT, TrangThaiSuaPhieuKhoPT } from '../core/types';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';

export const PHIEU_PT_CHI_TIET_ROW_SELECT =
  'id, id_phieu_kho, id_hang_hoa, ten_hang_hoa, don_vi_tinh, pham_cap, hang_muc, so_luong, don_gia, thanh_tien, so_lot, ghi_chu, nguoi_tao_id, ten_nguoi_tao, tg_tao, tg_cap_nhat';

export const PHIEU_PT_SUMMARY_SELECT =
  'id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, trang_thai, mo_ta, id_nguoi_duyet, nguoi_tao_id, ten_nguoi_tao, id_de_xuat_mua_hang, so_phieu_de_xuat, tg_tao, tg_cap_nhat, so_dong, tong_so_luong, tong_tien, ref_ten_kho, ref_ten_kho_den, ref_ten_nguoi_tao, ref_ten_nguoi_duyet, trang_thai_sua, id_nguoi_xin_sua, ten_nguoi_xin_sua, ly_do_xin_sua, tg_xin_sua, id_nguoi_cap_sua, ten_nguoi_cap_sua, tg_cap_sua, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan, ref_ten_nguoi_nhan';

export const PHIEU_PT_HEADER_ROW_SELECT =
  'id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, trang_thai, mo_ta, trao_doi, id_nguoi_duyet, nguoi_tao_id, ten_nguoi_tao, id_de_xuat_mua_hang, so_phieu_de_xuat, tg_tao, tg_cap_nhat, trang_thai_sua, id_nguoi_xin_sua, ten_nguoi_xin_sua, ly_do_xin_sua, tg_xin_sua, id_nguoi_cap_sua, ten_nguoi_cap_sua, tg_cap_sua, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan';

export interface PhieuKhoPTDbRow {
  id: number;
  so_phieu: string;
  ngay: string;
  loai: string;
  kho_id: number;
  ten_kho: string | null;
  kho_den_id: number | null;
  ten_kho_den: string | null;
  trang_thai: string;
  mo_ta?: string | null;
  trao_doi?: string | null;
  id_nguoi_duyet?: number | null;
  nguoi_tao_id: number | null;
  ten_nguoi_tao: string | null;
  id_de_xuat_mua_hang?: number | null;
  so_phieu_de_xuat?: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
  trang_thai_sua?: string | null;
  id_nguoi_xin_sua?: number | null;
  ten_nguoi_xin_sua?: string | null;
  ly_do_xin_sua?: string | null;
  tg_xin_sua?: string | null;
  id_nguoi_cap_sua?: number | null;
  ten_nguoi_cap_sua?: string | null;
  tg_cap_sua?: string | null;
  id_nguoi_nhan?: number | null;
  ten_nguoi_nhan?: string | null;
  tg_nhan?: string | null;
}

export interface ChiTietDbRow {
  id: number;
  id_phieu_kho: number;
  id_hang_hoa: number;
  ten_hang_hoa: string | null;
  don_vi_tinh: string | null;
  pham_cap: string | null;
  hang_muc: string | null;
  so_luong: number;
  don_gia: number | null;
  thanh_tien: number | null;
  so_lot: string | null;
  ghi_chu: string | null;
  nguoi_tao_id: number | null;
  ten_nguoi_tao: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

export type PhieuKhoPTSummaryRow = PhieuKhoPTDbRow & {
  so_dong: number;
  tong_so_luong: number | string | null;
  tong_tien: number | string | null;
  ref_ten_kho?: string | null;
  ref_ten_kho_den?: string | null;
  ref_ten_nguoi_tao?: string | null;
  ref_ten_nguoi_duyet?: string | null;
  ref_ten_nguoi_nhan?: string | null;
};

export function mapPhieuKhoPTSummaryRowToPhieu(row: PhieuKhoPTSummaryRow): PhieuKhoPT {
  const ten_kho = row.ref_ten_kho ?? row.ten_kho ?? undefined;
  const ten_kho_den = row.kho_den_id != null ? (row.ref_ten_kho_den ?? row.ten_kho_den ?? undefined) : undefined;
  const ten_nguoi_tao = row.nguoi_tao_id != null ? (row.ten_nguoi_tao ?? row.ref_ten_nguoi_tao ?? undefined) : undefined;
  const ten_nguoi_duyet = row.id_nguoi_duyet != null ? (row.ref_ten_nguoi_duyet ?? undefined) : undefined;
  const ten_nguoi_nhan = row.id_nguoi_nhan != null ? (row.ref_ten_nguoi_nhan ?? row.ten_nguoi_nhan ?? undefined) : undefined;
  const phieu = rowToPhieu(row as PhieuKhoPTDbRow, { ten_kho, ten_kho_den, ten_nguoi_tao, ten_nguoi_duyet, ten_nguoi_nhan });
  phieu.tong_so_dong = Number(row.so_dong) || 0;
  phieu.tong_so_luong = Number(row.tong_so_luong) || 0;
  phieu.tong_tien = Number(row.tong_tien) || 0;
  return phieu;
}

export interface PhieuKhoPTChiTietFlatViewRow {
  chi_tiet_id: number;
  id_phieu_kho: number;
  id_hang_hoa: number;
  ten_hang_hoa: string | null;
  don_vi_tinh: string | null;
  pham_cap: string | null;
  hang_muc: string | null;
  so_luong: number | string | null;
  don_gia: number | string | null;
  thanh_tien: number | string | null;
  so_lot: string | null;
  ghi_chu: string | null;
  chi_tiet_nguoi_tao_id: number | null;
  chi_tiet_ten_nguoi_tao: string | null;
  chi_tiet_tg_tao: string | null;
  chi_tiet_tg_cap_nhat: string | null;
  phieu_id: number;
  so_phieu: string;
  ngay: string;
  loai: string;
  kho_id: number;
  ten_kho: string | null;
  kho_den_id: number | null;
  ten_kho_den: string | null;
  trang_thai: string;
  mo_ta: string | null;
  trao_doi: string | null;
  phieu_nguoi_tao_id: number | null;
  phieu_ten_nguoi_tao: string | null;
  id_nguoi_duyet: number | null;
  id_nguoi_nhan: number | null;
  ten_nguoi_nhan: string | null;
  tg_nhan: string | null;
  phieu_tg_tao: string | null;
  phieu_tg_cap_nhat: string | null;
  ma_hang: string | null;
}

export const PHIEU_PT_CHI_TIET_FLAT_SELECT =
  'chi_tiet_id, id_phieu_kho, id_hang_hoa, ten_hang_hoa, don_vi_tinh, pham_cap, hang_muc, so_luong, don_gia, thanh_tien, so_lot, ghi_chu, chi_tiet_nguoi_tao_id, chi_tiet_ten_nguoi_tao, chi_tiet_tg_tao, chi_tiet_tg_cap_nhat, phieu_id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, trang_thai, mo_ta, trao_doi, phieu_nguoi_tao_id, phieu_ten_nguoi_tao, id_nguoi_duyet, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan, phieu_tg_tao, phieu_tg_cap_nhat, ma_hang';

export function rowToPhieu(
  row: PhieuKhoPTDbRow,
  enrich?: {
    ten_kho?: string;
    ten_kho_den?: string;
    ten_nguoi_tao?: string;
    ten_nguoi_duyet?: string;
    ten_nguoi_nhan?: string;
  }
): PhieuKhoPT {
  return {
    id: String(row.id),
    so_phieu: row.so_phieu,
    ngay: row.ngay,
    loai: row.loai as LoaiPhieuKhoPT,
    kho_id: String(row.kho_id),
    ten_kho: enrich?.ten_kho ?? row.ten_kho ?? undefined,
    kho_den_id: row.kho_den_id != null ? String(row.kho_den_id) : undefined,
    ten_kho_den: enrich?.ten_kho_den ?? row.ten_kho_den ?? undefined,
    trang_thai: (row.trang_thai as TrangThaiPhieuKhoPT) || 'Chờ duyệt',
    mo_ta: row.mo_ta ?? undefined,
    trao_doi: row.trao_doi ?? undefined,
    id_nguoi_duyet: row.id_nguoi_duyet ?? undefined,
    ten_nguoi_duyet: enrich?.ten_nguoi_duyet,
    id_nguoi_nhan: row.id_nguoi_nhan ?? undefined,
    ten_nguoi_nhan: enrich?.ten_nguoi_nhan ?? row.ten_nguoi_nhan ?? undefined,
    tg_nhan: row.tg_nhan ?? undefined,
    nguoi_tao_id: row.nguoi_tao_id ?? undefined,
    ten_nguoi_tao: enrich?.ten_nguoi_tao ?? row.ten_nguoi_tao ?? undefined,
    id_de_xuat_mua_hang: row.id_de_xuat_mua_hang != null ? String(row.id_de_xuat_mua_hang) : null,
    so_phieu_de_xuat: row.so_phieu_de_xuat ?? null,
    trang_thai_sua: (row.trang_thai_sua as TrangThaiSuaPhieuKhoPT | null | undefined) ?? null,
    id_nguoi_xin_sua: row.id_nguoi_xin_sua ?? null,
    ten_nguoi_xin_sua: row.ten_nguoi_xin_sua ?? null,
    ly_do_xin_sua: row.ly_do_xin_sua ?? null,
    tg_xin_sua: row.tg_xin_sua ?? null,
    id_nguoi_cap_sua: row.id_nguoi_cap_sua ?? null,
    ten_nguoi_cap_sua: row.ten_nguoi_cap_sua ?? null,
    tg_cap_sua: row.tg_cap_sua ?? null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

export function rowToChiTiet(
  row: ChiTietDbRow,
  idPhieuKhoStr: string,
  enrich?: { ma_hang?: string; ten_danh_muc?: string }
): PhieuKhoPTChiTiet {
  return {
    id: String(row.id),
    id_phieu_kho: idPhieuKhoStr,
    id_hang_hoa: String(row.id_hang_hoa),
    ten_hang_hoa: row.ten_hang_hoa ?? undefined,
    so_luong: Number(row.so_luong),
    don_gia: row.don_gia != null ? Number(row.don_gia) : undefined,
    thanh_tien: row.thanh_tien != null ? Number(row.thanh_tien) : undefined,
    don_vi_tinh: row.don_vi_tinh ?? undefined,
    pham_cap: row.pham_cap ?? null,
    hang_muc: row.hang_muc ?? null,
    so_lot: row.so_lot ?? undefined,
    ghi_chu: row.ghi_chu ?? undefined,
    nguoi_tao_id: row.nguoi_tao_id ?? undefined,
    ten_nguoi_tao: row.ten_nguoi_tao ?? undefined,
    tg_tao: row.tg_tao ?? undefined,
    tg_cap_nhat: row.tg_cap_nhat ?? undefined,
    ma_hang: enrich?.ma_hang,
    ten_hang: row.ten_hang_hoa ?? undefined,
    ten_danh_muc: enrich?.ten_danh_muc,
  };
}

let nvMapCache: Promise<Record<string, string>> | null = null;
export async function getNvMap(): Promise<Record<string, string>> {
  if (!nvMapCache) {
    nvMapCache = getEmployeesRef().then((employees) => {
      const nvMap: Record<string, string> = {};
      employees.forEach((e) => {
        nvMap[e.id] = e.ho_ten;
      });
      return nvMap;
    });
  }
  return nvMapCache;
}

export function mapPhieuKhoPTChiTietFlatViewRows(flatRows: PhieuKhoPTChiTietFlatViewRow[], nvMap: Record<string, string>): ChiTietPhieuKhoPTFlat[] {
  const flat: ChiTietPhieuKhoPTFlat[] = flatRows.map((r) => {
    const lineNvId = r.chi_tiet_nguoi_tao_id != null ? r.chi_tiet_nguoi_tao_id : undefined;
    const lineTenNv =
      (typeof r.chi_tiet_ten_nguoi_tao === 'string' && r.chi_tiet_ten_nguoi_tao.trim() !== ''
        ? r.chi_tiet_ten_nguoi_tao.trim()
        : undefined) ?? (lineNvId != null ? nvMap[String(lineNvId)] : undefined);
    const maHang = r.ma_hang?.trim() ? r.ma_hang.trim() : undefined;
    return {
      id: String(r.chi_tiet_id),
      id_phieu_kho: String(r.phieu_id),
      so_phieu: r.so_phieu,
      ngay: r.ngay,
      loai: r.loai as LoaiPhieuKhoPT,
      kho_id: String(r.kho_id),
      ten_kho: r.ten_kho ?? undefined,
      kho_den_id: r.kho_den_id != null ? String(r.kho_den_id) : undefined,
      ten_kho_den: r.ten_kho_den ?? undefined,
      trang_thai: (r.trang_thai as TrangThaiPhieuKhoPT) || 'Chờ duyệt',
      mo_ta: r.mo_ta ?? undefined,
      trao_doi: r.trao_doi ?? undefined,
      phieu_tg_tao: r.phieu_tg_tao ?? undefined,
      phieu_tg_cap_nhat: r.phieu_tg_cap_nhat ?? undefined,
      id_nguoi_duyet: r.id_nguoi_duyet != null ? r.id_nguoi_duyet : undefined,
      ten_nguoi_duyet: r.id_nguoi_duyet != null ? nvMap[String(r.id_nguoi_duyet)] : undefined,
      id_nguoi_nhan: r.id_nguoi_nhan != null ? r.id_nguoi_nhan : undefined,
      ten_nguoi_nhan: r.id_nguoi_nhan != null ? (r.ten_nguoi_nhan ?? nvMap[String(r.id_nguoi_nhan)] ?? undefined) : undefined,
      tg_nhan: r.tg_nhan ?? undefined,
      nguoi_tao_id: r.phieu_nguoi_tao_id != null ? r.phieu_nguoi_tao_id : undefined,
      ten_nguoi_tao: r.phieu_nguoi_tao_id != null ? nvMap[String(r.phieu_nguoi_tao_id)] : undefined,
      id_hang_hoa: String(r.id_hang_hoa),
      ten_hang_hoa: r.ten_hang_hoa ?? undefined,
      ma_hang: maHang,
      ten_hang: r.ten_hang_hoa ?? undefined,
      so_luong: Number(r.so_luong),
      don_gia: r.don_gia != null ? Number(r.don_gia) : undefined,
      thanh_tien: r.thanh_tien != null ? Number(r.thanh_tien) : undefined,
      don_vi_tinh: r.don_vi_tinh ?? undefined,
      pham_cap: r.pham_cap ?? null,
      hang_muc: r.hang_muc ?? null,
      so_lot: r.so_lot ?? undefined,
      ghi_chu: r.ghi_chu ?? undefined,
      chi_tiet_nguoi_tao_id: lineNvId,
      chi_tiet_ten_nguoi_tao: lineTenNv,
      chi_tiet_tg_tao: r.chi_tiet_tg_tao ?? undefined,
      chi_tiet_tg_cap_nhat: r.chi_tiet_tg_cap_nhat ?? undefined,
    };
  });
  flat.sort(
    (a, b) =>
      (b.ngay || '').localeCompare(a.ngay || '') ||
      (a.so_phieu || '').localeCompare(b.so_phieu || '') ||
      (a.ma_hang ?? '').localeCompare(b.ma_hang ?? '')
  );
  return flat;
}
