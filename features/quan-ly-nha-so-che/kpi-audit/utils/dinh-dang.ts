import { formatNumberVN } from '../../../../lib/utils';
import { KIEU_KPI, type DongKpiAudit, type KpiAuditCauHinh, type LuotAudit, type MaKpi } from '../core/kpi-audit';
import { doLechDiem } from '../core/kpi-audit';

/** 0.9 → «90%». */
export const fmtPct = (v: number | null | undefined, digits = 1): string =>
  v == null ? '—' : `${formatNumberVN(v * 100, { maxFractionDigits: digits })}%`;

export const fmtSo = (v: number | null | undefined, digits = 1): string =>
  v == null ? '—' : formatNumberVN(v, { maxFractionDigits: digits });

/** KPI 1–5 là tỷ lệ (hiện %); KPI 6–8 là số đếm. */
export const laKpiTyLe = (ma: MaKpi): boolean => KIEU_KPI[ma] === 'ty_le';

export const fmtGiaTriKpi = (ma: MaKpi, v: number | null | undefined): string =>
  laKpiTyLe(ma) ? fmtPct(v, 1) : fmtSo(v, 2);

export const fmtThucDat = (d: DongKpiAudit): string => fmtGiaTriKpi(d.ma, d.thucDat);

/** «tu/mau» nhỏ bên dưới ô «Thực đạt» của KPI tỷ lệ; null khi không có mẫu số. */
export const tuMauKpi = (d: DongKpiAudit): { tu: string; mau: string } | null =>
  laKpiTyLe(d.ma) && d.mau != null && d.tu != null && d.mau > 0 ? { tu: fmtSo(d.tu, 2), mau: fmtSo(d.mau, 2) } : null;

/** Số thứ tự KPI-0n (1..8) theo MA_KPI. */
export const soKpi = (ma: MaKpi, danhSach: readonly MaKpi[]): number => danhSach.indexOf(ma) + 1;

/** 0.955 → «95,5» (ô nhập %); '' ↔ null do nơi gọi xử lý. */
export const hienPhanTram = (v: number): string => String(Math.round(v * 10000) / 100).replace('.', ',');

/** Phần hiển thị độ lệch / nhãn của 1 lượt trong nhật ký. */
export function trangThaiLech(l: LuotAudit, nguongLech: number): { lech: number | null; lechQua: boolean; boSot: boolean } {
  const lech = doLechDiem(l);
  return { lech, lechQua: lech != null && lech > nguongLech + 1e-9, boSot: l.boSotLoiNghiemTrong };
}

export interface DongQuyChe {
  loai: 'A' | 'B' | 'C' | 'D';
  tu: string;
  den: string;
  pctThuong: string;
}

/** Mốc điểm các hạng để ghép chuỗi quy chế (B: 85–94,9%). */
export function dongQuyChe(ch: KpiAuditCauHinh): DongQuyChe[] {
  const truMotPhanMuoi = (v: number) => fmtPct(v - 0.001, 1);
  const { A, B, C } = ch.nguongXepLoai;
  return [
    { loai: 'A', tu: fmtPct(A, 0), den: '', pctThuong: fmtPct(ch.thuongTheoLoai.A, 0) },
    { loai: 'B', tu: fmtPct(B, 0), den: truMotPhanMuoi(A), pctThuong: fmtPct(ch.thuongTheoLoai.B, 0) },
    { loai: 'C', tu: fmtPct(C, 0), den: truMotPhanMuoi(B), pctThuong: fmtPct(ch.thuongTheoLoai.C, 0) },
    { loai: 'D', tu: '', den: fmtPct(C, 0), pctThuong: fmtPct(ch.thuongTheoLoai.D, 0) },
  ];
}

/** Ô nhập số đếm: '' → null; số nguyên ≥ 0 → number; sai → undefined. */
export function docSoNguyen(s: string): number | null | undefined {
  const v = s.trim();
  if (v === '') return null;
  if (!/^\d+$/.test(v)) return undefined;
  return Number(v);
}

/** Ô nhập thập phân (dấu phẩy hoặc chấm) ≥ 0: '' → null; sai → undefined. */
export function docSoThapPhan(s: string): number | null | undefined {
  const v = s.trim().replace(',', '.');
  if (v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
