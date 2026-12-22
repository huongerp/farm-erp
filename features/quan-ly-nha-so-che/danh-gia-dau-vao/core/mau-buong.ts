/**
 * Mẫu từng buồng cân của chuyến (migration 150) — thuần, không React, không gọi db.
 *
 * Mỗi dòng là một buồng: lô, màu dây, số ký, nải trên buồng, size nải đầu / cuối. Dòng chưa có số nào coi như
 * chưa nhập (không lưu, không đếm). Có dòng nhập số ký ⇒ số buồng + tổng kg của phiếu cộng từ các dòng;
 * chỉ ghi nải / size ⇒ hai số tổng vẫn gõ tay (nơi chỉ cân gộp cả mẻ).
 */

export interface SoMauBuong {
  so_ky: number | null;
  so_nai: number | null;
  size_dau: number | null;
  size_cuoi: number | null;
}

interface MauDayCuaBuong {
  id_mau_1: string | null;
  id_mau_2: string | null;
}

const lamTron = (n: number, le: number) => Math.round(n * 10 ** le) / 10 ** le;

/** Dòng đã có ít nhất một số (số ký, nải, size). */
export function coSoMauBuong(r: Partial<SoMauBuong>): boolean {
  return !!(r.so_ky || r.so_nai || r.size_dau || r.size_cuoi);
}

/** Số buồng + tổng kg cộng từ các dòng; null = không dòng nào có số ký → hai số này gõ tay. */
export function tongTuMauBuong(ds: readonly Partial<SoMauBuong>[]): { soBuong: number; tongKg: number } | null {
  const co = ds.filter(coSoMauBuong);
  if (!co.some((r) => r.so_ky)) return null;
  return { soBuong: co.length, tongKg: lamTron(co.reduce((s, r) => s + (r.so_ky || 0), 0), 2) };
}

/** Vị trí các dòng có số nhưng thiếu số ký trong khi dòng khác đã cân — tổng kg / bình quân sẽ sai. */
export function dongThieuSoKy(ds: readonly Partial<SoMauBuong>[]): number[] {
  if (!ds.some((r) => r.so_ky)) return [];
  return ds.flatMap((r, i) => (coSoMauBuong(r) && !r.so_ky ? [i] : []));
}

/** Nải cuối thường nhỏ hơn nải đầu — ngược lại nhiều khả năng gõ nhầm ô (chỉ cảnh báo). */
export function sizeNguoc(r: Partial<SoMauBuong>): boolean {
  return !!r.size_dau && !!r.size_cuoi && r.size_cuoi > r.size_dau;
}

export const khoaMauBuong = (r: Partial<MauDayCuaBuong>): string => (r.id_mau_1 ? `${r.id_mau_1}|${r.id_mau_2 ?? ''}` : '');

export function docKhoaMauBuong(khoa: string | null | undefined): MauDayCuaBuong {
  const [m1, m2] = (khoa ?? '').split('|');
  return { id_mau_1: m1 || null, id_mau_2: (m1 && m2) || null };
}

export interface KhoangSo {
  min: number;
  max: number;
  tb: number;
}

export interface TomTatMauBuong extends MauDayCuaBuong {
  khoa: string;
  soBuong: number;
  soKy: KhoangSo | null;
  soNai: KhoangSo | null;
  sizeDau: KhoangSo | null;
  sizeCuoi: KhoangSo | null;
}

function khoang(ds: (number | null)[]): KhoangSo | null {
  const co = ds.filter((n): n is number => !!n);
  if (co.length === 0) return null;
  return { min: Math.min(...co), max: Math.max(...co), tb: lamTron(co.reduce((s, n) => s + n, 0) / co.length, 2) };
}

/** Gom theo màu dây (giữ thứ tự gặp đầu tiên): số buồng, khoảng + trung bình từng số; ô trống không tính vào TB. */
export function tomTatMauBuong(ds: readonly (SoMauBuong & MauDayCuaBuong)[]): TomTatMauBuong[] {
  const nhom = new Map<string, (SoMauBuong & MauDayCuaBuong)[]>();
  for (const r of ds) {
    if (!coSoMauBuong(r)) continue;
    const k = khoaMauBuong(r);
    const g = nhom.get(k);
    if (g) g.push(r);
    else nhom.set(k, [r]);
  }
  return [...nhom].map(([khoa, g]) => ({
    khoa,
    ...docKhoaMauBuong(khoa),
    soBuong: g.length,
    soKy: khoang(g.map((r) => r.so_ky)),
    soNai: khoang(g.map((r) => r.so_nai)),
    sizeDau: khoang(g.map((r) => r.size_dau)),
    sizeCuoi: khoang(g.map((r) => r.size_cuoi)),
  }));
}

/** «46–47 (TB 46,5)»; mọi buồng cùng số → «46»; chưa có số → «—». `dinhDang` do nơi gọi truyền (vi-VN). */
export function nhanKhoang(k: KhoangSo | null, dinhDang: (n: number) => string, chuTb: string): string {
  if (!k) return '—';
  if (k.min === k.max) return dinhDang(k.min);
  return `${dinhDang(k.min)}–${dinhDang(k.max)} (${chuTb} ${dinhDang(k.tb)})`;
}
