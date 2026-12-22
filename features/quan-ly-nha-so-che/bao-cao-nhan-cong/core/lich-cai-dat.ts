/**
 * Cài đặt thưởng vượt «áp dụng từ ngày» (migration 130): mỗi nhà sơ chế có nhiều mốc; ngày D tính theo mốc có
 * `tuNgay` lớn nhất ≤ D. Hệ số của một mốc = đúng các dòng `fp_var_bcnc_he_so_ns` cùng `tu_ngay` (thiếu = 1).
 * DB chưa chạy migration 130 (không có cột `tu_ngay`) → mọi dòng thuộc mốc «từ đầu».
 */
import { caiDatThuongVuotMacDinh, caiDatTuDb, docHeSo, type CaiDatThuongVuot, type DongHeSoDb } from './thuong-vuot-thung';
import { khoaTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { CHUYEN_SIET, type ChuyenSiet } from './siet-chuyen';
import { GIO_CONG_GOC, type GioCong, type MocGioCong } from './gio-cong';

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
type ThemLich = {
  heSoViTri?: readonly { tu_ngay?: string | null; vi_tri_ten: string | null; he_so: number | string }[];
  chuyenThuong?: readonly { tu_ngay?: string | null; loai_chuyen: string; ty_le_pct: number | string; dinh_bien: number | string | null }[];
  chuyenTheoViTri?: Record<string, ChuyenSiet>;
};

const ngayCua = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : TU_NGAY_TU_DAU);

/** Ghép 2 bảng Cài đặt thành lịch mốc (mốc = ngày có trong bảng cài đặt hoặc bảng hệ số). */
export function lichCaiDatTuDb(caiDat: readonly DongCaiDatDb[], heSo: readonly DongHeSoMocDb[], them: ThemLich = {}): MocCaiDat[] {
  const cacNgay = [
    ...new Set([
      ...caiDat.map((r) => ngayCua(r.tu_ngay)),
      ...heSo.map((r) => ngayCua(r.tu_ngay)),
      ...(them.heSoViTri ?? []).map((r) => ngayCua(r.tu_ngay)),
      ...(them.chuyenThuong ?? []).map((r) => ngayCua(r.tu_ngay)),
    ]),
  ].sort();
  return cacNgay.map((tuNgay) => ({
    tuNgay,
    caiDat: (() => {
      const cd = caiDatTuDb(
      caiDat.find((r) => ngayCua(r.tu_ngay) === tuNgay) ?? null,
      heSo.filter((r) => ngayCua(r.tu_ngay) === tuNgay)
      );
      for (const r of them.heSoViTri ?? []) {
        if (ngayCua(r.tu_ngay) !== tuNgay || !r.vi_tri_ten) continue;
        const hs = docHeSo(r.he_so);
        if (hs != null) cd.heSoViTri[khoaTen(r.vi_tri_ten)] = hs;
      }
      for (const r of them.chuyenThuong ?? []) {
        if (ngayCua(r.tu_ngay) !== tuNgay || !(CHUYEN_SIET as readonly string[]).includes(r.loai_chuyen)) continue;
        const tyLePct = typeof r.ty_le_pct === 'string' ? Number(r.ty_le_pct.replace(',', '.')) : r.ty_le_pct;
        const dinh = r.dinh_bien == null || r.dinh_bien === '' ? null : Number(String(r.dinh_bien).replace(',', '.'));
        if (Number.isFinite(tyLePct) && tyLePct >= 0 && tyLePct <= 100) {
          cd.chuyenThuong[r.loai_chuyen as ChuyenSiet] = { tyLePct, dinhBien: Number.isFinite(dinh) && dinh! >= 0 ? dinh : null };
        }
      }
      cd.chuyenTheoViTri = { ...(them.chuyenTheoViTri ?? {}) };
      return cd;
    })(),
  }));
}

/** Mốc đang áp cho ngày (tuNgay lớn nhất ≤ ngày); chưa tới mốc nào → null. */
export function mocTaiNgay<T extends { tuNgay: string }>(lich: readonly T[], ngay: string): T | null {
  let kq: T | null = null;
  for (const m of lich) if (m.tuNgay <= ngay && (!kq || m.tuNgay > kq.tuNgay)) kq = m;
  return kq;
}

const MAC_DINH = caiDatThuongVuotMacDinh();

/** Cài đặt áp cho ngày; chưa có mốc nào ≤ ngày → mặc định (1.000đ, 90%, hệ số 1). */
export function caiDatTaiNgay(lich: LichCaiDat, ngay: string): CaiDatThuongVuot {
  return mocTaiNgay(lich, ngay)?.caiDat ?? MAC_DINH;
}

/** Giờ công mặc định áp cho ngày; chưa có mốc nào ≤ ngày → số gốc. */
export function gioCongTaiNgay(lich: readonly MocGioCong[], ngay: string): GioCong {
  return mocTaiNgay(lich, ngay)?.gio ?? GIO_CONG_GOC;
}

/** Dạng hàm của `gioCongTaiNgay` cho import / chép phiếu. */
export const gioCongTheoNgay = (lich: readonly MocGioCong[]) => (ngay: string) => gioCongTaiNgay(lich, ngay);

/** Cài đặt thưởng của ngày kèm giờ chuẩn 1 công của chính ngày đó (hai lịch mốc độc lập). */
export function caiDatKemGioChuan(lich: LichCaiDat, lichGio: readonly MocGioCong[], ngay: string): CaiDatThuongVuot {
  return { ...caiDatTaiNgay(lich, ngay), gioCongChuan: gioCongTaiNgay(lichGio, ngay).CA_NGAY };
}

/** Các mốc có hiệu lực trong khoảng [tu, den] (kể cả mốc bắt đầu trước `tu` còn áp tới `tu`). */
export function mocTrongKhoang(lich: LichCaiDat, tu: string, den: string): MocCaiDat[] {
  const dau = mocTaiNgay(lich, tu);
  return [...(dau ? [dau] : []), ...lich.filter((m) => m.tuNgay > tu && m.tuNgay <= den)];
}

/** Mốc kế tiếp sau `tuNgay` (để nói «mốc này áp tới hết ngày …»); không có → null. */
export function mocKeTiep<T extends { tuNgay: string }>(lich: readonly T[], tuNgay: string): T | null {
  return lich.find((m) => m.tuNgay > tuNgay) ?? null;
}

/** Hệ số thật của một nhóm = hệ số chuyền × hệ số nhóm (ô trống = 1). */
export const heSoThat = (heSoChuyen: number | null | undefined, heSoNhom: number | null | undefined) =>
  (heSoChuyen ?? 1) * (heSoNhom ?? 1);
