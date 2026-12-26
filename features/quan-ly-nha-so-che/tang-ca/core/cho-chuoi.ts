/**
 * Giờ chờ chuối của nhà sơ chế (file mẫu «Báo Cáo Chờ Chuối & Tính Trừ Giờ NSC», chị Hương 26/12/2026).
 *   Giờ chờ = số người × (kết thúc − bắt đầu); giờ trừ = giờ chờ × tỷ lệ trừ %. Mỗi lần chờ một phiếu.
 *   CHỈ phiếu đã duyệt được trừ: Lương khoán (giờ thanh toán) và năng suất Báo cáo sơ chế.
 * Khớp cột GENERATED + trigger `fn_cho_chuoi_kiem_tra` (migration 162).
 */
import { hanhDongPhieuOt, phutTuGio, type HanhDongPhieuOt, type QuyenPhieuOt } from './phieu-ot';
import type { TrangThaiOt } from './types';

export const KHAU_CHO = ['toan_chuyen', 'cat_tia_nai', 'cp', 'can_dong_thung', 'dong_goi_ban_so'] as const;
export type KhauCho = (typeof KHAU_CHO)[number];

export const LY_DO_CHO = ['xe_ve_tre', 'cho_cat_buong', 'cho_phan_loai', 'su_co_thiet_bi', 'khac'] as const;
export type LyDoCho = (typeof LY_DO_CHO)[number];

/** Giờ chờ ghi nhận vượt tỷ lệ này so với giờ gốc → «Cảnh báo» (theo file mẫu). */
export const NGUONG_CANH_BAO_CHO_PCT = 10;

export interface FarmChoChuoi {
  id: string;
  ngay: string;
  id_chi_nhanh: string;
  ten_chi_nhanh: string | null;
  trang_thai: TrangThaiOt;
  khau: KhauCho;
  so_nguoi: number;
  /** 'HH:MM' */
  gio_bat_dau: string;
  gio_ket_thuc: string;
  ly_do: LyDoCho;
  ty_le_tru: number;
  tong_gio_cho: number;
  gio_tru: number;
  anh_bat_dau_urls: string[];
  anh_ket_thuc_urls: string[];
  ghi_chu: string | null;
  tg_gui_duyet: string | null;
  id_nguoi_duyet: string | null;
  ten_nguoi_duyet?: string | null;
  tg_duyet: string | null;
  ly_do_khong_duyet: string | null;
  id_nguoi_tao: string | null;
  ten_nguoi_tao?: string | null;
}

const lamTron4 = (n: number) => Math.round(n * 10_000) / 10_000;
const num = (v: unknown): number => {
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? n : 0;
};

/** Giờ-người chờ; thiếu giờ hoặc kết thúc ≤ bắt đầu → 0 (giờ chờ không qua nửa đêm). */
export function tinhGioCho(soNguoi: unknown, batDau: string | null | undefined, ketThuc: string | null | undefined): number {
  const a = phutTuGio(batDau);
  const b = phutTuGio(ketThuc);
  if (a == null || b == null || b <= a) return 0;
  return lamTron4((Math.max(0, num(soNguoi)) * (b - a)) / 60);
}

export function tinhGioTru(gioCho: number, tyLeTru: unknown): number {
  return lamTron4((gioCho * num(tyLeTru)) / 100);
}

export const khoaNgayNha = (ngay: string, idChiNhanh: string | number) => `${ngay.slice(0, 10)}|${idChiNhanh}`;

type PhieuTru = Pick<FarmChoChuoi, 'ngay' | 'id_chi_nhanh' | 'trang_thai' | 'gio_tru'>;

/** Σ giờ trừ của phiếu ĐÃ DUYỆT theo ngày × nhà (`khoaNgayNha`). */
export function gioTruTheoNgayNha(rows: readonly PhieuTru[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) {
    if (r.trang_thai !== 'da_duyet') continue;
    const k = khoaNgayNha(r.ngay, r.id_chi_nhanh);
    m.set(k, lamTron4((m.get(k) ?? 0) + r.gio_tru));
  }
  return m;
}

type PhieuGio = Pick<FarmChoChuoi, 'id' | 'khau' | 'gio_bat_dau' | 'gio_ket_thuc' | 'trang_thai'>;

/**
 * Phiếu cùng ngày × nhà có giờ chồng nhau và cùng khâu (hoặc một bên là «Toàn chuyền») — dễ trừ trùng giờ.
 * Bỏ phiếu đang sửa và phiếu bị từ chối.
 */
