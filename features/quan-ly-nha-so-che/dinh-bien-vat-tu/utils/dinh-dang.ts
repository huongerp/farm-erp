import { formatNumberVN } from '../../../../lib/utils';

export const fmtSo = (v: number | null | undefined) => formatNumberVN(v, { maxFractionDigits: 2 });
/** Định mức nhỏ như 0,0105 kg/thùng — giữ đủ số lẻ. */
export const fmtDinhMuc = (v: number) => formatNumberVN(v, { maxFractionDigits: 6 });
/** Chênh lệch có dấu: +50 / −12. */
export const fmtChenh = (v: number | null) => (v != null && v > 0 ? `+${fmtSo(v)}` : fmtSo(v));
export const fmtTyLe = (v: number | null) =>
  v == null ? '—' : `${v > 0 ? '+' : ''}${formatNumberVN(v * 100, { maxFractionDigits: 1 })}%`;
export const fmtThang = (thang: string) => `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
/** Số đưa vào ô nhập: dấu phẩy thập phân, không nhóm nghìn. */
export const soVaoO = (v: number | null) => (v == null ? '' : String(v).replace('.', ','));
