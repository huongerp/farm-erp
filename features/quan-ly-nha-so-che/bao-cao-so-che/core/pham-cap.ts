/**
 * Bảng con `fp_farm_bao_cao_so_che_pham_cap` — lưu tên + kg/thùng + số thùng + hệ số quy đổi + ghi chú;
 * tổng kg, % và tổng quy đổi tính trên app (`pham-cap-derived.ts`).
 */

/** Giới hạn số dòng / phiếu (tránh payload quá lớn). */
export const PHAM_CAP_ROWS_MAX = 50;

/** Thứ tự / tên mặc định 6 dòng phẩm cấp. */
export const PHAM_CAP_PRESETS: readonly { ten: string }[] = [
  { ten: 'Nải' },
  { ten: 'CP' },
  { ten: 'CL' },
  { ten: 'Nội địa' },
  { ten: 'Nội địa 8kg' },
  { ten: 'CP 18kg' },
] as const;

/** Dữ liệu nhập form / lưu DB. */
export interface PhamCapRowFormValues {
  ten_pham_cap: string;
  /** Kg mỗi thùng (trước đây cột “Số” / `so_tham_chieu`). */
  so_tham_chieu: number;
  so_thung: number;
  /**
   * Tổng quy đổi (số thùng) đã lưu. Có hệ số → app tính lại = số thùng × hệ số khi lưu;
   * hệ số null (phiếu cũ) → số nhập tay trước đây, giữ nguyên.
   */
  so_thung_quy_doi: number;
  /** Hệ số quy đổi; null = chưa chọn (phiếu cũ / dòng mới chưa có gợi ý). */
  he_so_quy_doi?: number | null;
  ghi_chu: string;
}

export function emptyPhamCapRow(): PhamCapRowFormValues {
  return {
    ten_pham_cap: '',
    so_tham_chieu: 0,
    so_thung: 0,
    so_thung_quy_doi: 0,
    he_so_quy_doi: null,
    ghi_chu: '',
  };
}

/** 6 dòng mặc định (Nải, CP, CL, Nội địa, Nội địa 8kg, CP 18kg) — form mới và phiếu DB chưa có dòng. */
export function defaultPhamCapRows(): PhamCapRowFormValues[] {
  return PHAM_CAP_PRESETS.map((p) => ({
    ten_pham_cap: p.ten,
    so_tham_chieu: 0,
    so_thung: 0,
    so_thung_quy_doi: 0,
    he_so_quy_doi: null,
    ghi_chu: '',
  }));
}

/** Giữ tên export cũ: mặc định = 6 dòng preset (không còn mảng rỗng). */
export function emptyPhamCapRows(): PhamCapRowFormValues[] {
  return defaultPhamCapRows();
}

export interface FarmBaoCaoSoChePhamCapRow extends PhamCapRowFormValues {
  id?: string;
  id_bao_cao?: string;
  thu_tu: number;
}

/** 6 dòng mặc định cho model/API (phiếu chưa có bản ghi `pham_cap`). */
export function defaultPhamCapModelRows(): FarmBaoCaoSoChePhamCapRow[] {
  return PHAM_CAP_PRESETS.map((p, idx) => ({
    ten_pham_cap: p.ten,
    so_tham_chieu: 0,
    so_thung: 0,
    so_thung_quy_doi: 0,
    he_so_quy_doi: null,
    ghi_chu: '',
    thu_tu: idx + 1,
  }));
}

/** Chuẩn hoá từ model (đã map từ DB) → form. */
export function normalizePhamCapFromDb(
  rows: FarmBaoCaoSoChePhamCapRow[] | undefined | null
): PhamCapRowFormValues[] {
  const list = [...(rows ?? [])].sort((a, b) => (a.thu_tu ?? 0) - (b.thu_tu ?? 0));
  if (list.length === 0) return defaultPhamCapRows();
  return list.map((r) => ({
    ten_pham_cap: typeof r.ten_pham_cap === 'string' ? r.ten_pham_cap : '',
    so_tham_chieu: Number(r.so_tham_chieu) || 0,
    so_thung: Number(r.so_thung) || 0,
    so_thung_quy_doi: Number(r.so_thung_quy_doi) || 0,
    he_so_quy_doi: heSoOrNull(r.he_so_quy_doi),
    ghi_chu: typeof r.ghi_chu === 'string' ? r.ghi_chu : '',
  }));
}