export function phieuTrungGio<T extends PhieuGio>(
  dang: Pick<PhieuGio, 'khau' | 'gio_bat_dau' | 'gio_ket_thuc'> & { id: string | null },
  khac: readonly T[]
): T[] {
  const a = phutTuGio(dang.gio_bat_dau);
  const b = phutTuGio(dang.gio_ket_thuc);
  if (a == null || b == null || b <= a) return [];
  return khac.filter((p) => {
    if (p.id === dang.id || p.trang_thai === 'khong_duyet') return false;
    if (p.khau !== dang.khau && p.khau !== 'toan_chuyen' && dang.khau !== 'toan_chuyen') return false;
    const c = phutTuGio(p.gio_bat_dau);
    const d = phutTuGio(p.gio_ket_thuc);
    return c != null && d != null && a < d && c < b;
  });
}

export type TrangThaiAnhCho = 'du' | 'thieu_bat_dau' | 'thieu_ket_thuc' | 'thieu_ca_hai';

export function trangThaiAnhCho(p: Pick<FarmChoChuoi, 'anh_bat_dau_urls' | 'anh_ket_thuc_urls'>): TrangThaiAnhCho {
  const dau = p.anh_bat_dau_urls.length > 0;
  const cuoi = p.anh_ket_thuc_urls.length > 0;
  if (dau && cuoi) return 'du';
  if (!dau && !cuoi) return 'thieu_ca_hai';
  return dau ? 'thieu_ket_thuc' : 'thieu_bat_dau';
}

/** Nút của phiếu chờ chuối: như phiếu OT, nhưng phiếu đã duyệt thì người lập không sửa được phần nào. */
export function hanhDongChoChuoi(trangThai: TrangThaiOt, q: QuyenPhieuOt): Omit<HanhDongPhieuOt, 'suaMuc2'> {
  const { suaMuc2: _bo, ...hanh } = hanhDongPhieuOt(trangThai, q);
  return hanh;
}

export interface DongTongHopCho {
  khoa: string;
  ngay: string;
  idChiNhanh: string;
  tenChiNhanh: string;
  /** Giờ QĐ + giờ TC dòng IV của Báo cáo nhân công; null = ngày chưa có báo cáo. */
  gioGoc: number | null;
  /** Giờ chờ ghi nhận: phiếu chờ duyệt + đã duyệt. */
  gioCho: number;
  /** Giờ thực trừ: chỉ phiếu đã duyệt. */
  gioTru: number;
  gioSauTru: number | null;
  /** Giờ chờ ghi nhận ÷ giờ gốc × 100. */
  phanTramCho: number | null;
  canhBao: boolean;
}

export interface TongHopCho {
  dong: DongTongHopCho[];
  soLanCho: number;
  soDaDuyet: number;
  gioCho: number;
  gioTru: number;
}

/** Bảng «Tổng hợp» theo ngày × nhà (mới nhất trước); bỏ phiếu nháp / không duyệt. */
export function tongHopChoChuoi(rows: readonly FarmChoChuoi[], gioGocTheoKhoa: ReadonlyMap<string, number>): TongHopCho {
  const tinh = rows.filter((r) => r.trang_thai === 'cho_duyet' || r.trang_thai === 'da_duyet');
  const tru = gioTruTheoNgayNha(tinh);
  const nhom = new Map<string, FarmChoChuoi[]>();
  for (const r of tinh) {
    const k = khoaNgayNha(r.ngay, r.id_chi_nhanh);
    nhom.set(k, [...(nhom.get(k) ?? []), r]);
  }
  const dong = [...nhom.entries()].map(([khoa, ds]): DongTongHopCho => {
    const gioGoc = gioGocTheoKhoa.get(khoa) ?? null;
    const gioCho = lamTron4(ds.reduce((s, r) => s + r.tong_gio_cho, 0));
    const gioTru = tru.get(khoa) ?? 0;
    const phanTramCho = gioGoc != null && gioGoc > 0 ? (gioCho / gioGoc) * 100 : null;
    return {
      khoa,
      ngay: ds[0].ngay,
      idChiNhanh: ds[0].id_chi_nhanh,
      tenChiNhanh: ds[0].ten_chi_nhanh ?? ds[0].id_chi_nhanh,
      gioGoc,
      gioCho,
      gioTru,
      gioSauTru: gioGoc != null ? Math.max(0, lamTron4(gioGoc - gioTru)) : null,
      phanTramCho,
      canhBao: phanTramCho != null && phanTramCho > NGUONG_CANH_BAO_CHO_PCT,
    };
  });
  dong.sort((a, b) => b.ngay.localeCompare(a.ngay) || a.tenChiNhanh.localeCompare(b.tenChiNhanh, 'vi'));
  return {
    dong,
    soLanCho: tinh.length,
    soDaDuyet: tinh.filter((r) => r.trang_thai === 'da_duyet').length,
    gioCho: lamTron4(dong.reduce((s, d) => s + d.gioCho, 0)),
    gioTru: lamTron4(dong.reduce((s, d) => s + d.gioTru, 0)),
  };
}
