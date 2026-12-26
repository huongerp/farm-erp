/**
 * Mục tiêu KPI theo farm × ngày hiệu lực — bảng `fp_var_bcsc_kpi_muc_tieu` (migration 103, super admin cài).
 * Phiếu ngày D của farm F dùng bản có `ap_dung_tu` lớn nhất ≤ D; không có bản nào → `null`
 * (form giữ mục tiêu nhập tay như cũ).
 */
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import { BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH, chuanHoaTenPhamCap, resolveBcscPresetKpiDerivedFields } from './bcsc-kpi';
import { computeBcscThuongTheoCongThuc, type BcscMucThuong } from './kpi-thuong-cong-thuc';
import { BCSC_KPI_THUONG_PRESETS } from './kpi-thuong-presets';
import { soDaLuu } from './muc-thuong-cai-dat';

export interface KpiMucTieuCaiDatRow {
  id?: string | number;
  id_chi_nhanh: string | number;
  /** `yyyy-mm-dd` */
  ap_dung_tu: string;
  muc_tieu_nang_suat: number | string | null;
  muc_tieu_loi: number | string | null;
  /** Mục tiêu dòng Số lượng thùng xuất khẩu (%) — migration 110; null = mặc định 85. */
  muc_tieu_xuat_khau?: number | string | null;
  /** Ngưỡng thực tế (%) có thưởng dòng thùng xuất khẩu; null = mặc định 80. */
  nguong_xuat_khau?: number | string | null;
  /** Tên phẩm cấp tính vào dòng thùng xuất khẩu — migration 121; null = mặc định Nải + CP. */
  pham_cap_xuat_khau?: string[] | null;
}

export interface KpiMucTieu {
  nangSuat: number | null;
  loi: number | null;
  xuatKhau: number | null;
  nguongXuatKhau: number | null;
  /** Phẩm cấp tính vào dòng thùng xuất khẩu; null = mặc định Nải + CP (`computeTyLeXuatKhauPct`). */
  phamCapXuatKhau: string[] | null;
  /** Ngày hiệu lực của bản đang áp (`yyyy-mm-dd`). */
  apDungTu: string;
}

/** Số dòng preset được cài mục tiêu: 0 Năng suất sơ chế, 1 Tỷ lệ nải chuỗi lỗi, 2 Số lượng thùng xuất khẩu. */
export const BCSC_SO_DONG_MUC_TIEU_CAI_DAT = 3;

