import type { ThuHoachDaySuffix } from './types';
import { THU_HOACH_DAY_SUFFIXES } from './types';
import type { DongNgay } from './ngay-thu-hoach';

/**
 * Tổng của một ô (nhiều ô ngày gộp lại). `duThu` = dự thu tháng, `huy` = huỷ ngoài đồng tháng
 * (chỉ chế độ tháng; `null` = chưa nhập, tổng = Σ các ô đã nhập).
 * `moc` = mốc tính chênh lệch: ô = `duThu ?? keHoach`, tổng = Σ mốc các ô.
 */
export interface FarmDayAgg {
  keHoach: number;
  thucTe: number;
  duThu: number | null;
  huy: number | null;
  moc: number;
}

export const aggRong = (): FarmDayAgg => ({ keHoach: 0, thucTe: 0, duThu: null, huy: null, moc: 0 });

/** Bảng thống kê: hàng = farm, cột = thứ trong tuần / tuần / tháng. */
export const CHE_DO_THONG_KE = ['thu', 'tuan', 'thang'] as const;
export type CheDoThongKe = (typeof CHE_DO_THONG_KE)[number];

export type CotPivot =
  | { key: string; loai: 'thu'; thu: ThuHoachDaySuffix }
  | { key: string; loai: 'tuan'; nam: number; tuan: number }
  | { key: string; loai: 'thang'; nam: number; thang: number };

