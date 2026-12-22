/** Chia thưởng vượt theo ba chuyền, có hệ số siết nhân sự. */
import { khoaTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import type { LoaiChuyen } from './types';

export const CHUYEN_SIET = ['XAN_NAI', 'TIA_DANH_GIA', 'CAN_TEM_DONG_THUNG'] as const;
export type ChuyenSiet = (typeof CHUYEN_SIET)[number];

export interface CauHinhChuyenThuong {
  tyLePct: number;
  dinhBien: number | null;
}

export interface NguoiSiet<T> {
  nv: T;
  chuyen: ChuyenSiet;
  gioCong: number;
  gioTc: number;
  heSo: number;
}

const laChuyenSiet = (v: string): v is ChuyenSiet => (CHUYEN_SIET as readonly string[]).includes(v);
const so = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Xác định chuyền được thưởng: dòng I theo dòng, dòng II/III theo danh mục vị trí. */
export function chuyenTinhThuong(
  loaiDong: LoaiChuyen,
  viTri: string | null | undefined,
  chuyenTheoViTri: Readonly<Record<string, ChuyenSiet>>
): ChuyenSiet | null {
  if (laChuyenSiet(loaiDong)) return loaiDong;
  if (loaiDong !== 'KHO_HUT_CHAN_KHONG' && loaiDong !== 'CONG_TANG_CUONG') return null;
  return chuyenTheoViTri[khoaTen(viTri)] ?? null;
}

/** Một người tối đa một công/ngày (`gioChuan` = giờ của 1 công); tăng ca không tính vào công thực tế để siết. */
export const congQuyDoi = (gioCong: number, gioChuan: number) => Math.min(1, Math.max(0, so(gioCong)) / gioChuan);

/** Hệ số nhân sự = định biên / công thực tế, có thể chặn trần. */
export function heSoNhanSu(dinhBien: number | null, congThucTe: number, tran: number | null): number {
  if (!(dinhBien != null && dinhBien > 0) || !(congThucTe > 0)) return 1;
  const hs = dinhBien / congThucTe;
  return tran != null && tran > 0 ? Math.min(hs, tran) : hs;
}

export interface KetQuaChiaSiet<T> {
  chuyen: { chuyen: ChuyenSiet; tyLePct: number; dinhBien: number | null; congThucTe: number; hsNs: number; tien: number }[];
  nguoi: { nv: T; chuyen: ChuyenSiet; tien: number; hsNs: number }[];
}

/** Chia phần chuyền cho từng người theo (giờ công + giờ TC) × hệ số vị trí. */
export function chiaSietChuyen<T>(
  nguoi: readonly NguoiSiet<T>[],
  quy: number,
  cauHinh: Partial<Record<ChuyenSiet, CauHinhChuyenThuong>>,
  tran: number | null,
  gioChuan: number
): KetQuaChiaSiet<T> {
  const chuyen = CHUYEN_SIET.map((ma) => {
    const ds = nguoi.filter((n) => n.chuyen === ma && n.heSo > 0);
    const congThucTe = ds.reduce((tong, n) => tong + congQuyDoi(n.gioCong, gioChuan), 0);
    const cfg = cauHinh[ma];
    const tyLePct = cfg?.tyLePct ?? 0;
    const dinhBien = cfg?.dinhBien ?? null;
    const hsNs = heSoNhanSu(dinhBien, congThucTe, tran);
    const tien = ds.length > 0 && cfg ? so(quy) * (tyLePct / 100) * hsNs : 0;
    return { chuyen: ma, tyLePct, dinhBien, congThucTe, hsNs, tien };
  });
  const byChuyen = new Map(chuyen.map((c) => [c.chuyen, c]));
  return {
    chuyen,
    nguoi: nguoi.map((n) => {
      const thongTin = byChuyen.get(n.chuyen)!;
      const ds = nguoi.filter((x) => x.chuyen === n.chuyen && x.heSo > 0);
      const tongTrongSo = ds.reduce((tong, x) => tong + Math.max(0, so(x.gioCong) + so(x.gioTc)) * x.heSo, 0);
      const trongSo = n.heSo > 0 ? Math.max(0, so(n.gioCong) + so(n.gioTc)) * n.heSo : 0;
      return { nv: n.nv, chuyen: n.chuyen, tien: tongTrongSo > 0 ? (thongTin.tien * trongSo) / tongTrongSo : 0, hsNs: thongTin.hsNs };
    }),
  };
}
