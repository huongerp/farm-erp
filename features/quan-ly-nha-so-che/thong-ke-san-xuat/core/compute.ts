import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import type { FarmBaoCaoSoChe } from '../../bao-cao-so-che/core/types';
import type { FarmDuBaoSlDongThung } from '../../du-bao-sl-dong-thung/core/types';
import {
  normalizeChiTietForDisplay,
  sumTongCongQuyDoiPhieu,
  sumTongGioTangCaTichPhieu,
  sumTongCongQuyDoiTuChiTiet,
} from '../../bao-cao-nhan-cong/core/types';
import { displayLoaiTotalsOnCt } from '../../bao-cao-nhan-cong/core/ct-sub';
import {
  computeBaoCaoSoCheKpis,
  buildBaoCaoSoCheKpiThuongPresetSources,
  computeTyLeXuatKhauPct,
  enrichBaoCaoSoCheKpiThuongRows,
} from '../../bao-cao-so-che/core/bcsc-kpi';
import { sumPhamCapDisplayTotals } from '../../bao-cao-so-che/core/pham-cap-derived';
import { mucTieuKpiTheoNgay, type KpiMucTieuCaiDatRow } from '../../bao-cao-so-che/core/kpi-muc-tieu-cai-dat';
import { mucThuongTheoNgay, type MucThuongCaiDatRow } from '../../bao-cao-so-che/core/muc-thuong-cai-dat';
import { computeKpiPhanTram, sumCotKpiThuong } from '../../shared/kpi-thuong/types';
import { khoaNgayNha } from '../../tang-ca/core/cho-chuoi';
import { computeDuBaoSlDongThungKpiFromFarm } from '../../du-bao-sl-dong-thung/core/kpi';
import { BCSC_THU_HOI } from '../../bao-cao-so-che/core/kpi-thuong-cong-thuc';
import type {
  ThongKeSanXuatRow,
  ThongKeSanXuatFilters,
  ThongKeSanXuatSummary,
  BcncSnapshot,
  KpiSnapshot,
} from './types';

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

// ─── BCNC snapshot ────────────────────────────────────────────────────────────

function buildBcncSnapshot(bcnc: FarmBaoCaoNhanCong): BcncSnapshot {
  const { production, vRow } = normalizeChiTietForDisplay(bcnc.chi_tiet ?? []);
  const tongCongQuyDoi = sumTongCongQuyDoiPhieu(bcnc);
  const tongGioTangCaTich = sumTongGioTangCaTichPhieu(bcnc);
  const cnSanXuatNgay = production.reduce((s, r) => s + num(r.sl_cong_ngay), 0);
  const cnSanXuatNua = production.reduce((s, r) => s + num(r.sl_cong_nua), 0);
  const cnTangCa = production.reduce((s, r) => s + num(r.sl_tang_ca), 0);
  const tongCongQuyDoiSanXuat = sumTongCongQuyDoiTuChiTiet(production);
  const vCnNgay = displayLoaiTotalsOnCt(vRow, 'CN_NGAY');
  const vCnNua = displayLoaiTotalsOnCt(vRow, 'CN_NUA');
  const cnDinhBien = vCnNgay.nhanSu + vCnNua.nhanSu;
  return { tongCongQuyDoi, tongGioTangCaTich, cnSanXuatNgay, cnSanXuatNua, cnTangCa, tongCongQuyDoiSanXuat, cnDinhBien };
}

// ─── KPI snapshot ─────────────────────────────────────────────────────────────

const KPI_DAT_VALUES = new Set(['Đạt', 'Tốt']);
const BCSC_KPI_PRESET_COUNT = 3;

