import { useMemo } from 'react';
import type { DonDatHang } from '../../core/types';
import { TRANG_THAI_DON_DAT_HANG, TRANG_THAI_KEY } from '../../core/constants';
import { TRANG_THAI_HUY } from '../../core/types';

export interface DonDatHangStatsSummary {
  total: number;
  inProgress: number;
  completed: number;
  cancelled: number;
}

export interface DonDatHangStatsByTrangThai {
  id: string;
  ten: string;
  count: number;
}

export interface StatsChartItem {
  name: string;
  value: number;
}

export interface DonDatHangStatsFilterParams {
  dateFrom?: string;
  dateTo?: string;
  filterStatus: string[];
  filterSupplier: string[];
  filterBuyer: string[];
}

/** Lọc danh sách đơn theo bộ lọc tab Thống kê (dùng xuất / in báo cáo). */
export function filterDonDatHangList(list: DonDatHang[], params: DonDatHangStatsFilterParams): DonDatHang[] {
  const { dateFrom = '', dateTo = '', filterStatus, filterSupplier, filterBuyer } = params;
  return list.filter((d) => {
    const matchStatus = filterStatus.length === 0 || filterStatus.includes(String(d.trang_thai));
    const matchSupplier = filterSupplier.length === 0 || filterSupplier.includes(d.id_nha_cung_cap);
    const matchBuyer = filterBuyer.length === 0 || filterBuyer.includes(d.id_nguoi_dat);
    const matchFrom = !dateFrom || (d.ngay_dat && d.ngay_dat >= dateFrom);
    const matchTo = !dateTo || (d.ngay_dat && d.ngay_dat <= dateTo);
    return matchStatus && matchSupplier && matchBuyer && matchFrom && matchTo;
  });
}

/** Logic thuần (dùng cho Thống kê RPC + fallback client). */
export function computeDonDatHangStats(list: DonDatHang[]) {
    const inProgress = list.filter((d) =>
      ['Chờ duyệt', 'Đã gửi', 'Đã xác nhận', 'Đang giao'].includes(d.trang_thai)
    ).length;
    const completed = list.filter((d) =>
      ['Đã nhận đủ', 'Đã đóng'].includes(d.trang_thai)
    ).length;
    const cancelled = list.filter((d) => d.trang_thai === TRANG_THAI_HUY).length;

    const byTrangThai: DonDatHangStatsByTrangThai[] = TRANG_THAI_DON_DAT_HANG.map((s) => ({
      id: s,
      ten: `status.${TRANG_THAI_KEY[s]}`,
      count: list.filter((d) => d.trang_thai === s).length,
    }));

    const bySupplierMap = new Map<string, { name: string; count: number }>();
    list.forEach((d) => {
      const name = d.ten_nha_cung_cap || d.id_nha_cung_cap || '—';
      const cur = bySupplierMap.get(d.id_nha_cung_cap);
      if (cur) cur.count += 1;
      else bySupplierMap.set(d.id_nha_cung_cap, { name, count: 1 });
    });
    const bySupplier: StatsChartItem[] = Array.from(bySupplierMap.values())
      .map(({ name, count }) => ({ name, value: count }))
      .sort((a, b) => b.value - a.value);

    const byBuyerMap = new Map<string, { name: string; count: number }>();
    list.forEach((d) => {
      const name = d.ten_nguoi_dat || d.id_nguoi_dat || '—';
      const cur = byBuyerMap.get(d.id_nguoi_dat);
      if (cur) cur.count += 1;
      else byBuyerMap.set(d.id_nguoi_dat, { name, count: 1 });
    });
    const byBuyer: StatsChartItem[] = Array.from(byBuyerMap.values())
      .map(({ name, count }) => ({ name, value: count }))
      .sort((a, b) => b.value - a.value);

    const byMonthMap = new Map<string, number>();
    list.forEach((d) => {
      if (!d.ngay_dat) return;
      const monthKey = d.ngay_dat.slice(0, 7);
      byMonthMap.set(monthKey, (byMonthMap.get(monthKey) ?? 0) + 1);
    });
    const byMonth: StatsChartItem[] = Array.from(byMonthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, count]) => {
        const [y, m] = monthKey.split('-');
        return { name: `${m}/${y}`, value: count };
      });

    return {
      summary: {
        total: list.length,
        inProgress,
        completed,
        cancelled,
      } as DonDatHangStatsSummary,
      byTrangThai,
      bySupplier,
      byBuyer,
      byMonth,
    };
}

export function useDonDatHangStats(list: DonDatHang[]) {
  return useMemo(() => computeDonDatHangStats(list), [list]);
}

export interface ChiTietCategoryRow {
  id_hang_hoa: string;
  phan_loai: string | null;
  ten_danh_muc_cap1?: string;
  ten_danh_muc_cap2?: string;
  /** DM kế toán của dòng PO; trống = dòng chưa gắn. */
  ten_danh_muc_ke_toan?: string | null;
  /** Thành tiền dòng chi tiết (VNĐ). */
  thanh_tien?: number | null;
}

/** Mục thống kê có kèm tổng tiền. */
export interface StatsAmountItem extends StatsChartItem {
  amount: number;
}

export interface DonDatHangCategoryStats {
  /** Theo DM kế toán của dòng PO. */
  byDanhMucKeToan: StatsAmountItem[];
  /** Theo nhóm chi tiết (= danh mục hàng hoá cấp 2). */
  byNhomChiTiet: StatsAmountItem[];
  byPhanLoai: StatsChartItem[];
}

/**
 * Tính thống kê từ dữ liệu chi tiết đơn:
 * - Danh mục KT (DM kế toán của dòng) / Nhóm chi tiết (danh mục cấp 2): số dòng + tổng thành tiền,
 *   xếp theo tiền giảm dần. Dòng chưa gắn DM KT gom vào `nhanChuaGanDmKt`.
 * - Phân loại: số dòng.
 */
export function computeDonDatHangCategoryStats(
  rows: ChiTietCategoryRow[],
  nhanChuaGanDmKt = '—'
): DonDatHangCategoryStats {
  const dmKtMap = new Map<string, { value: number; amount: number }>();
  const nhomMap = new Map<string, { value: number; amount: number }>();
  const phanLoaiMap = new Map<string, number>();

  const addAmount = (m: Map<string, { value: number; amount: number }>, key: string, tien: number) => {
    const cur = m.get(key);
    if (cur) {
      cur.value += 1;
      cur.amount += tien;
    } else m.set(key, { value: 1, amount: tien });
  };

  rows.forEach((r) => {
    const tien = Number(r.thanh_tien) || 0;
    addAmount(dmKtMap, r.ten_danh_muc_ke_toan?.trim() || nhanChuaGanDmKt, tien);
    addAmount(nhomMap, r.ten_danh_muc_cap2?.trim() || '—', tien);

    const pl = r.phan_loai?.trim() || '—';
    phanLoaiMap.set(pl, (phanLoaiMap.get(pl) ?? 0) + 1);
  });

  const toSortedByAmount = (m: Map<string, { value: number; amount: number }>): StatsAmountItem[] =>
    Array.from(m.entries())
      .map(([name, { value, amount }]) => ({ name, value, amount }))
      .sort((a, b) => b.amount - a.amount || b.value - a.value);

  return {
    byDanhMucKeToan: toSortedByAmount(dmKtMap),
    byNhomChiTiet: toSortedByAmount(nhomMap),
    byPhanLoai: Array.from(phanLoaiMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value),
  };
}