/** Hệ số từ DB/form: null/'' → null, số hợp lệ ≥ 0 → số. */
export function heSoOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Suy kg/thùng: ưu tiên `so_tham_chieu`; dữ liệu cũ = tổng kg ÷ số thùng. */
export function inferSoThamChieuKgPerThung(
  row: Pick<PhamCapRowFormValues, 'so_tham_chieu' | 'so_thung'>,
  legacyTongKg?: number
): number {
  const ref = Number(row.so_tham_chieu) || 0;
  if (ref > 0) return ref;
  const thung = Number(row.so_thung) || 0;
  const tongKg = Number(legacyTongKg) || 0;
  if (thung > 0 && tongKg > 0) return tongKg / thung;
  return 0;
}

export { sumPhamCapDisplayTotals as sumPhamCapTotals } from './pham-cap-derived';

/** Chuẩn hoá tên phẩm cấp để ghép với phiếu nhập kho. */
export function normalizePhamCapKey(value: string | null | undefined): string {
  return typeof value === 'string' ? value.normalize('NFC').trim().toLowerCase() : '';
}

/** Tên cũ → khoá phiếu nhập: dòng mặc định «18KG» (phiếu trước khi đổi tên) nhận số «CP 18kg». */
const BI_DANH_PHIEU_NHAP: Record<string, string> = { '18kg': 'cp 18kg' };

/** Khoá so khớp một tên phẩm cấp (đã chuẩn hoá + bí danh tên cũ) — tra phiếu nhập, soi trùng tên. */
export function khoaPhamCap(tenPhamCap: string | null | undefined): string {
  const key = normalizePhamCapKey(tenPhamCap);
  return BI_DANH_PHIEU_NHAP[key] ?? key;
}

/** Tra SL phiếu nhập theo tên phẩm cấp; `undefined` = không có dữ liệu đối chiếu. */
export function lookupPhieuNhapSoLuong(
  map: Record<string, number> | undefined,
  tenPhamCap: string | null | undefined
): number | undefined {
  if (!map) return undefined;
  const key = khoaPhamCap(tenPhamCap);
  if (!key) return undefined;
  return key in map ? map[key] : undefined;
}

/** Tổng SL phiếu nhập cho các dòng có tên phẩm cấp khớp map. */
export function sumPhieuNhapRefForRows(
  map: Record<string, number> | undefined,
  rows: Pick<PhamCapRowFormValues, 'ten_pham_cap'>[]
): number {
  if (!map) return 0;
  const seen = new Set<string>();
  let total = 0;
  for (const row of rows) {
    const key = khoaPhamCap(row.ten_pham_cap);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (key in map) total += map[key];
  }
  return total;
}

/**
 * Dòng trùng tên phẩm cấp với một dòng phía trên (so theo `khoaPhamCap`, «18KG» = «CP 18kg»):
 * chỉ số dòng trùng → chỉ số dòng gặp trước. Hai dòng cùng tên sẽ cùng nhận một số phiếu nhập.
 */
export function phamCapTrungTen(
  rows: readonly Pick<PhamCapRowFormValues, 'ten_pham_cap'>[]
): Map<number, number> {
  const dauTien = new Map<string, number>();
  const trung = new Map<number, number>();
  rows.forEach((r, idx) => {
    const key = khoaPhamCap(r?.ten_pham_cap);
    if (!key) return;
    const truoc = dauTien.get(key);
    if (truoc === undefined) dauTien.set(key, idx);
    else trung.set(idx, truoc);
  });
  return trung;
}

/** Tên hiển thị của khoá phẩm cấp: tên dòng mặc định nếu khớp, không thì chính khoá. */
function tenHienThiKhoa(key: string): string {
  return PHAM_CAP_PRESETS.find((p) => normalizePhamCapKey(p.ten) === key)?.ten ?? key;
}

/**
 * Phẩm cấp có hàng trên phiếu nhập (SL > 0) mà báo cáo chưa có dòng nào nhận — thường do gõ sai tên
 * («CP13kg», «CP 18 kg»…) hoặc xoá mất dòng. Số thùng đó sẽ không vào báo cáo.
 */
export function phamCapPhieuNhapChuaCoDong(
  map: Record<string, number> | undefined,
  rows: readonly Pick<PhamCapRowFormValues, 'ten_pham_cap'>[]
): { ten: string; soLuong: number }[] {
  if (!map) return [];
  const coDong = new Set(rows.map((r) => khoaPhamCap(r?.ten_pham_cap)).filter(Boolean));
  return Object.entries(map)
    .filter(([key, sl]) => sl > 0 && !coDong.has(key))
    .map(([key, sl]) => ({ ten: tenHienThiKhoa(key), soLuong: sl }));
}
