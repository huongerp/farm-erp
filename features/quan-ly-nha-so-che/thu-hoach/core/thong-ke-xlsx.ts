/**
 * Bảng XLSX của báo cáo thống kê thu hoạch: mỗi farm các dòng KH / TT / CL / % (chế độ tháng thêm
 * DT và Huỷ ở đầu, ô chưa nhập để trống), cùng cột với bản in.
 */
import {
  aggRong,
  chenhLech,
  phanTramLech,
  type CheDoThongKe,
  type PivotThongKe,
  type FarmDayAgg,
} from './stats-pivot';

export interface NhanXlsxThongKe {
  tieuDe: string;
  moTaLoc: string;
  farm: string;
  chiTieu: string;
  dt: string;
  huy: string;
  kh: string;
  tt: string;
  cl: string;
  pct: string;
  tongCot: string;
  tongHang: string;
}

export type OXlsx = string | number;

function baDong(
  nhan: string,
  nhanCot: NhanXlsxThongKe,
  o: (key: string) => FarmDayAgg,
  keys: string[],
  tong: FarmDayAgg,
  cheDo: CheDoThongKe
): OXlsx[][] {
  const chiTieu: [string, (a: FarmDayAgg) => OXlsx][] = [
    [nhanCot.kh, (a) => a.keHoach],
    [nhanCot.tt, (a) => a.thucTe],
    [nhanCot.cl, (a) => chenhLech(a, cheDo)],
    [
      nhanCot.pct,
      (a) => {
        const p = phanTramLech(a, cheDo);
        return p === null ? '' : Math.round(p * 10) / 10;
      },
    ],
  ];
  if (cheDo === 'thang') {
    chiTieu.unshift([nhanCot.dt, (a) => a.duThu ?? '']);
    chiTieu.splice(1, 0, [nhanCot.huy, (a) => a.huy ?? '']);
  }
  return chiTieu.map(([ten, gia], i) => [i === 0 ? nhan : '', ten, ...keys.map((k) => gia(o(k))), gia(tong)]);
}

/** Mảng 2 chiều cho `XLSX.utils.aoa_to_sheet`: tiêu đề, mô tả lọc, dòng trống, header, dữ liệu. */
export function taoAoaThongKe(
  pivot: PivotThongKe,
  nhanCot: string[],
  tenFarm: (fk: string) => string,
  nhan: NhanXlsxThongKe,
  cheDo: CheDoThongKe
): OXlsx[][] {
  const keys = pivot.cot.map((c) => c.key);
  const rong = aggRong();
  const aoa: OXlsx[][] = [
    [nhan.tieuDe],
    [nhan.moTaLoc],
    [],
    [nhan.farm, nhan.chiTieu, ...nhanCot, nhan.tongCot],
  ];
  for (const fk of pivot.farmKeys) {
    const line = pivot.matrix.get(fk)!;
    aoa.push(...baDong(tenFarm(fk), nhan, (k) => line.get(k) ?? rong, keys, pivot.rowTotals.get(fk)!, cheDo));
  }
  aoa.push(...baDong(nhan.tongHang, nhan, (k) => pivot.colTotals.get(k) ?? rong, keys, pivot.grandTotal, cheDo));
  return aoa;
}
