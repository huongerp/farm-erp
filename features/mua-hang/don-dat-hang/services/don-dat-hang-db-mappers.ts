/**
 * Hằng số cột, kiểu dòng DB và hàm map dòng sang kiểu app.
 * (Tách từ don-dat-hang-db.service.ts — file gốc là barrel re-export.)
 */
import type { ChiTietDonDatHangFlat, DonDatHang, DonDatHangChiTiet, DonDatHangTrangThai } from '../core/types';
import { TRANG_THAI_CHO_DUYET } from '../core/types';
import { type HangHoaRefLite } from '../../../kho-van/danh-sach-hang-hoa/services/hang-hoa-service';

export const TABLE_DON = 'fp_mh_don_dat_hang';
export const TABLE_CHI_TIET = 'fp_mh_don_dat_hang_chi_tiet';

/** View DB: xem docs/db-schema-baseline.sql. */
export const VIEW_DON_DAT_HANG_SUMMARY = 'v_don_dat_hang_summary';

/** View DB: xem docs/db-schema-baseline.sql. */
export const VIEW_DON_DAT_HANG_CHI_TIET_FLAT = 'v_don_dat_hang_chi_tiet_flat';

export const VIEW_DON_DAT_HANG_SUMMARY_COLUMNS =
  'id,so_po,ngay_dat,ngay_giao_dk,id_nha_cung_cap,ten_nha_cung_cap,id_kho_nhan,ten_kho_nhan,id_phieu_de_xuat_vat_tu,id_nguoi_dat,id_nguoi_duyet,dieu_khoan_thanh_toan,ghi_chu,trang_thai,tg_tao,tg_cap_nhat,so_phieu_de_xuat_ref,ref_ma_nha_cung_cap,ref_ten_nha_cung_cap,ref_ten_kho_nhan,ref_ten_nguoi_dat,ref_ma_nguoi_dat,ref_ten_nguoi_duyet,ref_ma_nguoi_duyet,so_dong_hang,tong_tien,vat_phan_tram,tien_vat,tong_tien_sau_vat,id_farm_de_xuat_mua_hang';

export const DON_DAT_HANG_ROW_COLUMNS =
  'id,so_po,ngay_dat,ngay_giao_dk,id_nha_cung_cap,ten_nha_cung_cap,id_kho_nhan,ten_kho_nhan,id_phieu_de_xuat_vat_tu,id_nguoi_dat,id_nguoi_duyet,dieu_khoan_thanh_toan,ghi_chu,trang_thai,tg_tao,tg_cap_nhat,vat_phan_tram,id_farm_de_xuat_mua_hang';

function trangThaiFromDb(s: string | null): DonDatHangTrangThai {
  if (s == null || s === '') return TRANG_THAI_CHO_DUYET;
  return s as DonDatHangTrangThai;
}

/** Dòng từ view summary (cột đơn + so phiếu đề xuất + ref_* khi view đã migrate). */
export type DonSummaryRow = DonDbRow & {
  so_phieu_de_xuat_ref?: string | null;
  ref_ma_nha_cung_cap?: string | null;
  ref_ten_nha_cung_cap?: string | null;
  ref_ten_kho_nhan?: string | null;
  ref_ten_nguoi_dat?: string | null;
  ref_ma_nguoi_dat?: string | null;
  ref_ten_nguoi_duyet?: string | null;
  ref_ma_nguoi_duyet?: string | null;
  so_dong_hang?: number | null;
  /** numeric → PostgREST có thể trả chuỗi. */
  tong_tien?: number | string | null;
  tien_vat?: number | string | null;
  tong_tien_sau_vat?: number | string | null;
};

export interface DonDbRow {
  id: number;
  so_po: string;
  ngay_dat: string;
  ngay_giao_dk: string;
  id_nha_cung_cap: number;
  ten_nha_cung_cap: string | null;
  id_kho_nhan: number | null;
  ten_kho_nhan: string | null;
  id_phieu_de_xuat_vat_tu: number | null;
  id_farm_de_xuat_mua_hang?: number | null;
  id_nguoi_dat: number;
  id_nguoi_duyet: number | null;
  dieu_khoan_thanh_toan: string | null;
  ghi_chu: string | null;
  trang_thai: string;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
  /** numeric → PostgREST có thể trả chuỗi (migration 108). */
  vat_phan_tram?: number | string | null;
}

export interface ChiTietDbRow {
  id: number;
  id_don_dat_hang: number;
  id_hang_hoa: number;
  phan_loai: string | null;
  muc_dich_su_dung?: string | null;
  id_danh_muc_ke_toan?: number | null;
  /** Embed PostgREST `dmkt:fp_var_danh_muc_ke_toan(ten)`. */
  dmkt?: { ten: string | null } | null;
  so_luong: number;
  don_vi_tinh: string | null;
  don_gia: number | null;
  thanh_tien: number | null;
  ghi_chu: string | null;
  id_hang_hoa_nguon?: number | null;
}

