/**
 * Hằng số cột, kiểu dòng DB và hàm map dòng sang kiểu app.
 * (Tách từ phieu-kho-db.service.ts — file gốc là barrel re-export.)
 */
import type { PhieuKho, PhieuKhoChiTiet, LoaiPhieuKho, ChiTietPhieuKhoFlat, TrangThaiPhieuKho } from '../core/types';
import { getKhoRef } from '../../danh-sach-kho/services/kho-service';
import { getDoiTacRef } from '../../danh-sach-doi-tac/services/doi-tac-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';

export const TABLE_PHIEU = 'fp_mh_phieu_kho';
export const TABLE_CHI_TIET = 'fp_mh_phieu_kho_chi_tiet';
/** Chi tiết đợt kiểm kê kho — cột id_phieu_kho_dieu_chinh trỏ tới phiếu điều chỉnh tồn. */
export const TABLE_DOT_KK_KHO_CHI_TIET = 'fp_mh_dot_kiem_ke_kho_chi_tiet';

export const PHIEU_KHO_CHI_TIET_ROW_SELECT =
  'id, id_phieu_kho, id_hang_hoa, ten_hang_hoa, don_vi_tinh, pham_cap, so_luong, don_gia, thanh_tien, so_lot, ghi_chu, nguoi_tao_id, ten_nguoi_tao, tg_tao, tg_cap_nhat';

/** Cột view summary — có mo_ta cho list; vẫn bỏ trao_doi (dài, chỉ cần khi mở chi tiết). */
export const PHIEU_KHO_SUMMARY_SELECT =
  'id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, id_nha_cung_cap, id_khach_hang, id_don_dat_hang, trang_thai, mo_ta, id_nguoi_duyet, nguoi_tao_id, ten_nguoi_tao, tg_tao, tg_cap_nhat, so_dong, tong_so_luong, tong_tien, ref_ten_kho, ref_ten_kho_den, ref_ten_nha_cung_cap, ref_ten_khach_hang, ref_ten_nguoi_tao, ref_ten_nguoi_duyet, ref_so_po_don_dat_hang, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan, ref_ten_nguoi_nhan';

export const PHIEU_KHO_HEADER_ROW_SELECT =
  'id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, id_nha_cung_cap, id_khach_hang, id_don_dat_hang, trang_thai, mo_ta, trao_doi, id_nguoi_duyet, nguoi_tao_id, ten_nguoi_tao, tg_tao, tg_cap_nhat, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan, id_chi_phi_tai_san';

/** View DB: xem docs/db-schema-baseline.sql. */
export const VIEW_PHIEU_KHO_SUMMARY = 'v_phieu_kho_summary';
/** View DB: xem docs/db-schema-baseline.sql. */
export const VIEW_PHIEU_KHO_CHI_TIET_FLAT = 'v_phieu_kho_chi_tiet_flat';

