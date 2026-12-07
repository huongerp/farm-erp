/**
 * Cài đặt thưởng vượt «áp dụng từ ngày» (migration 130): mỗi nhà sơ chế có nhiều mốc; ngày D tính theo mốc có
 * `tuNgay` lớn nhất ≤ D. Hệ số của một mốc = đúng các dòng `fp_var_bcnc_he_so_ns` cùng `tu_ngay` (thiếu = 1).
 * DB chưa chạy migration 130 (không có cột `tu_ngay`) → mọi dòng thuộc mốc «từ đầu».
 */
import { caiDatThuongVuotMacDinh, caiDatTuDb, type CaiDatThuongVuot, type DongHeSoDb } from './thuong-vuot-thung';

/** Mốc của các dòng có sẵn trước khi có «áp dụng từ ngày». */
export const TU_NGAY_TU_DAU = '2000-01-01';

export interface MocCaiDat {
  /** yyyy-mm-dd */
  tuNgay: string;
  caiDat: CaiDatThuongVuot;
}

/** Lịch các mốc, tăng dần theo ngày. */
export type LichCaiDat = readonly MocCaiDat[];

type DongCaiDatDb = NonNullable<Parameters<typeof caiDatTuDb>[0]> & { tu_ngay?: string | null };
type DongHeSoMocDb = DongHeSoDb & { tu_ngay?: string | null };

const ngayCua = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : TU_NGAY_TU_DAU);

/** Ghép 2 bảng Cài đặt thành lịch mốc (mốc = ngày có trong bảng cài đặt hoặc bảng hệ số). */
export function lichCaiDatTuDb(caiDat: readonly DongCaiDatDb[], heSo: readonly DongHeSoMocDb[]): MocCaiDat[] {
  const cacNgay = [...new Set([...caiDat.map((r) => ngayCua(r.tu_ngay)), ...heSo.map((r) => ngayCua(r.tu_ngay))])].sort();
  return cacNgay.map((tuNgay) => ({
    tuNgay,
    caiDat: caiDatTuDb(
      caiDat.find((r) => ngayCua(r.tu_ngay) === tuNgay) ?? null,
      heSo.filter((r) => ngayCua(r.tu_ngay) === tuNgay)
    ),
  }));
}

/** Mốc đang áp cho ngày (tuNgay lớn nhất ≤ ngày); chưa tới mốc nào → null. */
export function mocTaiNgay(lich: LichCaiDat, ngay: string): MocCaiDat | null {
  let kq: MocCaiDat | null = null;
  for (const m of lich) if (m.tuNgay <= ngay && (!kq || m.tuNgay > kq.tuNgay)) kq = m;
  return kq;
}

const MAC_DINH = caiDatThuongVuotMacDinh();

/** Cài đặt áp cho ngày; chưa có mốc nào ≤ ngày → mặc định (1.000đ, 90%, hệ số 1). */
export function caiDatTaiNgay(lich: LichCaiDat, ngay: string): CaiDatThuongVuot {
  return mocTaiNgay(lich, ngay)?.caiDat ?? MAC_DINH;
}

/** Các mốc có hiệu lực trong khoảng [tu, den] (kể cả mốc bắt đầu trước `tu` còn áp tới `tu`). */
export function mocTrongKhoang(lich: LichCaiDat, tu: string, den: string): MocCaiDat[] {
  const dau = mocTaiNgay(lich, tu);
  return [...(dau ? [dau] : []), ...lich.filter((m) => m.tuNgay > tu && m.tuNgay <= den)];
}

/** Mốc kế tiếp sau `tuNgay` (để nói «mốc này áp tới hết ngày …»); không có → null. */
export function mocKeTiep(lich: LichCaiDat, tuNgay: string): MocCaiDat | null {
  return lich.find((m) => m.tuNgay > tuNgay) ?? null;
}

/** Hệ số thật của một nhóm = hệ số chuyền × hệ số nhóm (ô trống = 1). */
export const heSoThat = (heSoChuyen: number | null | undefined, heSoNhom: number | null | undefined) =>
  (heSoChuyen ?? 1) * (heSoNhom ?? 1);
