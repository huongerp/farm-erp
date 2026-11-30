/**
 * Phiếu chi phí loại Nhiên liệu: có thêm «Số lít». Thuần, không phụ thuộc React.
 */

/** Loại chi phí là nhiên liệu? Theo mã (XANG-DAU / XANG_DAU / NHIEN_LIEU…) hoặc tên chứa «nhiên liệu», «xăng», «dầu». */
export function laLoaiNhienLieu(loai: { ma?: string | null; ten?: string | null } | null | undefined): boolean {
  if (!loai) return false;
  const ma = (loai.ma ?? '').toUpperCase().replace(/[-\s]/g, '_');
  if (/(^|_)(XANG|DAU|NHIEN_LIEU)(_|$)/.test(ma)) return true;
  const ten = (loai.ten ?? '').toLowerCase().normalize('NFC');
  return /nhiên liệu|xăng|dầu/.test(ten);
}

/** Số lít lưu DB: chỉ khi > 0, còn lại null (ô trống của NumberInput là 0). */
export function chuanHoaSoLit(soLit: unknown): number | null {
  const n = Number(soLit);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Đơn giá / lít (làm tròn đồng); null khi thiếu số lít. */
export function donGiaMoiLit(soTien: unknown, soLit: unknown): number | null {
  const lit = chuanHoaSoLit(soLit);
  const tien = Number(soTien);
  if (lit == null || !Number.isFinite(tien) || tien <= 0) return null;
  return Math.round(tien / lit);
}

/** Số km công-tơ-mét lúc đổ nhiên liệu: số nguyên > 0, còn lại null (ô trống của NumberInput là 0). */
export function chuanHoaSoKm(soKm: unknown): number | null {
  const n = Number(soKm);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