function buildKpiSnapshot(
  bcsc: FarmBaoCaoSoChe,
  bcnc: FarmBaoCaoNhanCong | null,
  gioChoChuoi: number,
  kpiMucTieuCaiDat: KpiMucTieuCaiDatRow[],
  mucThuongCaiDat: MucThuongCaiDatRow[]
): KpiSnapshot {
  const rawRows = bcsc.kpi_thuong ?? [];
  const phamCapTotals = sumPhamCapDisplayTotals(bcsc.pham_cap ?? []);
  const kpis = computeBaoCaoSoCheKpis(
    phamCapTotals.so_thung_quy_doi,
    bcnc,
    phamCapTotals.tong_kg,
    bcsc.tong_luong,
    gioChoChuoi
  );
  // Cùng mục tiêu + phẩm cấp XK theo farm × ngày như form / chi tiết phiếu.
  const mucTieuCaiDat = mucTieuKpiTheoNgay(kpiMucTieuCaiDat, bcsc.id_chi_nhanh, bcsc.ngay);
  const presetSources = buildBaoCaoSoCheKpiThuongPresetSources(
    kpis,
    Number.isFinite(Number(bcsc.danh_gia_loi_qc_pct)) ? Number(bcsc.danh_gia_loi_qc_pct) : null,
    computeTyLeXuatKhauPct(bcsc.pham_cap, mucTieuCaiDat?.phamCapXuatKhau),
    // Dòng Tỷ lệ thu hồi chỉ dùng cho thưởng vượt công nhân — thống kê không tính (lọc ngay dưới).
    null,
    null,
    mucTieuCaiDat,
    mucThuongTheoNgay(mucThuongCaiDat, bcsc.ngay)
  );
  const enriched = enrichBaoCaoSoCheKpiThuongRows(rawRows, presetSources).filter(
    (r, i) => !(i === BCSC_KPI_PRESET_COUNT && r.ten_hang_muc === BCSC_THU_HOI.tenHangMuc)
  );
  const rows = enriched.map((row, index) => {
    if (index >= BCSC_KPI_PRESET_COUNT) return row;
    if (row.phan_tram != null) return row;
    const pct = computeKpiPhanTram(row.muc_tieu, row.thuc_te);
    return pct != null ? { ...row, phan_tram: pct } : row;
  });
  const validRows = rows.filter((r) => r.danh_gia != null || num(r.tien_thuong) > 0);
  const tongKpi = validRows.length;
  const soKpiDat = validRows.filter((r) => r.danh_gia != null && KPI_DAT_VALUES.has(r.danh_gia)).length;
  const tatCaKpiDat = tongKpi > 0 && soKpiDat === tongKpi;
  const tongTienThuong = sumCotKpiThuong(rows, 'tien_thuong');
  const tongThuongQl = sumCotKpiThuong(rows, 'thuong_ql');
  const tongThuongNhomTia = sumCotKpiThuong(rows, 'thuong_nhom_tia');
  const tongThuongNhomCp = sumCotKpiThuong(rows, 'thuong_nhom_cp');
  return {
    rows, soKpiDat, tongKpi, tatCaKpiDat,
    tongTienThuong, tongThuongQl, tongThuongNhomTia, tongThuongNhomCp,
    tongThuongNet: tongTienThuong + tongThuongQl + tongThuongNhomTia + tongThuongNhomCp,
  };
}

// ─── Merge ────────────────────────────────────────────────────────────────────

export function mergeThongKeSanXuatRows(
  bcncList: FarmBaoCaoNhanCong[],
  bcscList: FarmBaoCaoSoChe[],
  dbdtList: FarmDuBaoSlDongThung[],
  /** Giờ chờ chuối đã duyệt theo `khoaNgayNha` (migration 162). */
  gioTruTheoNgayNha: ReadonlyMap<string, number>,
  /** Mục tiêu KPI sơ chế theo farm × ngày (`fp_var_bcsc_kpi_muc_tieu`); rỗng = mặc định. */
  kpiMucTieuCaiDat: KpiMucTieuCaiDatRow[] = [],
  /** Mức thưởng theo mốc ngày (`fp_var_bcsc_muc_thuong`); rỗng = mức gốc. */
  mucThuongCaiDat: MucThuongCaiDatRow[] = []
): ThongKeSanXuatRow[] {
  type Slot = { ngay: string; id_chi_nhanh: string; ten_chi_nhanh: string; bcnc: FarmBaoCaoNhanCong | null; bcsc: FarmBaoCaoSoChe | null; dbdt: FarmDuBaoSlDongThung | null };
  const makeKey = (ngay: string, id: string | null) => `${ngay.slice(0, 10)}|${id ?? ''}`;
  const rowMap = new Map<string, Slot>();

  const ensure = (ngay: string, id: string | null, ten: string | null) => {
    const key = makeKey(ngay, id);
    if (!rowMap.has(key)) rowMap.set(key, { ngay: ngay.slice(0, 10), id_chi_nhanh: id ?? '', ten_chi_nhanh: ten ?? id ?? '—', bcnc: null, bcsc: null, dbdt: null });
    return rowMap.get(key)!;
  };

  for (const r of bcncList) { const s = ensure(r.ngay, r.id_chi_nhanh, r.ten_chi_nhanh); s.bcnc = r; if (s.ten_chi_nhanh === '—') s.ten_chi_nhanh = r.ten_chi_nhanh ?? r.id_chi_nhanh ?? '—'; }
  for (const r of bcscList) { const s = ensure(r.ngay, r.id_chi_nhanh, r.ten_chi_nhanh); s.bcsc = r; if (s.ten_chi_nhanh === '—') s.ten_chi_nhanh = r.ten_chi_nhanh ?? r.id_chi_nhanh ?? '—'; }
  for (const r of dbdtList) { const s = ensure(r.ngay, r.id_chi_nhanh, r.ten_chi_nhanh); s.dbdt = r; if (s.ten_chi_nhanh === '—') s.ten_chi_nhanh = r.ten_chi_nhanh ?? r.id_chi_nhanh ?? '—'; }

  return [...rowMap.entries()]
    .map(([key, v]) => ({
      key,
      ngay: v.ngay,
      id_chi_nhanh: v.id_chi_nhanh,
      ten_chi_nhanh: v.ten_chi_nhanh,
      bcnc: v.bcnc,
      bcsc: v.bcsc,
      dbdt: v.dbdt,
      bcncSnapshot: v.bcnc ? buildBcncSnapshot(v.bcnc) : null,
      kpiSnapshot: v.bcsc ? buildKpiSnapshot(v.bcsc, v.bcnc, gioTruTheoNgayNha.get(khoaNgayNha(v.ngay, v.id_chi_nhanh)) ?? 0, kpiMucTieuCaiDat, mucThuongCaiDat) : null,
      dbdtKpi: v.dbdt ? computeDuBaoSlDongThungKpiFromFarm(v.dbdt) : null,
    }))
    .sort((a, b) => b.ngay.localeCompare(a.ngay) || a.ten_chi_nhanh.localeCompare(b.ten_chi_nhanh));
}

