/**
 * Mức thưởng KPI theo mốc ngày — bảng `fp_var_bcsc_muc_thuong` (migration 152, super admin cài, chung mọi
 * nhà sơ chế). Phiếu ngày D dùng bản có `tu_ngay` lớn nhất ≤ D.
 */
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import { resolveBcscPresetKpiDerivedFields } from './bcsc-kpi';
import { BCSC_MUC_THUONG_GOC, computeBcscThuongTheoCongThuc, type BcscMucThuong } from './kpi-thuong-cong-thuc';
import { BCSC_KPI_THUONG_PRESETS } from './kpi-thuong-presets';

/** 9 cột số của bảng, đúng thứ tự hiển thị trên màn cài đặt. */
export const MUC_THUONG_COT = [
  'ql_nang_suat',
  'ql_loi',
  'ql_xuat_khau',
  'tia_nang_suat',
  'tia_xuat_khau',
  'cp_nang_suat',
  'cp_loi',
  'nguong_nang_suat',
  'nguong_loi',
] as const;

export type MucThuongCot = (typeof MUC_THUONG_COT)[number];
export type MucThuongSo = Record<MucThuongCot, number>;

export const laCotNguong = (cot: MucThuongCot) => cot.startsWith('nguong_');

export type MucThuongCaiDatRow = {
  id?: string | number;
  /** `yyyy-mm-dd` */
  tu_ngay: string;
} & Record<MucThuongCot, number | string>;

/** Số dòng preset có thưởng QL / tỉa / CP: 0 Năng suất, 1 Lỗi, 2 Thùng xuất khẩu. */
const SO_DONG_CO_THUONG = 3;

const ngayKey = (d: string | null | undefined) => String(d ?? '').slice(0, 10);

/** Các mốc, sắp tăng dần theo ngày. */
export function mocMucThuong(rows: readonly MucThuongCaiDatRow[] | null | undefined): MucThuongCaiDatRow[] {
  return [...(rows ?? [])].sort((a, b) => ngayKey(a.tu_ngay).localeCompare(ngayKey(b.tu_ngay)));
}

/** Mốc đang hiệu lực ở ngày `ngay`; không có mốc nào ≤ ngày → `null`. */
export function mocMucThuongTheoNgay(
  rows: readonly MucThuongCaiDatRow[] | null | undefined,
  ngay: string | null | undefined
): MucThuongCaiDatRow | null {
  const d = ngayKey(ngay);
  if (!d) return null;
  return mocMucThuong(rows).filter((r) => ngayKey(r.tu_ngay) <= d).pop() ?? null;
}

/** Mức áp cho phiếu ngày `ngay`; chưa có mốc nào (hoặc không đọc được bảng) → mức gốc trong code. */
export function mucThuongTheoNgay(
  rows: readonly MucThuongCaiDatRow[] | null | undefined,
  ngay: string | null | undefined
): BcscMucThuong {
  const r = mocMucThuongTheoNgay(rows, ngay);
  if (!r) return BCSC_MUC_THUONG_GOC;
  return {
    ql: { nangSuat: Number(r.ql_nang_suat), loi: Number(r.ql_loi), xuatKhau: Number(r.ql_xuat_khau) },
    tia: { nangSuat: Number(r.tia_nang_suat), xuatKhau: Number(r.tia_xuat_khau) },
    cp: { nangSuat: Number(r.cp_nang_suat), loi: Number(r.cp_loi) },
    nguong: { nangSuat: Number(r.nguong_nang_suat), loi: Number(r.nguong_loi) },
  };
}

/** Khoảng ngày phiếu chịu ảnh hưởng khi lưu mốc `tuNgay`: tới TRƯỚC mốc kế tiếp; không có mốc sau → `null`. */
export function khoangMucThuong(
  rows: readonly MucThuongCaiDatRow[] | null | undefined,
  tuNgay: string
): { tu: string; denTruoc: string | null } {
  const tu = ngayKey(tuNgay);
  const sau = mocMucThuong(rows).find((r) => ngayKey(r.tu_ngay) > tu);
  return { tu, denTruoc: sau ? ngayKey(sau.tu_ngay) : null };
}

/**
 * Tính lại 3 cột thưởng của dòng preset `index` trên phiếu ĐÃ LƯU theo mức mới, từ thực tế + mục tiêu đã lưu
 * (đổi mức không đụng mục tiêu / % / đánh giá). `nguongXuatKhau` = ngưỡng thực tế dòng 2 của farm.
 * Dòng ngoài preset hoặc không khớp tên (phiếu quy chế cũ) → `null` (không đụng).
 */
export function tinhLaiThuongTheoMuc(
  row: Pick<FarmBaoCaoKpiThuongRow, 'ten_hang_muc' | 'thuc_te' | 'muc_tieu'>,
  index: number,
  muc: BcscMucThuong,
  nguongXuatKhau?: number
): Pick<FarmBaoCaoKpiThuongRow, 'thuong_ql' | 'thuong_nhom_tia' | 'thuong_nhom_cp'> | null {
  if (index < 0 || index >= SO_DONG_CO_THUONG) return null;
  if (row.ten_hang_muc?.trim() !== BCSC_KPI_THUONG_PRESETS[index].ten_hang_muc) return null;
  const thucTe = soDaLuu(row.thuc_te);
  const { tyLeDat } = resolveBcscPresetKpiDerivedFields(
    { thucTeValue: thucTe, isHigherBetter: index !== 1 },
    row.muc_tieu
  );
  const thuong = computeBcscThuongTheoCongThuc(index, tyLeDat, muc, thucTe, nguongXuatKhau);
  return {
    thuong_ql: thuong.thuong_ql ?? 0,
    thuong_nhom_tia: thuong.thuong_nhom_tia ?? 0,
    thuong_nhom_cp: thuong.thuong_nhom_cp ?? 0,
  };
}

/** Số lưu dạng chữ trong bảng KPI (`thuc_te`): trống / sai → null. */
export function soDaLuu(v: string | null | undefined): number | null {
  if (v == null || String(v).trim() === '') return null;
  const n = Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