const soHoacNull = (v: number | string | null | undefined): number | null => {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Ngưỡng cho phép 0 (≥ 0); trống / sai → null. */
const nguongHoacNull = (v: number | string | null | undefined): number | null => {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** Mảng tên phẩm cấp (bỏ trống, bỏ trùng theo tên chuẩn hoá); rỗng / không phải mảng → null. */
export function docDanhSachPhamCap(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const gap = new Set<string>();
  const ra: string[] = [];
  for (const x of v) {
    const ten = String(x ?? '').normalize('NFC').trim();
    const key = chuanHoaTenPhamCap(ten);
    if (!key || gap.has(key)) continue;
    gap.add(key);
    ra.push(ten);
  }
  return ra.length > 0 ? ra : null;
}

/**
 * Danh sách để ghi cột `pham_cap_xuat_khau`: trống hoặc trùng đúng tập mặc định (Nải, CP, CP lớn, CP nhỏ) → null
 * (bản cài đặt vẫn hiểu là «mặc định»), còn lại giữ thứ tự đã chọn.
 */
export function phamCapXuatKhauDeLuu(v: readonly string[] | null | undefined): string[] | null {
  const ds = docDanhSachPhamCap(v);
  if (!ds) return null;
  const key = new Set(ds.map(chuanHoaTenPhamCap));
  const macDinh = BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH.map(chuanHoaTenPhamCap);
  return key.size === macDinh.length && macDinh.every((t) => key.has(t)) ? null : ds;
}

const ngayKey = (d: string | null | undefined) => String(d ?? '').slice(0, 10);

/** Các bản của một farm, sắp tăng dần theo ngày hiệu lực. */
export function banCaiDatCuaFarm(
  rows: KpiMucTieuCaiDatRow[] | null | undefined,
  idChiNhanh: string | number | null | undefined
): KpiMucTieuCaiDatRow[] {
  if (idChiNhanh == null || idChiNhanh === '') return [];
  const id = String(idChiNhanh);
  return (rows ?? [])
    .filter((r) => String(r.id_chi_nhanh) === id && ngayKey(r.ap_dung_tu) !== '')
    .sort((a, b) => ngayKey(a.ap_dung_tu).localeCompare(ngayKey(b.ap_dung_tu)));
}

/** Mục tiêu đang hiệu lực cho phiếu ngày `ngay` của farm; chưa có bản nào ≤ ngày → `null`. */
export function mucTieuKpiTheoNgay(
  rows: KpiMucTieuCaiDatRow[] | null | undefined,
  idChiNhanh: string | number | null | undefined,
  ngay: string | null | undefined
): KpiMucTieu | null {
  const d = ngayKey(ngay);
  if (!d) return null;
  let chon: KpiMucTieuCaiDatRow | null = null;
  for (const r of banCaiDatCuaFarm(rows, idChiNhanh)) {
    if (ngayKey(r.ap_dung_tu) <= d) chon = r;
    else break;
  }
  if (!chon) return null;
  return {
    nangSuat: soHoacNull(chon.muc_tieu_nang_suat),
    loi: soHoacNull(chon.muc_tieu_loi),
    xuatKhau: soHoacNull(chon.muc_tieu_xuat_khau),
    nguongXuatKhau: nguongHoacNull(chon.nguong_xuat_khau),
    phamCapXuatKhau: docDanhSachPhamCap(chon.pham_cap_xuat_khau),
    apDungTu: ngayKey(chon.ap_dung_tu),
  };
}

/**
 * Khoảng ngày phiếu chịu ảnh hưởng khi lưu bản `apDungTu` cho farm: từ `apDungTu` đến TRƯỚC mốc kế tiếp
 * (đã có trong `rows`) của farm; không có mốc sau → `denTruoc = null` (tới nay).
 */
export function khoangApDung(
  rows: KpiMucTieuCaiDatRow[] | null | undefined,
  idChiNhanh: string | number,
  apDungTu: string
): { tu: string; denTruoc: string | null } {
  const tu = ngayKey(apDungTu);
  const sau = banCaiDatCuaFarm(rows, idChiNhanh).find((r) => ngayKey(r.ap_dung_tu) > tu);
  return { tu, denTruoc: sau ? ngayKey(sau.ap_dung_tu) : null };
}

export type DongKpiTinhLai = Pick<
  FarmBaoCaoKpiThuongRow,
  'thuc_te' | 'muc_tieu' | 'phan_tram' | 'danh_gia' | 'thuong_ql' | 'thuong_nhom_tia' | 'thuong_nhom_cp'
>;

/**
 * Tính lại dòng preset `index` (0 Năng suất, 1 Lỗi, 2 Thùng xuất khẩu) của phiếu ĐÃ LƯU theo mục tiêu mới,
 * từ `thuc_te` đã lưu. Dùng lại đúng công thức của form (`resolveBcscPresetKpiDerivedFields` +
 * `computeBcscThuongTheoCongThuc`). `nguongDat` chỉ dùng ở dòng 2.
 * `thucTeMoi`: thực tế tính lại (dòng 0: năng suất sau trừ giờ chờ chuối; dòng 2: % phẩm cấp XK theo danh sách mới) —
 * `undefined` = giữ `thuc_te` đã lưu; `null` = chưa có số → xoá thực tế.
 * `mucTieu` null (bản không cài dòng này) hoặc dòng không phải preset được cài → `null` (không đụng).
 */
export function tinhLaiDongKpiPreset(
  row: Pick<FarmBaoCaoKpiThuongRow, 'ten_hang_muc' | 'thuc_te' | 'danh_gia'>,
  index: number,
  mucTieu: number | null,
  /** Mức thưởng theo ngày của CHÍNH phiếu này (`mucThuongTheoNgay`). */
  mucThuong: BcscMucThuong,
  nguongDat?: number,
  thucTeMoi?: number | null
): DongKpiTinhLai | null {
  if (index < 0 || index >= BCSC_SO_DONG_MUC_TIEU_CAI_DAT || mucTieu == null) return null;
  if (row.ten_hang_muc?.trim() !== BCSC_KPI_THUONG_PRESETS[index].ten_hang_muc) return null;
  const tt = thucTeMoi !== undefined ? thucTeMoi : soDaLuu(row.thuc_te);
  const d = resolveBcscPresetKpiDerivedFields(
    { thucTeValue: tt, isHigherBetter: index !== 1, mucTieuCaiDat: mucTieu, nguongDat: index === 2 ? nguongDat : undefined },
    null
  );
  const thuong = computeBcscThuongTheoCongThuc(index, d.tyLeDat, mucThuong, tt, nguongDat);
  return {
    thuc_te: thucTeMoi !== undefined ? d.thucTeStr : (row.thuc_te ?? null),
    muc_tieu: d.mucTieuStr,
    phan_tram: d.phanTram,
    danh_gia: d.danhGia ?? row.danh_gia,
    thuong_ql: thuong.thuong_ql ?? 0,
    thuong_nhom_tia: thuong.thuong_nhom_tia ?? 0,
    thuong_nhom_cp: thuong.thuong_nhom_cp ?? 0,
  };
}

/**
 * Dòng «Năng suất sơ chế» đã lưu tính lại theo năng suất mới. Mục tiêu: bản cài đặt, không có thì mục tiêu đã lưu
 * trên phiếu; cả hai đều trống → chỉ đổi thực tế. Chưa có năng suất / dòng không phải preset → `null` (không đụng).
 */
export function dongNangSuatTinhLai(
  row: Pick<FarmBaoCaoKpiThuongRow, 'ten_hang_muc' | 'thuc_te' | 'danh_gia' | 'muc_tieu'>,
  nangSuat: number | null,
  mucTieuCaiDat: number | null,
  mucThuong: BcscMucThuong
): Partial<DongKpiTinhLai> | null {
  if (nangSuat == null || row.ten_hang_muc?.trim() !== BCSC_KPI_THUONG_PRESETS[0].ten_hang_muc) return null;
  const mucTieu = mucTieuCaiDat ?? soDaLuu(row.muc_tieu);
  if (mucTieu == null) {
    return { thuc_te: resolveBcscPresetKpiDerivedFields({ thucTeValue: nangSuat, isHigherBetter: true }, null).thucTeStr };
  }
  return tinhLaiDongKpiPreset(row, 0, mucTieu, mucThuong, undefined, nangSuat);
}