export interface PivotThongKe {
  cot: CotPivot[];
  farmKeys: string[];
  farmLabels: Map<string, string>;
  matrix: Map<string, Map<string, FarmDayAgg>>;
  rowTotals: Map<string, FarmDayAgg>;
  colTotals: Map<string, FarmDayAgg>;
  grandTotal: FarmDayAgg;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function cotCua(d: DongNgay, cheDo: CheDoThongKe): CotPivot {
  if (cheDo === 'thu') return { key: d.thu, loai: 'thu', thu: d.thu };
  if (cheDo === 'tuan') return { key: `${d.nam}-W${pad2(d.tuan)}`, loai: 'tuan', nam: d.nam, tuan: d.tuan };
  return { key: `${d.namLich}-${pad2(d.thang)}`, loai: 'thang', nam: d.namLich, thang: d.thang };
}

function cong(dich: FarmDayAgg, them: FarmDayAgg) {
  dich.keHoach += them.keHoach;
  dich.thucTe += them.thucTe;
  dich.moc += them.moc;
  if (them.duThu !== null) dich.duThu = (dich.duThu ?? 0) + them.duThu;
  if (them.huy !== null) dich.huy = (dich.huy ?? 0) + them.huy;
}

/** Khoá tra «dự thu tháng» của một farm trong một tháng lịch (map truyền vào `pivotThongKe`). */
export function khoaKeHoachThang(farmKey: string, nam: number, thang: number): string {
  return `${farmKey}|${nam}-${pad2(thang)}`;
}

/**
 * Gộp các ô ngày (đã lọc) thành bảng farm × cột. Chế độ `thu` luôn đủ 7 cột; `tuan` / `thang`
 * chỉ có các cột có dữ liệu, sắp tăng dần theo thời gian.
 *
 * Chế độ `thang` + `duThuThang` / `huyThang`: ô (farm × tháng) có khoá trong map thì gắn `duThu` / `huy`
 * (KH vẫn là Σ KH ngày) và mốc chênh lệch = dự thu; không có thì mốc = KH. Chế độ khác bỏ qua map.
 */
export function pivotThongKe(
  dong: DongNgay[],
  cheDo: CheDoThongKe,
  duThuThang?: ReadonlyMap<string, number>,
  huyThang?: ReadonlyMap<string, number>
): PivotThongKe {
  const cotMap = new Map<string, CotPivot>();
  if (cheDo === 'thu') {
    for (const thu of THU_HOACH_DAY_SUFFIXES) cotMap.set(thu, { key: thu, loai: 'thu', thu });
  }
  const matrix = new Map<string, Map<string, FarmDayAgg>>();
  const farmLabels = new Map<string, string>();

  for (const d of dong) {
    const c = cotCua(d, cheDo);
    if (!cotMap.has(c.key)) cotMap.set(c.key, c);
    if (!farmLabels.has(d.farmKey) || d.farmLabel !== '—') farmLabels.set(d.farmKey, d.farmLabel);
    let line = matrix.get(d.farmKey);
    if (!line) {
      line = new Map();
      matrix.set(d.farmKey, line);
    }
    const o = line.get(c.key) ?? aggRong();
    o.keHoach += d.keHoach;
    o.thucTe += d.thucTe;
    line.set(c.key, o);
  }

  for (const [farmKey, line] of matrix) {
    for (const c of cotMap.values()) {
      const o = line.get(c.key);
      if (!o) continue;
      const keyThang = cheDo === 'thang' && c.loai === 'thang' ? khoaKeHoachThang(farmKey, c.nam, c.thang) : undefined;
      const duThu = keyThang != null ? duThuThang?.get(keyThang) : undefined;
      const huy = keyThang != null ? huyThang?.get(keyThang) : undefined;
      o.duThu = duThu ?? null;
      o.huy = huy ?? null;
      o.moc = duThu ?? o.keHoach;
    }
  }

  // Khoá tuần/tháng đã đệm 0 nên sắp chuỗi = sắp thời gian; chế độ thứ giữ thứ tự T2…CN.
  const cot = cheDo === 'thu' ? [...cotMap.values()] : [...cotMap.values()].sort((a, b) => a.key.localeCompare(b.key));
  const farmKeys = [...matrix.keys()].sort((a, b) =>
    (farmLabels.get(a) ?? a).localeCompare(farmLabels.get(b) ?? b, 'vi')
  );

  const rowTotals = new Map<string, FarmDayAgg>();
  const colTotals = new Map<string, FarmDayAgg>(cot.map((c) => [c.key, aggRong()]));
  const grandTotal = aggRong();
  for (const fk of farmKeys) {
    const line = matrix.get(fk)!;
    const tong = aggRong();
    for (const c of cot) {
      const o = line.get(c.key);
      if (!o) continue;
      cong(tong, o);
      cong(colTotals.get(c.key)!, o);
    }
    rowTotals.set(fk, tong);
    cong(grandTotal, tong);
  }

  return { cot, farmKeys, farmLabels, matrix, rowTotals, colTotals, grandTotal };
}

/**
 * Chênh lệch hiển thị: tháng = mốc − Huỷ − TT (mốc = dự thu tháng, chưa nhập thì KH; dương là còn thiếu);
 * thứ / tuần = TT − KH (dương là vượt kế hoạch).
 */
export function chenhLech(agg: FarmDayAgg, cheDo: CheDoThongKe): number {
  return cheDo === 'thang' ? agg.moc - (agg.huy ?? 0) - agg.thucTe : agg.thucTe - agg.keHoach;
}

/**
 * % chênh lệch (chưa làm tròn): tháng = CL ÷ mốc × 100; thứ / tuần = CL ÷ KH × 100.
 * Mẫu số 0 → null.
 */
export function phanTramLech(agg: FarmDayAgg, cheDo: CheDoThongKe): number | null {
  const mauSo = cheDo === 'thang' ? agg.moc : agg.keHoach;
  if (mauSo === 0) return null;
  return (chenhLech(agg, cheDo) / mauSo) * 100;
}

/** Tình trạng đạt kế hoạch của một tổng KH/TT. `null` khi cả KH lẫn TT bằng 0. */
export const TINH_TRANG_DAT_KH = ['vuot', 'dat', 'thieu', 'chua_nhap'] as const;
export type TinhTrangDatKh = (typeof TINH_TRANG_DAT_KH)[number];

export function tinhTrangDatKh(agg: Pick<FarmDayAgg, 'keHoach' | 'thucTe'>): TinhTrangDatKh | null {
  if (agg.keHoach === 0 && agg.thucTe === 0) return null;
  if (agg.thucTe === 0) return 'chua_nhap';
  if (agg.thucTe > agg.keHoach) return 'vuot';
  if (agg.thucTe === agg.keHoach) return 'dat';
  return 'thieu';
}
