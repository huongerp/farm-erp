/**
 * Số liệu cho bản in Đánh giá đầu vào (phiếu chuyến + tổng ngày) — thuần, không React, không gọi db.
 *
 * - `dungCanMauIn`: bảng 1 — mỗi chuyến một dòng cân mẫu, kèm mẫu buồng gom theo màu dây.
 * - `dungDanhGiaIn`: bảng 3 — lô × (đánh giá / lý do huỷ) × dây.
 *
 * Bảng 3 đếm buồng ĐẠT theo ô Đánh giá, buồng huỷ nằm riêng ở dòng Huỷ, ô ghép nhiều lý do giữ một dòng →
 * tổng mỗi lô + đứt dây = SL buồng của lô (bảng 2). Khác tab «Tỷ lệ lỗi»: ở đó mỗi lý do đếm đủ số buồng.
 */
import type { DgdvLuoiNgay } from './bang-tinh';
import type { VarDgdvLyDo } from './types';
import { gonTen } from './chuan-hoa-ten';
import { sangSlDat } from './chi-tiet-dong';
import { tomTatMauBuong, type TomTatMauBuong } from './mau-buong';
import { khoaLoi, tachLoi, taoMapTenChuan } from './nhom-loi';

// ---- Bảng 1: cân mẫu theo chuyến ---------------------------------------------------

export interface CanMauIn {
  chuyen: number;
  qll: string | null;
  gio: string | null;
  /** 0 = chuyến chưa cân (chỉ ghi nải / size) */
  soBuong: number;
  tongKg: number;
  /** mẫu buồng theo màu dây; rỗng = chuyến chỉ cân gộp */
  mau: TomTatMauBuong[];
}

/** Ghép cân mẫu + mẫu từng buồng theo số chuyến; chuyến chỉ có QLL (không số nào) thì bỏ. */
export function dungCanMauIn(luoi: Pick<DgdvLuoiNgay, 'canMauChuyen' | 'mauBuongChuyen'>): CanMauIn[] {
  const m = new Map<number, CanMauIn>();
  const lay = (chuyen: number): CanMauIn => {
    let c = m.get(chuyen);
    if (!c) {
      c = { chuyen, qll: null, gio: null, soBuong: 0, tongKg: 0, mau: [] };
      m.set(chuyen, c);
    }
    return c;
  };
  for (const x of luoi.canMauChuyen) {
    Object.assign(lay(x.chuyen), { gio: x.gio_can_mau, soBuong: x.so_buong_can_mau, tongKg: x.tong_can_nang_mau });
  }
  for (const x of luoi.mauBuongChuyen) {
    Object.assign(lay(x.chuyen), { qll: x.qll, mau: tomTatMauBuong(x.mau_buong) });
  }
  return [...m.values()].filter((c) => c.soBuong > 0 || c.mau.length > 0).sort((a, b) => a.chuyen - b.chuyen);
}

// ---- Bảng 3: đánh giá theo lô ------------------------------------------------------

export interface DongDanhGiaIn {
  khoa: string;
  loai: 'danh_gia' | 'huy';
  /** null = không ghi đánh giá / không ghi lý do huỷ */
  ten: string | null;
  /** id cột dây → số buồng (chỉ cột có số) */
  theoCot: Record<string, number>;
  tong: number;
}

export interface KhoiDanhGiaIn {
  dong: DongDanhGiaIn[];
  theoCot: Record<string, number>;
  tong: number;
}

export interface LoDanhGiaIn extends KhoiDanhGiaIn {
  id_phieu_lo: string;
  ten_lo: string | null;
}

export interface DanhGiaIn {
  /** cột dây có ít nhất một buồng, theo thứ tự lưới */
  idsCot: string[];
  /** lô có số, theo thứ tự lưới */
  lo: LoDanhGiaIn[];
  /** cộng mọi lô */
  tatCa: KhoiDanhGiaIn;
}

const thuTuNhom = (d: DongDanhGiaIn) => (d.loai === 'huy' ? 2 : d.ten == null ? 1 : 0);

function xepKhoi(gio: Map<string, DongDanhGiaIn>): KhoiDanhGiaIn {
  const dong = [...gio.values()].sort(
    (a, b) => thuTuNhom(a) - thuTuNhom(b) || b.tong - a.tong || (a.ten ?? '').localeCompare(b.ten ?? '', 'vi')
  );
  const theoCot: Record<string, number> = {};
  for (const d of dong) for (const [id, n] of Object.entries(d.theoCot)) theoCot[id] = (theoCot[id] ?? 0) + n;
  return { dong, theoCot, tong: dong.reduce((s, d) => s + d.tong, 0) };
}

/** Dòng có tên trước (nhiều buồng trước), rồi «không ghi đánh giá», cuối là các dòng huỷ. */
export function dungDanhGiaIn(luoi: Pick<DgdvLuoiNgay, 'cot' | 'nhomToTruong'>, dsLyDo: readonly VarDgdvLyDo[]): DanhGiaIn {
  const tenChuan = taoMapTenChuan(dsLyDo);
  const cong = (gio: Map<string, DongDanhGiaIn>, loai: DongDanhGiaIn['loai'], chu: string | null, idCot: string, so: number) => {
    if (!(so > 0)) return;
    const goc = gonTen(chu);
    const gon = tachLoi(goc).join(', ') || goc || '';
    const kTen = khoaLoi(gon);
    const khoa = `${loai}|${kTen}`;
    let d = gio.get(khoa);
    if (!d) {
      d = { khoa, loai, ten: kTen ? (tenChuan.get(kTen) ?? gon) : null, theoCot: {}, tong: 0 };
      gio.set(khoa, d);
    }
    d.theoCot[idCot] = (d.theoCot[idCot] ?? 0) + so;
    d.tong += so;
  };

  const gioTatCa = new Map<string, DongDanhGiaIn>();
  const lo = luoi.nhomToTruong.flatMap((g) =>
    g.lo.map((l): LoDanhGiaIn => {
      const gio = new Map<string, DongDanhGiaIn>();
      for (const dong of l.dong) {
        for (const o of Object.values(dong.o)) {
          for (const x of [gio, gioTatCa]) {
            cong(x, 'danh_gia', o.danh_gia, o.id_cot, sangSlDat(o.so_luong, o.so_luong_huy));
            cong(x, 'huy', o.ly_do_huy, o.id_cot, o.so_luong_huy);
          }
        }
      }
      return { id_phieu_lo: l.id_phieu_lo, ten_lo: l.ten_lo, ...xepKhoi(gio) };
    })
  );
  const tatCa = xepKhoi(gioTatCa);
  return {
    idsCot: luoi.cot.map((c) => c.id).filter((id) => (tatCa.theoCot[id] ?? 0) > 0),
    lo: lo.filter((l) => l.tong > 0),
    tatCa,
  };
}