// ─── Filter ───────────────────────────────────────────────────────────────────

export function filterThongKeSanXuatRows(
  rows: ThongKeSanXuatRow[],
  f: ThongKeSanXuatFilters
): ThongKeSanXuatRow[] {
  return rows.filter((row) => {
    if (f.dateFrom && row.ngay < f.dateFrom) return false;
    if (f.dateTo && row.ngay > f.dateTo) return false;
    if (f.chiNhanhIds.length > 0 && !f.chiNhanhIds.includes(row.id_chi_nhanh)) return false;

    // Hiển thị (OR logic)
    if (f.hienThiFilter.length > 0) {
      const hasDu3 = !!(row.bcnc && row.bcsc && row.dbdt);
      const matchDu3 = f.hienThiFilter.includes('du_3bc') && hasDu3;
      const matchThieu = f.hienThiFilter.includes('thieu_bc') && !hasDu3;
      if (!matchDu3 && !matchThieu) return false;
    }

    // KPI (OR logic)
    if (f.kpiFilter.length > 0) {
      const dat = row.kpiSnapshot?.tatCaKpiDat;
      const matchDat = f.kpiFilter.includes('dat') && dat === true;
      const matchKhong = f.kpiFilter.includes('khong_dat') && dat === false;
      if (!matchDat && !matchKhong) return false;
    }

    // Trạng thái BCNC
    if (f.trangThaiBcncFilter.length > 0 && row.bcnc) {
      if (!f.trangThaiBcncFilter.includes(row.bcnc.trang_thai)) return false;
    }

    // Trạng thái BCSC
    if (f.trangThaiBcscFilter.length > 0 && row.bcsc) {
      if (!f.trangThaiBcscFilter.includes(row.bcsc.trang_thai)) return false;
    }

    return true;
  });
}

// ─── Summary ─────────────────────────────────────────────────────────────────