/** Row fp_mh_phieu_kho từ DB */
export interface PhieuKhoDbRow {
  id: number;
  so_phieu: string;
  ngay: string;
  loai: string;
  kho_id: number;
  ten_kho: string | null;
  kho_den_id: number | null;
  ten_kho_den: string | null;
  id_nha_cung_cap: number | null;
  id_khach_hang: number | null;
  trang_thai: string;
  mo_ta?: string | null;
  /** Optional khi chỉ load summary list (không select trao_doi). */
  trao_doi?: string | null;
  /** Cột mới trong DB; có thể chưa có trên bản DB cũ. */
  id_nguoi_duyet?: number | null;
  /** Liên kết đơn đặt hàng (phiếu nhập). */
  id_don_dat_hang?: number | null;
  /** Phiếu chi phí tài sản nguồn (phiếu xuất) — migration 106. Không có trong view summary. */
  id_chi_phi_tai_san?: number | null;
  /** Người (kho đến) xác nhận đã nhận hàng — migration 075. */
  id_nguoi_nhan?: number | null;
  ten_nguoi_nhan?: string | null;
  tg_nhan?: string | null;
  nguoi_tao_id: number | null;
  ten_nguoi_tao: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

/** Row fp_mh_phieu_kho_chi_tiet từ DB */
export interface ChiTietDbRow {
  id: number;
  id_phieu_kho: number;
  id_hang_hoa: number;
  ten_hang_hoa: string | null;
  don_vi_tinh: string | null;
  pham_cap: string | null;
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

/** Row từ v_phieu_kho_summary (= header + aggregate + cột ref_* từ JOIN khi view đã migrate). */
export type PhieuKhoSummaryRow = PhieuKhoDbRow & {
  so_dong: number;
  tong_so_luong: number | string | null;
  tong_tien: number | string | null;
  ref_ten_kho?: string | null;
  ref_ten_kho_den?: string | null;
  ref_ten_nha_cung_cap?: string | null;
  ref_ten_khach_hang?: string | null;
  ref_ten_nguoi_tao?: string | null;
  ref_ten_nguoi_duyet?: string | null;
  ref_so_po_don_dat_hang?: string | null;
  ref_ten_nguoi_nhan?: string | null;
};

/** Map một dòng summary (đã JOIN tên trên DB) → PhieuKho — không gọi get*Ref. */
export function mapPhieuKhoSummaryRowToPhieu(row: PhieuKhoSummaryRow): PhieuKho {
  const ten_kho = row.ref_ten_kho ?? row.ten_kho ?? undefined;
  const ten_kho_den = row.kho_den_id != null ? (row.ref_ten_kho_den ?? row.ten_kho_den ?? undefined) : undefined;
  const ten_nha_cung_cap = row.id_nha_cung_cap != null ? (row.ref_ten_nha_cung_cap ?? undefined) : undefined;
  const ten_khach_hang = row.id_khach_hang != null ? (row.ref_ten_khach_hang ?? undefined) : undefined;
  const ten_nguoi_tao = row.nguoi_tao_id != null ? (row.ten_nguoi_tao ?? row.ref_ten_nguoi_tao ?? undefined) : undefined;
  const ten_nguoi_duyet = row.id_nguoi_duyet != null ? (row.ref_ten_nguoi_duyet ?? undefined) : undefined;
  const ten_nguoi_nhan = row.id_nguoi_nhan != null ? (row.ref_ten_nguoi_nhan ?? row.ten_nguoi_nhan ?? undefined) : undefined;
  const soPoDon =
    row.ref_so_po_don_dat_hang != null && String(row.ref_so_po_don_dat_hang).trim() !== ''
      ? String(row.ref_so_po_don_dat_hang).trim()
      : undefined;
  const phieu = rowToPhieu(row as PhieuKhoDbRow, {
    ten_kho,
    ten_kho_den,
    ten_nha_cung_cap,
    ten_khach_hang,
    ten_nguoi_tao,
    ten_nguoi_duyet,
    ten_nguoi_nhan,
    so_po_don_dat_hang: soPoDon,
  });
  phieu.tong_so_dong = Number(row.so_dong) || 0;
  phieu.tong_so_luong = Number(row.tong_so_luong) || 0;
  phieu.tong_tien = Number(row.tong_tien) || 0;
  return phieu;
}

/** Row từ v_phieu_kho_chi_tiet_flat. */
export interface PhieuKhoChiTietFlatViewRow {
  chi_tiet_id: number;
  id_phieu_kho: number;
  id_hang_hoa: number;
  ten_hang_hoa: string | null;
  don_vi_tinh: string | null;
  pham_cap: string | null;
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
  id_nha_cung_cap: number | null;
  id_khach_hang: number | null;
  trang_thai: string;
  mo_ta: string | null;
  trao_doi: string | null;
  phieu_nguoi_tao_id: number | null;
  phieu_ten_nguoi_tao: string | null;
  id_nguoi_duyet: number | null;
  phieu_tg_tao: string | null;
  phieu_tg_cap_nhat: string | null;
  id_don_dat_hang?: number | null;
  id_nguoi_nhan?: number | null;
  ten_nguoi_nhan?: string | null;
  tg_nhan?: string | null;
  ma_hang: string | null;
  so_po_don_dat_hang?: string | null;
}

/** Tab chi tiết phẳng — bỏ trao_doi (lặp theo dòng, chỉ cần khi mở 1 phiếu). */
export const PHIEU_KHO_CHI_TIET_FLAT_SELECT =
  'chi_tiet_id, id_phieu_kho, id_hang_hoa, ten_hang_hoa, don_vi_tinh, pham_cap, so_luong, don_gia, thanh_tien, so_lot, ghi_chu, chi_tiet_nguoi_tao_id, chi_tiet_ten_nguoi_tao, chi_tiet_tg_tao, chi_tiet_tg_cap_nhat, phieu_id, so_phieu, ngay, loai, kho_id, ten_kho, kho_den_id, ten_kho_den, id_nha_cung_cap, id_khach_hang, trang_thai, mo_ta, phieu_nguoi_tao_id, phieu_ten_nguoi_tao, id_nguoi_duyet, phieu_tg_tao, phieu_tg_cap_nhat, id_don_dat_hang, id_nguoi_nhan, ten_nguoi_nhan, tg_nhan, ma_hang, so_po_don_dat_hang';

export function rowToPhieu(
  row: PhieuKhoDbRow,
  enrich?: {
    ten_kho?: string;
    ten_kho_den?: string;
    ten_nha_cung_cap?: string;
    ten_khach_hang?: string;
    ten_nguoi_tao?: string;
    ten_nguoi_duyet?: string;
    ten_nguoi_nhan?: string;
    so_po_don_dat_hang?: string;
    ma_phieu_chi_phi_tai_san?: string;
  }
): PhieuKho {
  return {
    id: String(row.id),
    so_phieu: row.so_phieu ?? '',
    ngay: row.ngay ?? '',
    loai: (row.loai as LoaiPhieuKho) || 'nhập',
    kho_id: String(row.kho_id),
    ten_kho: enrich?.ten_kho ?? row.ten_kho ?? undefined,
    kho_den_id: row.kho_den_id != null ? String(row.kho_den_id) : null,
    ten_kho_den: enrich?.ten_kho_den ?? row.ten_kho_den ?? undefined,
    id_nha_cung_cap: row.id_nha_cung_cap != null ? String(row.id_nha_cung_cap) : null,
    ten_nha_cung_cap: enrich?.ten_nha_cung_cap,
    id_khach_hang: row.id_khach_hang != null ? String(row.id_khach_hang) : null,
    ten_khach_hang: enrich?.ten_khach_hang,
    id_don_dat_hang: row.id_don_dat_hang != null ? String(row.id_don_dat_hang) : null,
    so_po_don_dat_hang: enrich?.so_po_don_dat_hang ?? null,
    id_chi_phi_tai_san: row.id_chi_phi_tai_san != null ? String(row.id_chi_phi_tai_san) : null,
    ma_phieu_chi_phi_tai_san: enrich?.ma_phieu_chi_phi_tai_san ?? null,
    trang_thai: (row.trang_thai as TrangThaiPhieuKho) || 'Chờ duyệt',
    mo_ta: row.mo_ta ?? undefined,
    trao_doi: row.trao_doi ?? undefined,
    id_nguoi_duyet: row.id_nguoi_duyet != null ? row.id_nguoi_duyet : undefined,
    ten_nguoi_duyet: enrich?.ten_nguoi_duyet,
    id_nguoi_nhan: row.id_nguoi_nhan != null ? row.id_nguoi_nhan : undefined,
    ten_nguoi_nhan: enrich?.ten_nguoi_nhan ?? row.ten_nguoi_nhan ?? undefined,
    tg_nhan: row.tg_nhan ?? undefined,
    nguoi_tao_id: row.nguoi_tao_id ?? undefined,
    ten_nguoi_tao: enrich?.ten_nguoi_tao ?? row.ten_nguoi_tao ?? undefined,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

export function rowToChiTiet(row: ChiTietDbRow, idPhieuKhoStr: string, enrich?: { ma_hang?: string; ten_danh_muc?: string }): PhieuKhoChiTiet {
  return {
    id: String(row.id),
    id_phieu_kho: idPhieuKhoStr,
    id_hang_hoa: String(row.id_hang_hoa),
    ten_hang_hoa: row.ten_hang_hoa ?? undefined,
    so_luong: Number(row.so_luong),
    don_gia: row.don_gia != null ? Number(row.don_gia) : undefined,
    thanh_tien: row.thanh_tien != null ? Number(row.thanh_tien) : undefined,
    don_vi_tinh: row.don_vi_tinh ?? undefined,
    pham_cap: row.pham_cap ?? undefined,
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

/** num(null/undefined) -> null, else Number. */
export function toNum(s: string | null | undefined): number | null {
  if (s == null || s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

/** Cache một lần/session — tránh gọi getKhoRef + getDoiTacRef + getEmployeesRef mỗi lần đổi trang chi tiết phiếu. */
type ChiTietEnrichmentMaps = {
  khoMap: Record<string, string>;
  doiTacMap: Record<string, string>;
  nvMap: Record<string, string>;
};

let chiTietEnrichmentMapsPromise: Promise<ChiTietEnrichmentMaps> | null = null;

export async function getChiTietEnrichmentMaps(): Promise<ChiTietEnrichmentMaps> {
  if (!chiTietEnrichmentMapsPromise) {
    chiTietEnrichmentMapsPromise = (async () => {
      const [khoList, doiTacList, employees] = await Promise.all([getKhoRef(), getDoiTacRef(), getEmployeesRef()]);
      const khoMap: Record<string, string> = {};
      khoList.forEach((k) => {
        khoMap[k.id] = k.ten_kho;
      });
      const doiTacMap: Record<string, string> = {};
      doiTacList.forEach((d) => {
        doiTacMap[d.id] = d.ten_ncc;
      });
      const nvMap: Record<string, string> = {};
      employees.forEach((e) => {
        nvMap[e.id] = e.ho_ten;
      });
      return { khoMap, doiTacMap, nvMap };
    })();
  }
  return chiTietEnrichmentMapsPromise;
}

export function mapPhieuKhoChiTietFlatViewRows(
  flatRows: PhieuKhoChiTietFlatViewRow[],
  khoMap: Record<string, string>,
  doiTacMap: Record<string, string>,
  nvMap: Record<string, string>
): ChiTietPhieuKhoFlat[] {
  const flat: ChiTietPhieuKhoFlat[] = flatRows.map((r) => {
    const ten_kho = khoMap[String(r.kho_id)] ?? r.ten_kho ?? undefined;
    const ten_kho_den = r.kho_den_id != null ? (khoMap[String(r.kho_den_id)] ?? r.ten_kho_den ?? undefined) : undefined;
    const ten_nha_cung_cap = r.id_nha_cung_cap != null ? doiTacMap[String(r.id_nha_cung_cap)] : undefined;
    const ten_khach_hang = r.id_khach_hang != null ? doiTacMap[String(r.id_khach_hang)] : undefined;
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
      loai: r.loai as LoaiPhieuKho,
      kho_id: String(r.kho_id),
      ten_kho,
      kho_den_id: r.kho_den_id != null ? String(r.kho_den_id) : undefined,
      ten_kho_den,
      id_nha_cung_cap: r.id_nha_cung_cap != null ? String(r.id_nha_cung_cap) : undefined,
      ten_nha_cung_cap,
      id_khach_hang: r.id_khach_hang != null ? String(r.id_khach_hang) : undefined,
      ten_khach_hang,
      id_don_dat_hang: r.id_don_dat_hang != null ? String(r.id_don_dat_hang) : null,
      so_po_don_dat_hang:
        r.so_po_don_dat_hang != null && String(r.so_po_don_dat_hang).trim() !== ''
          ? String(r.so_po_don_dat_hang).trim()
          : null,
      trang_thai: (r.trang_thai as TrangThaiPhieuKho) || 'Chờ duyệt',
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
      pham_cap: r.pham_cap ?? undefined,
      so_lot: r.so_lot ?? undefined,
      ghi_chu: r.ghi_chu ?? undefined,
      chi_tiet_nguoi_tao_id: lineNvId,
      chi_tiet_ten_nguoi_tao: lineTenNv,
      chi_tiet_tg_tao: r.chi_tiet_tg_tao ?? undefined,
      chi_tiet_tg_cap_nhat: r.chi_tiet_tg_cap_nhat ?? undefined,
    };
  });
  flat.sort((a, b) => (b.ngay || '').localeCompare(a.ngay || '') || (a.so_phieu || '').localeCompare(b.so_phieu || '') || (a.ma_hang ?? '').localeCompare(b.ma_hang ?? ''));
  return flat;
}
