import { normalizePhamCapKey } from './pham-cap';

/**
 * Quy dòng phiếu nhập kho THÀNH PHẨM (kho Sơ chế "NSC fpX") về phẩm cấp của báo cáo sơ chế.
 *
 * Tên hàng thành phẩm theo khuôn `<mã thùng> (<loại>)` — loại quyết định phẩm cấp:
 * - XK `(4H)`, `(8H)`… → Nải · `(12CP)`, `(CP3KG)`… → CP · `(CL)`, `(CL3KG)` → CL
 * - CP đóng thùng 18kg (mô tả hàng "Thùng 18kg": NB1, NB2-1, NB2-2…) → CP 18kg (tách khỏi CP 13kg).
 *   CL thùng 18kg (RU2) vẫn tính vào CL.
 * - NĐ "Siêu Thị (6kg)", "Siêu Thị CP (7kg)"… → Nội địa 8kg · NĐ còn lại (Suất ăn, Siêu thị trái đơn…) → Nội địa
 *
 * Đã đối chiếu với báo cáo nhập tay 12–13/12/2026 của fp1, fp2, fp3, fp6: khớp đúng từng dòng.
 */
export const PHAM_CAP_NAI = normalizePhamCapKey('Nải');
export const PHAM_CAP_CP = normalizePhamCapKey('CP');
export const PHAM_CAP_CP_18KG = normalizePhamCapKey('CP 18kg');
export const PHAM_CAP_CL = normalizePhamCapKey('CL');
export const PHAM_CAP_NOI_DIA = normalizePhamCapKey('Nội địa');
export const PHAM_CAP_NOI_DIA_8KG = normalizePhamCapKey('Nội địa 8kg');

/** Các phẩm cấp lấy được từ phiếu nhập — ngày có phiếu nhập thì dòng nào không có hàng = 0. */
export const PHAM_CAP_TU_PHIEU_NHAP: readonly string[] = [
  PHAM_CAP_NAI,
  PHAM_CAP_CP,
  PHAM_CAP_CP_18KG,
  PHAM_CAP_CL,
  PHAM_CAP_NOI_DIA,
  PHAM_CAP_NOI_DIA_8KG,
];

/** Số kg/thùng ghi trong mô tả hàng ("Thùng 18kg" → 18); `null` = không ghi. */
export function kgMoiThungTuMoTa(moTa: string | null | undefined): number | null {
  const m = (moTa ?? '').match(/(\d+(?:[.,]\d+)?)\s*kg/i);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Khoá phẩm cấp báo cáo (đã chuẩn hoá) của một hàng thành phẩm; `null` = không quy được. */
export function phamCapTuHangThanhPham(
  tenHang: string | null | undefined,
  phamCapHang: string | null | undefined,
  moTaHang?: string | null
): string | null {
  const ten = (tenHang ?? '').normalize('NFC').trim();
  const pc = (phamCapHang ?? '').normalize('NFC').trim().toUpperCase();
  if (!ten) return null;

  if (pc === 'NĐ') {
    if (/^siêu thị(\s|$)/iu.test(ten) && /\(\s*\d+(?:[.,]\d+)?\s*kg\s*\)/i.test(ten)) return PHAM_CAP_NOI_DIA_8KG;
    return PHAM_CAP_NOI_DIA;
  }
  if (pc === 'XK') {
    const loai = ten.match(/\(([^)]*)\)/)?.[1]?.replace(/\s+/g, '').toUpperCase() ?? '';
    if (/^\d+H$/.test(loai)) return PHAM_CAP_NAI;
    if (loai.includes('CP')) return kgMoiThungTuMoTa(moTaHang) === 18 ? PHAM_CAP_CP_18KG : PHAM_CAP_CP;
    if (loai.startsWith('CL')) return PHAM_CAP_CL;
  }
  return null;
}

export interface DongPhieuNhapThanhPham {
  ten_hang_hoa: string | null;
  pham_cap: string | null;
  so_luong: number | string | null;
  /** Mô tả hàng ("Thùng 18kg"…) — phân biệt CP 13kg / CP 18kg. */
  mo_ta?: string | null;
}

/**
 * Cộng số thùng phiếu nhập theo phẩm cấp báo cáo. Có ít nhất một dòng quy được thì mọi phẩm cấp
 * trong `PHAM_CAP_TU_PHIEU_NHAP` đều có mặt (0 nếu không nhập) — để báo cáo lấy luôn số 0.
 */
export function tongPhieuNhapTheoPhamCap(rows: DongPhieuNhapThanhPham[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const row of rows) {
    const key = phamCapTuHangThanhPham(row.ten_hang_hoa, row.pham_cap, row.mo_ta);
    if (!key) continue;
    map[key] = (map[key] ?? 0) + (Number(row.so_luong) || 0);
  }
  if (Object.keys(map).length === 0) return map;
  for (const key of PHAM_CAP_TU_PHIEU_NHAP) map[key] ??= 0;
  return map;
}
