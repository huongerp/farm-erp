/** Phân công giám sát ↔ nhà sơ chế theo tháng (bảng fp_farm_kpi_gs_phan_cong). */

export interface PhanCongDong {
  idChiNhanh: string;
  idNhanVien: string;
}

/** Số farm 1 giám sát phụ trách: bắt buộc 2, tối đa 3 (khách chốt 03/12/2026; RPC chốt cũng chặn — migration 119). */
export const SO_FARM_TOI_THIEU = 2;
export const SO_FARM_TOI_DA = 3;

export function soFarmHopLe(n: number): boolean {
  return n >= SO_FARM_TOI_THIEU && n <= SO_FARM_TOI_DA;
}

/** 'YYYY-MM' hoặc 'YYYY-MM-DD' → 'YYYY-MM-01' (khoá cột `thang`). */
export function thangDauThang(thang: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(thang);
  if (!m) throw new Error(`Tháng không hợp lệ: ${thang}`);
  return `${m[1]}-${m[2]}-01`;
}

/** Cộng/trừ tháng trên khoá 'YYYY-MM-01'. */
export function congThang(thang: string, soThang: number): string {
  const [y, m] = thangDauThang(thang).split('-').map(Number);
  const tong = y * 12 + (m - 1) + soThang;
  const ny = Math.floor(tong / 12);
  const nm = (tong % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-01`;
}

/** Farm của từng giám sát, giữ thứ tự `thuTuFarm`. */
export function nhomTheoGiamSat(rows: readonly PhanCongDong[], thuTuFarm: readonly string[]): Map<string, string[]> {
  const viTri = new Map(thuTuFarm.map((id, i) => [id, i]));
  const out = new Map<string, string[]>();
  for (const r of rows) {
    const ds = out.get(r.idNhanVien) ?? [];
    ds.push(r.idChiNhanh);
    out.set(r.idNhanVien, ds);
  }
  for (const ds of out.values()) ds.sort((a, b) => (viTri.get(a) ?? 1e9) - (viTri.get(b) ?? 1e9));
  return out;
}

/** Giám sát nào ngoài 2–3 farm (cảnh báo ở Phân công; chốt tháng sẽ bị chặn). */
export function giamSatSaiSoFarm(rows: readonly PhanCongDong[]): { idNhanVien: string; soFarm: number }[] {
  const dem = new Map<string, number>();
  for (const r of rows) dem.set(r.idNhanVien, (dem.get(r.idNhanVien) ?? 0) + 1);
  return [...dem.entries()]
    .filter(([, n]) => !soFarmHopLe(n))
    .map(([idNhanVien, soFarm]) => ({ idNhanVien, soFarm }));
}

/**
 * Xoay vòng sang tháng sau: giữ nguyên các CỤM farm của tháng trước, giám sát của cụm i nhận cụm i+1
 * (cụm sắp theo farm đầu tiên trong `thuTuFarm`) — ai cũng đổi sang cụm khác. Chỉ 1 cụm thì giữ nguyên.
 */
export function xoayVongPhanCong(rows: readonly PhanCongDong[], thuTuFarm: readonly string[]): PhanCongDong[] {
  const viTri = new Map(thuTuFarm.map((id, i) => [id, i]));
  const cum = [...nhomTheoGiamSat(rows, thuTuFarm).entries()]
    .map(([idNhanVien, farms]) => ({ idNhanVien, farms }))
    .sort((a, b) => (viTri.get(a.farms[0]) ?? 1e9) - (viTri.get(b.farms[0]) ?? 1e9));
  const n = cum.length;
  if (n < 2) return rows.map((r) => ({ ...r }));
  const out: PhanCongDong[] = [];
  cum.forEach((c, i) => {
    const cumMoi = cum[(i + 1) % n].farms;
    for (const idChiNhanh of cumMoi) out.push({ idChiNhanh, idNhanVien: c.idNhanVien });
  });
  return out;
}

/** Chi nhánh là nhà sơ chế: mã bắt đầu «NSC» (không phân biệt hoa thường). */
export function laNhaSoChe(maChiNhanh: string | null | undefined): boolean {
  return /^nsc/i.test((maChiNhanh ?? '').trim());
}

/** Lọc (mặc định chỉ nhà sơ chế, `tatCa` = giữ hết) rồi sắp theo mã chi nhánh. */
export function locSapNhaSoChe<T extends { ma_chi_nhanh: string }>(ds: readonly T[], tatCa = false): T[] {
  return ds
    .filter((b) => tatCa || laNhaSoChe(b.ma_chi_nhanh))
    .sort((a, b) => a.ma_chi_nhanh.localeCompare(b.ma_chi_nhanh, 'vi', { numeric: true, sensitivity: 'base' }));
}