export function computeThongKeSanXuatSummary(rows: ThongKeSanXuatRow[]): ThongKeSanXuatSummary {
  const tongNgay = rows.length;
  const ngayDu3Bc = rows.filter((r) => r.bcnc && r.bcsc && r.dbdt).length;
  const bcncRows = rows.filter((r) => r.bcncSnapshot);
  const bcscRows = rows.filter((r) => r.bcsc);
  const ngayCoBcsc = bcscRows.length;
  const ngayDatKpi = rows.filter((r) => r.kpiSnapshot?.tatCaKpiDat).length;
  const tongCongQuyDoi = bcncRows.reduce((s, r) => s + (r.bcncSnapshot?.tongCongQuyDoi ?? 0), 0);
  const tongGioTangCaTich = bcncRows.reduce((s, r) => s + (r.bcncSnapshot?.tongGioTangCaTich ?? 0), 0);
  const tongCnDinhBien = bcncRows.reduce((s, r) => s + (r.bcncSnapshot?.cnDinhBien ?? 0), 0);
  const sumKpi = (pick: (k: KpiSnapshot) => number) =>
    rows.reduce((s, r) => s + (r.kpiSnapshot ? pick(r.kpiSnapshot) : 0), 0);
  const tongTienThuong = sumKpi((k) => k.tongTienThuong);
  const tongThuongQl = sumKpi((k) => k.tongThuongQl);
  const tongThuongNhomTia = sumKpi((k) => k.tongThuongNhomTia);
  const tongThuongNhomCp = sumKpi((k) => k.tongThuongNhomCp);
  const tongThuongNet = sumKpi((k) => k.tongThuongNet);
  const tongBuongSoChe = bcscRows.reduce((s, r) => s + num(r.bcsc?.tong_buong_so_che), 0);
  const tongSoThungTT = rows.reduce((s, r) => s + (r.dbdtKpi?.tong_so_thung_thuc_te ?? 0), 0);
  return {
    tongNgay, ngayDu3Bc, tongCongQuyDoi,
    tbCongQuyDoiNgay: bcncRows.length > 0 ? tongCongQuyDoi / bcncRows.length : null,
    tongGioTangCaTich,
    tbGioTangCaNgay: bcncRows.length > 0 ? tongGioTangCaTich / bcncRows.length : null,
    tbCnDinhBien: bcncRows.length > 0 ? tongCnDinhBien / bcncRows.length : null,
    ngayCoBcsc, ngayDatKpi,
    tongTienThuong, tongThuongQl, tongThuongNhomTia, tongThuongNhomCp, tongThuongNet,
    tongBuongSoChe, tongSoThungTT,
  };
}

// ─── Date preset helpers ──────────────────────────────────────────────────────

const toIso = (d: Date) => d.toISOString().slice(0, 10);

import type { DateRangePreset } from '../../../../components/ui/DateRangePicker';

export const DATE_PRESETS: DateRangePreset[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'today', label: 'Hôm nay' },
  { id: '7days', label: '7 ngày' },
  { id: '30days', label: '30 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'last_month', label: 'Tháng trước' },
  { id: 'custom', label: 'Tuỳ chỉnh' },
];

export function resolveDateRange(presetId: string, customStart: string, customEnd: string): { dateFrom: string; dateTo: string } {
  const today = new Date();
  const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
  switch (presetId) {
    case 'all': return { dateFrom: '', dateTo: '' };
    case 'today': return { dateFrom: toIso(today), dateTo: toIso(today) };
    case '7days': return { dateFrom: toIso(new Date(y, m, d - 6)), dateTo: toIso(today) };
    case '30days': return { dateFrom: toIso(new Date(y, m, d - 29)), dateTo: toIso(today) };
    case 'this_month': return { dateFrom: toIso(new Date(y, m, 1)), dateTo: toIso(new Date(y, m + 1, 0)) };
    case 'last_month': return { dateFrom: toIso(new Date(y, m - 1, 1)), dateTo: toIso(new Date(y, m, 0)) };
    case 'custom': return { dateFrom: customStart, dateTo: customEnd };
    default: return { dateFrom: '', dateTo: '' };
  }
}

/**
 * Kỳ mặc định của màn Thống kê sản xuất.
 *
 * "Tất cả" theo yêu cầu — màn này vẫn tải theo kỳ ở PostgREST (xem
 * `use-thong-ke-san-xuat.ts`), nên chọn kỳ hẹp hơn sẽ nhẹ hơn hẳn.
 */
export const DEFAULT_DATE_PRESET = 'all';

export function defaultFilters(): ThongKeSanXuatFilters {
  return { datePreset: DEFAULT_DATE_PRESET, dateFrom: '', dateTo: '', chiNhanhIds: [], kpiFilter: [], hienThiFilter: [], trangThaiBcncFilter: [], trangThaiBcscFilter: [] };
}

/** Kỳ mặc định (DEFAULT_DATE_PRESET) không tính là bộ lọc đang bật. */
export function countActiveFilters(f: ThongKeSanXuatFilters): number {
  let n = 0;
  if (f.datePreset !== DEFAULT_DATE_PRESET) n++;
  if (f.chiNhanhIds.length > 0) n++;
  if (f.kpiFilter.length > 0) n++;
  if (f.hienThiFilter.length > 0) n++;
  if (f.trangThaiBcncFilter.length > 0) n++;
  if (f.trangThaiBcscFilter.length > 0) n++;
  return n;
}

export function getChiNhanhOptions(rows: ThongKeSanXuatRow[]): { id: string; ten: string }[] {
  const map = new Map<string, string>();
  for (const r of rows) {
    if (r.id_chi_nhanh && !map.has(r.id_chi_nhanh)) map.set(r.id_chi_nhanh, r.ten_chi_nhanh || r.id_chi_nhanh);
  }
  return [...map.entries()].map(([id, ten]) => ({ id, ten })).sort((a, b) => a.ten.localeCompare(b.ten));
}
