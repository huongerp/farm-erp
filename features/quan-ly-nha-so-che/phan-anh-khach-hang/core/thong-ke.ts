/** Số liệu cho tab Thống kê (biểu đồ) — gom dòng lỗi theo tuần / nhóm nguyên nhân / khách hàng. */
import type { DongLoiPakh } from './types';

export type DongThongKe = Pick<
  DongLoiPakh,
  | 'id_vu_viec'
  | 'tuan'
  | 'nam_tuan'
  | 'ngay_nhan'
  | 'ten_nhom_nguyen_nhan'
  | 'khach_hang'
  | 'sl_thung_loi'
  | 'boi_thuong_usd'
>;

export interface NhomThongKe {
  key: string;
  ten: string;
  so_vu: number;
  thung_loi: number;
  boi_thuong_usd: number;
}

/** Tuần ISO 8601 của ngày 'YYYY-MM-DD' (tính theo UTC, không lệch múi giờ). */
export function tuanIso(ngay: string): { nam: number; tuan: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ngay);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const thu = d.getUTCDay() || 7; // CN = 7
  d.setUTCDate(d.getUTCDate() + 4 - thu); // về thứ Năm cùng tuần
  const nam = d.getUTCFullYear();
  const dauNam = Date.UTC(nam, 0, 1);
  const tuan = Math.ceil(((d.getTime() - dauNam) / 86_400_000 + 1) / 7);
  return { nam, tuan };
}

function gom(dong: DongThongKe[], layKhoa: (d: DongThongKe) => { key: string; ten: string }): NhomThongKe[] {
  const m = new Map<string, { ten: string; vu: Set<string>; loi: number; usd: number }>();
  for (const d of dong) {
    const { key, ten } = layKhoa(d);
    let g = m.get(key);
    if (!g) {
      g = { ten, vu: new Set(), loi: 0, usd: 0 };
      m.set(key, g);
    }
    g.vu.add(d.id_vu_viec);
    g.loi += Number(d.sl_thung_loi) || 0;
    g.usd += Number(d.boi_thuong_usd) || 0;
  }
  return [...m.entries()].map(([key, g]) => ({
    key,
    ten: g.ten,
    so_vu: g.vu.size,
    thung_loi: g.loi,
    boi_thuong_usd: Math.round(g.usd * 100) / 100,
  }));
}

/**
 * Xu hướng theo tuần xuất cont (thiếu ngày xuất thì lấy tuần của ngày nhận phản ánh), tăng dần.
 * Nhãn `T45/2026`.
 */
export function theoTuan(dong: DongThongKe[]): NhomThongKe[] {
  return gom(dong, (d) => {
    const w = d.tuan != null && d.nam_tuan != null ? { nam: d.nam_tuan, tuan: d.tuan } : tuanIso(d.ngay_nhan);
    if (!w) return { key: '0000-00', ten: '—' };
    return { key: `${w.nam}-${String(w.tuan).padStart(2, '0')}`, ten: `T${w.tuan}/${w.nam}` };
  }).sort((a, b) => a.key.localeCompare(b.key));
}

/** Gom theo một nhãn (nhóm nguyên nhân / khách hàng), nhiều thùng lỗi trước. Nhãn trống = `trong`. */
export function theoNhan(
  dong: DongThongKe[],
  truong: 'ten_nhom_nguyen_nhan' | 'khach_hang',
  trong = '—',
): NhomThongKe[] {
  return gom(dong, (d) => {
    const ten = (d[truong] ?? '').trim() || trong;
    return { key: ten, ten };
  }).sort((a, b) => b.thung_loi - a.thung_loi || a.ten.localeCompare(b.ten, 'vi'));
}