type HangHoaLineEnrich = Pick<
  HangHoaRefLite,
  | 'ma_hang'
  | 'ma_hang_hoa'
  | 'ten_hang'
  | 'ten_hang_hoa'
  | 'dvt'
  | 'don_vi_tinh'
  | 'danh_muc_id'
  | 'danh_muc_cha_id'
  | 'ten_danh_muc_cap1'
  | 'ten_danh_muc_cap2'
>;

export function toNum(s: string | null | undefined): number | null {
  if (s == null || s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

function rowToDon(
  row: DonDbRow,
  enrich?: {
    ma_nha_cung_cap?: string;
    so_phieu_de_xuat?: string | null;
    ten_nguoi_dat?: string;
    ma_nguoi_dat?: string;
    ten_nguoi_duyet?: string | null;
    ma_nguoi_duyet?: string | null;
  }
): DonDatHang {
  return {
    id: String(row.id),
    so_po: row.so_po ?? '',
    ngay_dat: row.ngay_dat ?? '',
    ngay_giao_dk: row.ngay_giao_dk ?? '',
    id_nha_cung_cap: String(row.id_nha_cung_cap),
    ten_nha_cung_cap: row.ten_nha_cung_cap ?? undefined,
    ma_nha_cung_cap: enrich?.ma_nha_cung_cap,
    id_kho_nhan: row.id_kho_nhan != null ? String(row.id_kho_nhan) : null,
    ten_kho_nhan: row.ten_kho_nhan ?? null,
    id_phieu_de_xuat_vat_tu: row.id_phieu_de_xuat_vat_tu != null ? String(row.id_phieu_de_xuat_vat_tu) : null,
    id_farm_de_xuat_mua_hang: row.id_farm_de_xuat_mua_hang != null ? String(row.id_farm_de_xuat_mua_hang) : null,
    so_phieu_de_xuat: enrich?.so_phieu_de_xuat ?? null,
    id_nguoi_dat: String(row.id_nguoi_dat),
    ten_nguoi_dat: enrich?.ten_nguoi_dat,
    ma_nguoi_dat: enrich?.ma_nguoi_dat,
    id_nguoi_duyet: row.id_nguoi_duyet != null ? String(row.id_nguoi_duyet) : null,
    ten_nguoi_duyet: enrich?.ten_nguoi_duyet ?? null,
    ma_nguoi_duyet: enrich?.ma_nguoi_duyet ?? null,
    dieu_khoan_thanh_toan: row.dieu_khoan_thanh_toan ?? undefined,
    vat_phan_tram: row.vat_phan_tram != null && row.vat_phan_tram !== '' ? Number(row.vat_phan_tram) : null,
    ghi_chu: row.ghi_chu ?? undefined,
    trang_thai: trangThaiFromDb(row.trang_thai),
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

export function rowToChiTiet(row: ChiTietDbRow, idDonStr: string, enrich?: HangHoaLineEnrich): DonDatHangChiTiet {
  return {
    id: String(row.id),
    id_don_dat_hang: idDonStr,
    id_hang_hoa: String(row.id_hang_hoa),
    so_luong: Number(row.so_luong),
    don_vi_tinh: row.don_vi_tinh ?? enrich?.don_vi_tinh ?? undefined,
    don_gia: row.don_gia != null ? Number(row.don_gia) : undefined,
    thanh_tien: row.thanh_tien != null ? Number(row.thanh_tien) : undefined,
    ghi_chu: row.ghi_chu ?? undefined,
    ten_danh_muc_cap1: enrich?.ten_danh_muc_cap1,
    ten_danh_muc_cap2: enrich?.ten_danh_muc_cap2,
    phan_loai: row.phan_loai ?? null,
    id_danh_muc_ke_toan: row.id_danh_muc_ke_toan != null ? String(row.id_danh_muc_ke_toan) : null,
    ten_danh_muc_ke_toan: row.dmkt?.ten ?? null,
    muc_dich_su_dung: row.muc_dich_su_dung?.trim() ? row.muc_dich_su_dung.trim() : null,
    ma_hang: enrich?.ma_hang,
    ten_hang: enrich?.ten_hang,
    id_hang_hoa_nguon: row.id_hang_hoa_nguon != null ? String(row.id_hang_hoa_nguon) : null,
  };
}

/** Map một dòng view summary (đã JOIN trên DB) → DonDatHang — không gọi getKhoRef/getDoiTacRef/getEmployeesRef. */
export function mapDonSummaryRowToDon(row: DonSummaryRow): DonDatHang {
  const so_phieu_de_xuat =
    row.so_phieu_de_xuat_ref != null && String(row.so_phieu_de_xuat_ref).trim() !== ''
      ? String(row.so_phieu_de_xuat_ref).trim()
      : null;
  const ten_nha_cung_cap = row.ref_ten_nha_cung_cap ?? row.ten_nha_cung_cap ?? undefined;
  const ten_kho_nhan = row.ref_ten_kho_nhan ?? row.ten_kho_nhan ?? null;
  const don = rowToDon(row, {
    ma_nha_cung_cap: row.ref_ma_nha_cung_cap ?? undefined,
    so_phieu_de_xuat,
    ten_nguoi_dat: row.ref_ten_nguoi_dat ?? undefined,
    ma_nguoi_dat: row.ref_ma_nguoi_dat ?? undefined,
    ten_nguoi_duyet: row.ref_ten_nguoi_duyet ?? null,
    ma_nguoi_duyet: row.ref_ma_nguoi_duyet ?? null,
  });
  if (ten_nha_cung_cap != null) don.ten_nha_cung_cap = ten_nha_cung_cap;
  if (ten_kho_nhan != null) don.ten_kho_nhan = ten_kho_nhan;
  don.so_dong_hang = row.so_dong_hang != null ? Number(row.so_dong_hang) : null;
  don.tong_tien = row.tong_tien != null ? Number(row.tong_tien) : null;
  don.tien_vat = row.tien_vat != null ? Number(row.tien_vat) : null;
  don.tong_tien_sau_vat = row.tong_tien_sau_vat != null ? Number(row.tong_tien_sau_vat) : null;
  return don;
}

/** Row từ v_don_dat_hang_chi_tiet_flat (PostgREST). `id` là id đơn (header). */
export interface DonDatHangChiTietFlatViewRow {
  chi_tiet_id: number;
  id: number;
  id_don_dat_hang: number;
  id_hang_hoa: number;
  so_luong: number | string | null;
  don_vi_tinh: string | null;
  don_gia: number | string | null;
  thanh_tien: number | string | null;
  phan_loai: string | null;
  muc_dich_su_dung?: string | null;
  id_danh_muc_ke_toan?: number | null;
  ten_danh_muc_ke_toan?: string | null;
  vat_phan_tram?: number | string | null;
  tien_vat?: number | string | null;
  tong_tien_sau_vat?: number | string | null;
  chi_tiet_ghi_chu: string | null;
  ma_hang: string | null;
  ten_hang: string | null;
  so_po: string;
  ngay_dat: string;
  ngay_giao_dk: string;
  id_nha_cung_cap: number;
  ten_nha_cung_cap: string | null;
  id_kho_nhan: number | null;
  ten_kho_nhan: string | null;
  id_phieu_de_xuat_vat_tu: number | null;
  id_nguoi_dat: number;
  id_nguoi_duyet: number | null;
  ghi_chu: string | null;
  trang_thai: string;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
  so_phieu_de_xuat_ref?: string | null;
  ref_ma_nha_cung_cap?: string | null;
  ref_ten_nha_cung_cap?: string | null;
  ref_ten_kho_nhan?: string | null;
  ref_ten_nguoi_dat?: string | null;
  ref_ma_nguoi_dat?: string | null;
  ref_ten_nguoi_duyet?: string | null;
  ref_ma_nguoi_duyet?: string | null;
}

export const DON_DAT_HANG_CHI_TIET_FLAT_SELECT =
  'chi_tiet_id,id,id_don_dat_hang,id_hang_hoa,so_luong,don_vi_tinh,don_gia,thanh_tien,phan_loai,muc_dich_su_dung,chi_tiet_ghi_chu,ma_hang,ten_hang,so_po,ngay_dat,ngay_giao_dk,id_nha_cung_cap,ten_nha_cung_cap,id_kho_nhan,ten_kho_nhan,id_phieu_de_xuat_vat_tu,id_nguoi_dat,id_nguoi_duyet,ghi_chu,trang_thai,tg_tao,tg_cap_nhat,so_phieu_de_xuat_ref,ref_ma_nha_cung_cap,ref_ten_nha_cung_cap,ref_ten_kho_nhan,ref_ten_nguoi_dat,ref_ma_nguoi_dat,ref_ten_nguoi_duyet,ref_ma_nguoi_duyet,id_danh_muc_ke_toan,ten_danh_muc_ke_toan,vat_phan_tram,tien_vat,tong_tien_sau_vat';

function mapDonDatHangChiTietFlatViewRow(row: DonDatHangChiTietFlatViewRow, enrich?: HangHoaLineEnrich): ChiTietDonDatHangFlat {
  const so_phieu_de_xuat =
    row.so_phieu_de_xuat_ref != null && String(row.so_phieu_de_xuat_ref).trim() !== ''
      ? String(row.so_phieu_de_xuat_ref).trim()
      : null;
  const ten_ncc = row.ref_ten_nha_cung_cap ?? row.ten_nha_cung_cap ?? undefined;
  const ten_kho = row.ref_ten_kho_nhan ?? row.ten_kho_nhan ?? null;
  return {
    id: String(row.chi_tiet_id),
    id_don_dat_hang: String(row.id),
    so_po: row.so_po ?? '',
    ngay_dat: row.ngay_dat ?? '',
    ngay_giao_dk: row.ngay_giao_dk ?? '',
    id_nha_cung_cap: String(row.id_nha_cung_cap),
    ten_nha_cung_cap: ten_ncc,
    ma_nha_cung_cap: row.ref_ma_nha_cung_cap ?? undefined,
    id_kho_nhan: row.id_kho_nhan != null ? String(row.id_kho_nhan) : null,
    ten_kho_nhan: ten_kho,
    id_phieu_de_xuat_vat_tu: row.id_phieu_de_xuat_vat_tu != null ? String(row.id_phieu_de_xuat_vat_tu) : null,
    so_phieu_de_xuat,
    id_nguoi_dat: String(row.id_nguoi_dat),
    ten_nguoi_dat: row.ref_ten_nguoi_dat ?? undefined,
    ma_nguoi_dat: row.ref_ma_nguoi_dat ?? undefined,
    id_nguoi_duyet: row.id_nguoi_duyet != null ? String(row.id_nguoi_duyet) : null,
    ten_nguoi_duyet: row.ref_ten_nguoi_duyet ?? null,
    ma_nguoi_duyet: row.ref_ma_nguoi_duyet ?? null,
    don_ghi_chu: row.ghi_chu ?? undefined,
    trang_thai: trangThaiFromDb(row.trang_thai),
    don_tg_tao: row.tg_tao ?? '',
    don_tg_cap_nhat: row.tg_cap_nhat ?? '',
    id_hang_hoa: String(row.id_hang_hoa),
    ten_danh_muc_cap1: enrich?.ten_danh_muc_cap1,
    ten_danh_muc_cap2: enrich?.ten_danh_muc_cap2,
    phan_loai: row.phan_loai ?? null,
    id_danh_muc_ke_toan: row.id_danh_muc_ke_toan != null ? String(row.id_danh_muc_ke_toan) : null,
    ten_danh_muc_ke_toan: row.ten_danh_muc_ke_toan ?? null,
    vat_phan_tram: row.vat_phan_tram != null && row.vat_phan_tram !== '' ? Number(row.vat_phan_tram) : null,
    tien_vat: row.tien_vat != null ? Number(row.tien_vat) : null,
    tong_tien_sau_vat: row.tong_tien_sau_vat != null ? Number(row.tong_tien_sau_vat) : null,
    muc_dich_su_dung: row.muc_dich_su_dung?.trim() ? row.muc_dich_su_dung.trim() : null,
    ma_hang: row.ma_hang?.trim() ? row.ma_hang.trim() : (enrich?.ma_hang ?? enrich?.ma_hang_hoa ?? undefined),
    ten_hang: row.ten_hang ?? enrich?.ten_hang_hoa ?? enrich?.ten_hang ?? undefined,
    so_luong: Number(row.so_luong),
    don_gia: row.don_gia != null ? Number(row.don_gia) : undefined,
    thanh_tien: row.thanh_tien != null ? Number(row.thanh_tien) : undefined,
    don_vi_tinh: row.don_vi_tinh ?? undefined,
    ghi_chu: row.chi_tiet_ghi_chu ?? undefined,
  };
}

export function buildHangHoaLineMap(hangHoaList: HangHoaRefLite[]): Record<string, HangHoaLineEnrich> {
  const hangHoaMap: Record<string, HangHoaLineEnrich> = {};
  hangHoaList.forEach((h) => {
    hangHoaMap[h.id] = h;
  });
  return hangHoaMap;
}

export function mapDonDatHangChiTietFlatViewRows(
  flatRows: DonDatHangChiTietFlatViewRow[],
  hangHoaMap: Record<string, HangHoaLineEnrich> = {}
): ChiTietDonDatHangFlat[] {
  const out = flatRows.map((row) => mapDonDatHangChiTietFlatViewRow(row, hangHoaMap[String(row.id_hang_hoa)]));
  out.sort(
    (a, b) =>
      (b.ngay_dat || '').localeCompare(a.ngay_dat || '') ||
      (b.so_po || '').localeCompare(a.so_po || '') ||
      String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
  );
  return out;
}
