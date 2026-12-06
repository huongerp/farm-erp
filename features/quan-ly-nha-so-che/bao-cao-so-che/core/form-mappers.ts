import type { FarmBaoCaoSoChe } from './types';
import type { BaoCaoSoCheFormValues } from './schema';
import {
  deriveDonViTinhSlipFromSoLieuMeta,
  emptySoLieuRowMetaForm,
  mergeSoLieuMetaToForm,
} from './so-lieu-row-meta';
import { emptyPhamCapRows, normalizePhamCapFromDb } from './pham-cap';
import { defaultBcscKpiThuongRows, normalizeBcscKpiThuongToForm } from './kpi-thuong-presets';
import { getTodayISO } from '../../../../lib/utils';

export function defaultFormValues(): BaoCaoSoCheFormValues {
  const today = getTodayISO();
  return {
    ngay: today,
    id_chi_nhanh: '',
    ten_chi_nhanh: null,
    don_vi_tinh: 'Buồng',
    sl_buong_ton_dau_ngay: 0,
    tong_buong_thu_hoach: 0,
    tong_buong_khong_so_che: 0,
    tong_buong_so_che: 0,
    sl_buong_ton_cuoi_ngay: 0,
    danh_gia_loi_qc_pct: 0,
    tong_luong: 0,
    so_lieu_row_meta: emptySoLieuRowMetaForm(),
    pham_cap: emptyPhamCapRows(),
    kpi_thuong: defaultBcscKpiThuongRows(),
    ghi_chu: null,
  };
}

export function farmBaoCaoSoCheToForm(row: FarmBaoCaoSoChe): BaoCaoSoCheFormValues {
  const soMeta = mergeSoLieuMetaToForm(row.so_lieu_row_meta);
  return {
    ngay: row.ngay,
    id_chi_nhanh: row.id_chi_nhanh != null && String(row.id_chi_nhanh).trim() !== '' ? String(row.id_chi_nhanh) : '',
    ten_chi_nhanh: row.ten_chi_nhanh,
    don_vi_tinh: deriveDonViTinhSlipFromSoLieuMeta(soMeta),
    sl_buong_ton_dau_ngay: Number(row.sl_buong_ton_dau_ngay) || 0,
    tong_buong_thu_hoach: Number(row.tong_buong_thu_hoach) || 0,
    tong_buong_khong_so_che: Number(row.tong_buong_khong_so_che) || 0,
    tong_buong_so_che: Number(row.tong_buong_so_che) || 0,
    sl_buong_ton_cuoi_ngay: Number(row.sl_buong_ton_cuoi_ngay) || 0,
    danh_gia_loi_qc_pct: Number(row.danh_gia_loi_qc_pct) || 0,
    tong_luong: Number(row.tong_luong) || 0,
    so_lieu_row_meta: soMeta,
    pham_cap: normalizePhamCapFromDb(row.pham_cap),
    kpi_thuong: normalizeBcscKpiThuongToForm(row.kpi_thuong),
    ghi_chu: row.ghi_chu,
  };
}

/**
 * Ghép tổng ngày của Đánh giá đầu vào (`fn_dgdv_tong_ngay`) vào 2 chỉ tiêu khoá trước khi lưu.
 * Chưa có số (chưa chọn ngày/chi nhánh, đang tải, lỗi) → giữ nguyên; DB trigger vẫn ghi đè đúng số.
 */
export function apTongDgdvVaoBcscForm(
  values: BaoCaoSoCheFormValues,
  tong: { tong_thu: number; ksc: number } | null | undefined
): BaoCaoSoCheFormValues {
  if (!tong) return values;
  return { ...values, tong_buong_thu_hoach: tong.tong_thu, tong_buong_khong_so_che: tong.ksc };
}

/**
 * Ghép % nải lỗi QC của Giám sát chất lượng (`fn_gscl_ti_le_loi_ngay`) vào chỉ tiêu khoá
 * `danh_gia_loi_qc_pct` trước khi lưu.
 * Chưa có số (chưa chọn ngày/chi nhánh, đang tải, lỗi) → giữ nguyên; DB trigger vẫn ghi đè đúng số.
 */
export function apTiLeLoiGsclVaoBcscForm(
  values: BaoCaoSoCheFormValues,
  tiLe: number | null | undefined
): BaoCaoSoCheFormValues {
  if (tiLe == null || !Number.isFinite(tiLe)) return values;
  return { ...values, danh_gia_loi_qc_pct: tiLe };
}

/** Ngày ISO yyyy-mm-dd + số ngày (theo lịch local). */
export function addCalendarDaysIso(isoDate: string, deltaDays: number): string {
  const raw = isoDate.slice(0, 10);
  const [y, m, d] = raw.split('-').map((x) => Number(x));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return raw;
  }
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function farmBaoCaoSoCheToFormNextDay(row: FarmBaoCaoSoChe): BaoCaoSoCheFormValues {
  const base = farmBaoCaoSoCheToForm(row);
  return { ...base, ngay: addCalendarDaysIso(row.ngay, 1) };
}

/** Chỉ cần ba trường này để biết một ngày × chi nhánh đã có phiếu hay chưa. */
export type PhieuTomTatTrung = Pick<FarmBaoCaoSoChe, 'id' | 'ngay' | 'id_chi_nhanh'>;

export function findBaoCaoSoCheDuplicateByBranchAndDate<T extends PhieuTomTatTrung>(
  items: T[],
  ngay: string,
  idChiNhanh: string | null | undefined,
  excludeId?: string | null
): T | undefined {
  if (!idChiNhanh || String(idChiNhanh).trim() === '' || !ngay) return undefined;
  const idStr = String(idChiNhanh);
  return items.find(
    (r) =>
      r.id !== excludeId &&
      r.ngay === ngay &&
      r.id_chi_nhanh != null &&
      String(r.id_chi_nhanh) === idStr
  );
}

/** Chỉ cần bốn trường này để đoán chi nhánh người dùng hay nhập. */
export type PhieuTomTatChiNhanh = Pick<
  FarmBaoCaoSoChe,
  'id_nguoi_tao' | 'id_chi_nhanh' | 'ten_chi_nhanh'
> & { tg_tao: string | null };

export function getPreferredBranchFromUserLastRecords(
  items: PhieuTomTatChiNhanh[],
  userId: string | number | undefined
): { id_chi_nhanh: string; ten_chi_nhanh: string } | null {
  if (userId == null || userId === '') return null;
  const uid = String(userId);
  const mine = items
    .filter((r) => r.id_nguoi_tao === uid && r.id_chi_nhanh && r.ten_chi_nhanh)
    .sort((a, b) => new Date(b.tg_tao ?? 0).getTime() - new Date(a.tg_tao ?? 0).getTime());
  const first = mine[0];
  if (!first?.id_chi_nhanh || !first.ten_chi_nhanh) return null;
  return { id_chi_nhanh: first.id_chi_nhanh, ten_chi_nhanh: first.ten_chi_nhanh };
}
