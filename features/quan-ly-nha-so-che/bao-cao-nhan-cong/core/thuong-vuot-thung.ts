/**
 * Thưởng vượt thùng cho công nhân (chốt với NSC 21/11/2026, thay bản 20/11; bỏ luật «xuống sớm» 07/12/2026).
 *
 *   Thùng vượt ngày = max(0, thu hồi thực tế − mục tiêu) — dòng KPI «Tỷ lệ thu hồi» của Báo cáo sơ chế
 *                     cùng ngày + nhà sơ chế (vd 211 − 196 = 15).
 *   Quỹ ngày        = thùng vượt × đơn giá (1.000đ), CHỈ khi KPI «Năng suất sơ chế» ≥ ngưỡng% mục tiêu
 *                     (`nguongPct`, mặc định 90); không đạt → 0.
 *   Giờ một người   = giờ công + giờ TC (không tăng ca vẫn tính giờ công).
 *                     Bỏ vị trí nhóm trưởng / QL (`khong_thuong_vuot` trong danh mục Vị trí).
 *   Chia quỹ        = về từng nhóm (5 chuyền) theo giờ nhóm × hệ số chuyền × hệ số nhóm, trong nhóm theo giờ.
 *   Cuối tháng cộng các ngày × hệ số lỗi Ki rồi mới làm tròn. Tiền KHÔNG lưu DB (trừ ảnh chụp khi chốt tháng).
 *   Lương / tiền TC (chỉ để công nhân thấy tổng thu nhập) = giờ công / giờ TC × đơn giá giờ chung của nhà sơ chế.
 */
import { gonTen, khoaTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { SO_NHOM_TOI_DA } from './tong-hop-nhom';
import { CHUYEN_PRODUCTION_CODES, type FarmBaoCaoNhanCong, type LoaiChuyen } from './types';
import { chiaSietChuyen, chuyenTinhThuong, type CauHinhChuyenThuong, type ChuyenSiet } from './siet-chuyen';
import { GIO_CONG_GOC } from './gio-cong';

export const DON_GIA_VUOT_MAC_DINH = 1000;
export const NGUONG_NS_PCT_MAC_DINH = 90;
export const HE_SO_MAC_DINH = 1;
/** Trần hệ số (khớp CHECK 0–100 của migration 087). */
export const HE_SO_TOI_DA = 100;

/** Hệ số nhóm theo khoá "1".."9". */
export type HeSoNhom = Record<string, number>;

/**
 * Cách chia thưởng vượt (migration 132, theo mốc cài đặt):
 * - `chia_quy`: quỹ ngày chia theo giờ × hệ số → tổng thưởng đúng bằng quỹ, hệ số chỉ chia lại.
 * - `nhan_thang`: thùng vượt chia đều theo giờ rồi nhân hệ số từng người → tổng thưởng vượt quỹ (chị Hương 08/12/2026).
 */
export type CachTinhThuongVuot = 'chia_quy' | 'nhan_thang' | 'siet_chuyen';
export const CACH_TINH_THUONG_VUOT: readonly CachTinhThuongVuot[] = ['chia_quy', 'nhan_thang', 'siet_chuyen'];

export interface CaiDatThuongVuot {
  donGia: number;
  cachTinh: CachTinhThuongVuot;
  /** % của mục tiêu NS phiếu. */
  nguongPct: number;
  heSoChuyen: Partial<Record<LoaiChuyen, number>>;
  /** Hệ số nhóm mặc định theo chuyền. */
  heSoNhom: Partial<Record<LoaiChuyen, HeSoNhom>>;
  heSoViTri: Record<string, number>;
  chuyenThuong: Partial<Record<ChuyenSiet, CauHinhChuyenThuong>>;
  tranHsNs: number | null;
  /** Giờ chuẩn của 1 công ở ngày đang tính (Cài đặt «Giờ công», gắn qua `caiDatKemGioChuan`); thiếu = số gốc. */
  gioCongChuan?: number;
  chuyenTheoViTri: Record<string, ChuyenSiet>;
  /** Đơn giá 1 giờ công / 1 giờ tăng ca (đ) của công nhân — cột Lương, Tiền TC; 0 = chưa cài. */
  donGiaGioCong: number;
  donGiaGioTc: number;
  /** Mức giờ riêng của quản lý / nhóm trưởng (migration 133); 0 = chưa cài. */
  donGiaGioCongQl: number;
  donGiaGioTcQl: number;
  donGiaGioCongNt: number;
  donGiaGioTcNt: number;
}

export const caiDatThuongVuotMacDinh = (): CaiDatThuongVuot => ({
  donGia: DON_GIA_VUOT_MAC_DINH,
  cachTinh: 'chia_quy',
  nguongPct: NGUONG_NS_PCT_MAC_DINH,
  heSoChuyen: {},
  heSoNhom: {},
  heSoViTri: {},
  chuyenThuong: {},
  tranHsNs: null,
  chuyenTheoViTri: {},
  donGiaGioCong: 0,
  donGiaGioTc: 0,
  donGiaGioCongQl: 0,
  donGiaGioTcQl: 0,
  donGiaGioCongNt: 0,
  donGiaGioTcNt: 0,
});

/** Nhóm lương theo vị trí (cột `nhom_luong` danh mục Vị trí, migration 133); null = công nhân. */
export type NhomLuong = 'quan_ly' | 'nhom_truong';
export const NHOM_LUONG: readonly NhomLuong[] = ['quan_ly', 'nhom_truong'];

/** Mức lương giờ công / giờ TC theo nhóm lương (null = công nhân). */
export function donGiaGioTheoNhom(cd: CaiDatThuongVuot, nhom: NhomLuong | null): { cong: number; tc: number } {
  if (nhom === 'quan_ly') return { cong: cd.donGiaGioCongQl, tc: cd.donGiaGioTcQl };
  if (nhom === 'nhom_truong') return { cong: cd.donGiaGioCongNt, tc: cd.donGiaGioTcNt };
  return { cong: cd.donGiaGioCong, tc: cd.donGiaGioTc };
}

const laNhomLuong = (v: unknown): v is NhomLuong => (NHOM_LUONG as readonly unknown[]).includes(v);

/**
 * Hàm phân loại nhóm lương của một vị trí: có trong danh mục → theo `nhom_luong` (null = công nhân, không đoán);
 * vị trí gõ tay ngoài danh mục → đoán theo tên («nhóm trưởng» → NT; «quản lý» / «QL …» → QL).
 */
export function phanLoaiNhomLuong(
  danhMuc: readonly { ten: string; nhom_luong?: string | null }[]
): (viTri: string | null | undefined) => NhomLuong | null {
  const theoTen = new Map(danhMuc.map((v) => [khoaTen(v.ten).normalize('NFC'), laNhomLuong(v.nhom_luong) ? v.nhom_luong : null]));
  return (viTri) => {
    const k = khoaTen(viTri).normalize('NFC');
    if (k === '') return null;
    if (theoTen.has(k)) return theoTen.get(k) ?? null;
    if (k.includes('nhóm trưởng')) return 'nhom_truong';
    if (k.includes('quản lý') || k === 'ql' || k.startsWith('ql ')) return 'quan_ly';
    return null;
  };
}

const soHopLe = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v.trim().replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** Hệ số gõ tay / đọc DB: "1,2" | 1.2 → số 0–100; trống / sai → null. */
export const docHeSo = (v: unknown): number | null => soHopLe(v, 0, HE_SO_TOI_DA);

/** Chuẩn hoá jsonb `he_so_nhom` (DB / form): chỉ giữ khoá 1–9 có hệ số hợp lệ. */
export function chuanHoaHeSoNhom(raw: unknown): HeSoNhom {
  const out: HeSoNhom = {};
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (let n = 1; n <= SO_NHOM_TOI_DA; n++) {
    const v = docHeSo((raw as Record<string, unknown>)[String(n)]);
    if (v != null) out[String(n)] = v;
  }
  return out;
}

/** Ô nhập hệ số nhóm trên phiếu: trống / sai → bỏ khoá (= dùng mặc định Cài đặt), KHÔNG thành 0. */
export function ganHeSoNhom(heSoNhom: HeSoNhom | null | undefined, soNhom: number, raw: string): HeSoNhom {
  const out = { ...chuanHoaHeSoNhom(heSoNhom) };
  const v = docHeSo(raw);
  if (v != null) out[String(soNhom)] = v;
  else delete out[String(soNhom)];
  return out;
}

export interface DongHeSoDb {
  loai_chuyen: string;
  so_nhom: number | null;
  he_so: number | string;
}

/** Ghép cài đặt từ 2 bảng Cài đặt (chưa có dòng = mặc định). */
export function caiDatTuDb(
  caiDat:
    | {
        don_gia_vuot: number | string;
        nguong_ns_pct: number | string;
        don_gia_gio_cong?: number | string | null;
        don_gia_gio_tc?: number | string | null;
        don_gia_gio_cong_ql?: number | string | null;
        don_gia_gio_tc_ql?: number | string | null;
        don_gia_gio_cong_nt?: number | string | null;
        don_gia_gio_tc_nt?: number | string | null;
        cach_tinh?: string | null;
        tran_hs_ns?: number | string | null;
      }
    | null
    | undefined,
  heSo: readonly DongHeSoDb[]
): CaiDatThuongVuot {
  const kq = caiDatThuongVuotMacDinh();
  kq.donGia = soHopLe(caiDat?.don_gia_vuot, 0, Number.MAX_SAFE_INTEGER) ?? DON_GIA_VUOT_MAC_DINH;
  const nguong = soHopLe(caiDat?.nguong_ns_pct, 0, 200);
  kq.nguongPct = nguong != null && nguong > 0 ? nguong : NGUONG_NS_PCT_MAC_DINH;
  kq.donGiaGioCong = soHopLe(caiDat?.don_gia_gio_cong, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.donGiaGioTc = soHopLe(caiDat?.don_gia_gio_tc, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.donGiaGioCongQl = soHopLe(caiDat?.don_gia_gio_cong_ql, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.donGiaGioTcQl = soHopLe(caiDat?.don_gia_gio_tc_ql, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.donGiaGioCongNt = soHopLe(caiDat?.don_gia_gio_cong_nt, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.donGiaGioTcNt = soHopLe(caiDat?.don_gia_gio_tc_nt, 0, Number.MAX_SAFE_INTEGER) ?? 0;
  kq.cachTinh = caiDat?.cach_tinh === 'nhan_thang' || caiDat?.cach_tinh === 'siet_chuyen' ? caiDat.cach_tinh : 'chia_quy';
  const tran = soHopLe(caiDat?.tran_hs_ns, 0, HE_SO_TOI_DA);
  kq.tranHsNs = tran != null && tran > 0 ? tran : null;
  const laChuyen = (s: string): s is LoaiChuyen => (CHUYEN_PRODUCTION_CODES as readonly string[]).includes(s);
  for (const r of heSo) {
    const hs = docHeSo(r.he_so);
    if (hs == null || !laChuyen(r.loai_chuyen)) continue;
    if (r.so_nhom == null) kq.heSoChuyen[r.loai_chuyen] = hs;
    else if (r.so_nhom >= 1 && r.so_nhom <= SO_NHOM_TOI_DA) {
      kq.heSoNhom[r.loai_chuyen] = { ...kq.heSoNhom[r.loai_chuyen], [String(r.so_nhom)]: hs };
    }
  }
  return kq;
}

/** Hệ số chuyền + hệ số nhóm đang áp: nhóm sửa trên phiếu → mặc định Cài đặt → 1. */
export function heSoHieuLuc(
  caiDat: CaiDatThuongVuot,
  loai: LoaiChuyen,
  soNhom: number,
  heSoNhomPhieu?: HeSoNhom | null
): { heSoChuyen: number; heSoNhom: number; nhomTuPhieu: boolean } {
  const k = String(soNhom);
  const tuPhieu = docHeSo(heSoNhomPhieu?.[k]);
  return {
    heSoChuyen: caiDat.heSoChuyen[loai] ?? HE_SO_MAC_DINH,
    heSoNhom: tuPhieu ?? caiDat.heSoNhom[loai]?.[k] ?? HE_SO_MAC_DINH,
    nhomTuPhieu: tuPhieu != null,
  };
}

/** Tập vị trí (khoá tên chuẩn hoá) không nhận thưởng vượt. */
export function viTriKhongThuongVuot(danhMuc: readonly { ten: string; khong_thuong_vuot?: boolean | null }[]): Set<string> {
  return new Set(danhMuc.filter((v) => v.khong_thuong_vuot).map((v) => khoaTen(v.ten)));
}

export const laNguoiNhanThuongVuot = (viTri: string | null | undefined, viTriLoai: ReadonlySet<string>) =>
  !viTriLoai.has(khoaTen(viTri));

/** KPI của Báo cáo sơ chế cùng ngày + nhà sơ chế (lấy từ dòng đã lưu). */
export interface KpiSoCheNgay {
  thuHoiThucTe: number | null;
  thuHoiMucTieu: number | null;
  nsThucTe: number | null;
  nsMucTieu: number | null;
}

/** Quỹ thưởng vượt của một ngày (cả nhà sơ chế). */
export interface QuyVuotNgay {
  thuHoiThucTe: number;
  thuHoiMucTieu: number;
  /** max(0, thu hồi thực tế − mục tiêu). */
  thungVuot: number;
  /** NS sơ chế thực tế ÷ mục tiêu × 100; null = Báo cáo sơ chế chưa có NS. */
  nsTyLe: number | null;
  datNs: boolean;
  /** datNs ? thùng vượt × đơn giá : 0. */
  quy: number;
}

const docSoKpi = (v: unknown): number | null => {
  if (v == null) return null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const TEN_KPI_NS = khoaTen('Năng suất sơ chế');
const TEN_KPI_THU_HOI = khoaTen('Tỷ lệ thu hồi');

/** Dòng KPI đã lưu của Báo cáo sơ chế → số cần cho thưởng vượt (khớp theo tên hạng mục, không theo thứ tự). */
export function kpiSoCheTuDong(
  rows: readonly { ten_hang_muc: string | null; muc_tieu: unknown; thuc_te: unknown }[] | null | undefined
): KpiSoCheNgay | null {
  if (!rows || rows.length === 0) return null;
  const tim = (ten: string) => rows.find((r) => khoaTen(r.ten_hang_muc) === ten);
  const ns = tim(TEN_KPI_NS);
  const th = tim(TEN_KPI_THU_HOI);
  return {
    thuHoiThucTe: docSoKpi(th?.thuc_te),
    thuHoiMucTieu: docSoKpi(th?.muc_tieu),
    nsThucTe: docSoKpi(ns?.thuc_te),
    nsMucTieu: docSoKpi(ns?.muc_tieu),
  };
}

/** Quỹ ngày; null = chưa có Báo cáo sơ chế hoặc thiếu số thu hồi (thực tế / mục tiêu > 0). */
export function quyVuotNgay(kpi: KpiSoCheNgay | null | undefined, caiDat: Pick<CaiDatThuongVuot, 'donGia' | 'nguongPct'>): QuyVuotNgay | null {
  if (!kpi || kpi.thuHoiThucTe == null || kpi.thuHoiMucTieu == null || !(kpi.thuHoiMucTieu > 0)) return null;
  const thungVuot = Math.max(0, kpi.thuHoiThucTe - kpi.thuHoiMucTieu);
  const nsTyLe = kpi.nsThucTe != null && kpi.nsMucTieu != null && kpi.nsMucTieu > 0 ? (kpi.nsThucTe / kpi.nsMucTieu) * 100 : null;
  const datNs = nsTyLe != null && nsTyLe >= caiDat.nguongPct;
  return { thuHoiThucTe: kpi.thuHoiThucTe, thuHoiMucTieu: kpi.thuHoiMucTieu, thungVuot, nsTyLe, datNs, quy: datNs ? thungVuot * caiDat.donGia : 0 };
}

/** Vì sao ngày chưa có quỹ (khi `quyVuotNgay` = null) — để người nhập biết thiếu phiếu nào. */
export type LyDoChuaTinhVuot = 'chuaCoBcsc' | 'chuaCoDuBao' | 'chuaCoThucTe';

export function lyDoChuaTinhVuot(kpi: KpiSoCheNgay | null | undefined): LyDoChuaTinhVuot | null {
  if (!kpi) return 'chuaCoBcsc';
  // Mục tiêu thu hồi = số thùng dự kiến ĐBĐT (DB tự đồng bộ, migration 118) → trống / 0 là chưa có dự báo.
  if (kpi.thuHoiMucTieu == null || !(kpi.thuHoiMucTieu > 0)) return 'chuaCoDuBao';
  if (kpi.thuHoiThucTe == null) return 'chuaCoThucTe';
  return null;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

type DongNvVuot = {
  ho_ten: string;
  vi_tri: string | null;
  so_nhom: number | null;
  so_gio_cong: number;
  so_gio_tc: number;
  id_nhan_vien?: string | number | null;
};

/**
 * Giờ tính thưởng của từng người trong một nhóm (đã bỏ nhóm trưởng / QL): giờ công + giờ TC.
 * Không tăng ca vẫn tính giờ công (bỏ luật «xuống sớm» 07/12/2026).
 */
export function gioTinhThuong<T extends Pick<DongNvVuot, 'so_gio_cong' | 'so_gio_tc'>>(ds: readonly T[]): { nv: T; gio: number }[] {
  return ds.map((nv) => ({ nv, gio: num(nv.so_gio_cong) + num(nv.so_gio_tc) }));
}

export interface NguoiThuongVuot<T extends DongNvVuot = DongNvVuot> {
  nv: T;
  /** Giờ tính thưởng (công + TC). */
  gioCong: number;
  /** Phần thùng vượt quy đổi của người này = tiền ÷ đơn giá (chưa làm tròn). */
  thungVuotQuyDoi: number;
  /** Tiền ngày (chưa làm tròn). */
  tien: number;
  chuyenThuong?: ChuyenSiet;
  hsNs?: number;
  heSoViTri?: number;
}

export interface NhomThuongVuot<T extends DongNvVuot = DongNvVuot> {
  soNhom: number;
  soCongNhan: number;
  /** Tổng giờ tính thưởng của công nhân (công + TC, đã bỏ NT / QL). */
  gioCong: number;
  heSoChuyen: number;
  heSoNhom: number;
  nhomTuPhieu: boolean;
  /** gio × hệ số chuyền × hệ số nhóm — trọng số của nhóm khi chia quỹ ngày. */
  trongSo: number;
  /** Tiền của nhóm (chưa làm tròn); 0 khi quỹ 0 / chưa có quỹ. */
  tien: number;
  /** Tiền của một giờ làm (phiếu nhân với giờ cả ngày để hiện nhanh). */
  tienMoiGio: number;
  nguoi: NguoiThuongVuot<T>[];
}

type PhieuVuot = Pick<FarmBaoCaoNhanCong, 'ngay' | 'chi_tiet'>;

export interface ChuyenThuongVuot<T extends DongNvVuot = DongNvVuot> {
  /** Vị trí trong `chi_tiet` của phiếu (form tra theo chỉ số dòng). */
  idx: number;
  loai_chuyen: LoaiChuyen;
  nhom: NhomThuongVuot<T>[];
}

export interface ThuongVuotPhieu<T extends DongNvVuot = DongNvVuot> {
  /** null = chưa có Báo cáo sơ chế / thiếu số thu hồi → chưa tính được. */
  quy: QuyVuotNgay | null;
  chuyen: ChuyenThuongVuot<T>[];
  sietChuyen?: ReturnType<typeof chiaSietChuyen<T>>['chuyen'];
}

/**
 * Thưởng vượt của một phiếu, quỹ ngày lấy từ Báo cáo sơ chế, chia cho mọi nhóm của 5 chuyền sản xuất:
 * - `chia_quy`: nhóm nhận quỹ × (giờ × hệ số) ÷ Σ(giờ × hệ số) → tổng = quỹ;
 * - `nhan_thang`: nhóm nhận quỹ × giờ ÷ Σ giờ, rồi × hệ số chuyền × hệ số nhóm → tổng > quỹ khi hệ số > 1.
 * Trong nhóm chia theo giờ. Bỏ người chưa chia nhóm / không tên / vị trí loại trừ; dòng V và Ngoài lô không tính.
 */
export function thuongVuotCuaPhieu<T extends DongNvVuot>(
  phieu: { chi_tiet?: readonly { loai_chuyen: LoaiChuyen; nhan_vien?: readonly T[] | null; he_so_nhom?: HeSoNhom | null }[] | null },
  kpi: KpiSoCheNgay | null | undefined,
  caiDat: CaiDatThuongVuot,
  viTriLoai: ReadonlySet<string>
): ThuongVuotPhieu<T> {
  const quy = quyVuotNgay(kpi, caiDat);
  const tienQuy = quy?.quy ?? 0;
  const donGia = caiDat.donGia > 0 ? caiDat.donGia : 0;
  const heSoViTri = caiDat.heSoViTri ?? {};
  if (caiDat.cachTinh === 'siet_chuyen') {
    type NguoiDong = { nv: T; chuyen: ChuyenSiet | null; heSo: number; gio: number };
    const theoDong = (phieu.chi_tiet ?? []).map((ct, idx) => ({
      idx,
      loai_chuyen: ct.loai_chuyen,
      nguoi: (ct.nhan_vien ?? [])
        .filter((nv) =>
          gonTen(nv.ho_ten) != null &&
          (laNguoiNhanThuongVuot(nv.vi_tri, viTriLoai) || Object.prototype.hasOwnProperty.call(heSoViTri, khoaTen(nv.vi_tri)))
        )
        .map((nv): NguoiDong => {
          const k = khoaTen(nv.vi_tri);
          const coHeSoViTri = Object.prototype.hasOwnProperty.call(heSoViTri, k);
          return {
            nv,
            chuyen: chuyenTinhThuong(ct.loai_chuyen, nv.vi_tri, caiDat.chuyenTheoViTri ?? {}),
            heSo: coHeSoViTri ? heSoViTri[k]! : 1,
            gio: num(nv.so_gio_cong) + num(nv.so_gio_tc),
          };
        })
        // Hệ số vị trí 0 = ngoài pool như 2 cách tính kia (không có dòng thưởng; lương ở khối QL / NT).
        .filter((p) => p.heSo > 0),
    }));
    const dsSiet = theoDong.flatMap((d) =>
      d.nguoi.flatMap((p) =>
        p.chuyen == null
          ? []
          : [{ nv: p, chuyen: p.chuyen, gioCong: num(p.nv.so_gio_cong), gioTc: num(p.nv.so_gio_tc), heSo: p.heSo }]
      )
    );
    const ketQua = chiaSietChuyen(dsSiet, tienQuy, caiDat.chuyenThuong, caiDat.tranHsNs, caiDat.gioCongChuan ?? GIO_CONG_GOC.CA_NGAY);
    const ketQuaTheoNguoi = new Map(ketQua.nguoi.map((p) => [p.nv, p]));
    return {
      quy,
      sietChuyen: ketQua.chuyen,
      chuyen: theoDong
        .filter((d) => (CHUYEN_PRODUCTION_CODES as readonly string[]).includes(d.loai_chuyen) && d.nguoi.length > 0)
        .map((d) => {
          const theoNhom = new Map<number, NguoiDong[]>();
          for (const p of d.nguoi) {
            const soNhom = p.nv.so_nhom ?? 0;
            theoNhom.set(soNhom, [...(theoNhom.get(soNhom) ?? []), p]);
          }
          return {
            idx: d.idx,
            loai_chuyen: d.loai_chuyen,
            nhom: [...theoNhom.entries()].sort(([a], [b]) => a - b).map(([soNhom, ds]) => {
              const nguoi = ds.map((p) => {
                const chia = ketQuaTheoNguoi.get(p);
                const tien = chia?.tien ?? 0;
                return {
                  nv: p.nv,
                  gioCong: p.gio,
                  tien,
                  thungVuotQuyDoi: donGia > 0 ? tien / donGia : 0,
                  ...(chia ? { chuyenThuong: chia.chuyen, hsNs: chia.hsNs } : {}),
                  ...(Object.prototype.hasOwnProperty.call(heSoViTri, khoaTen(p.nv.vi_tri)) ? { heSoViTri: p.heSo } : {}),
                };
              });
              const tien = nguoi.reduce((s, p) => s + p.tien, 0);
              const gioCong = nguoi.reduce((s, p) => s + p.gioCong, 0);
              return {
                soNhom,
                soCongNhan: nguoi.length,
                gioCong,
                heSoChuyen: 1,
                heSoNhom: 1,
                nhomTuPhieu: false,
                trongSo: gioCong,
                tien,
                tienMoiGio: gioCong > 0 ? tien / gioCong : 0,
                nguoi,
              };
            }),
          };
        }),
    };
  }
  const chuyen = (phieu.chi_tiet ?? []).flatMap((ct, idx) => {
    if (!(CHUYEN_PRODUCTION_CODES as readonly string[]).includes(ct.loai_chuyen)) return [];
    const theoNhom = new Map<number, T[]>();
    for (const r of ct.nhan_vien ?? []) {
      if (
        r.so_nhom == null ||
        gonTen(r.ho_ten) == null ||
        (!laNguoiNhanThuongVuot(r.vi_tri, viTriLoai) && !Object.prototype.hasOwnProperty.call(heSoViTri, khoaTen(r.vi_tri)))
      )
        continue;
      theoNhom.set(r.so_nhom, [...(theoNhom.get(r.so_nhom) ?? []), r]);
    }
    if (theoNhom.size === 0) return [];
    const nhom = [...theoNhom.entries()]
      .sort(([a], [b]) => a - b)
      .map(([soNhom, ds]) => {
        const hs = heSoHieuLuc(caiDat, ct.loai_chuyen, soNhom, ct.he_so_nhom);
        const gio = gioTinhThuong(ds)
          .map((p) => {
            const k = khoaTen(p.nv.vi_tri);
            const coHeSoViTri = Object.prototype.hasOwnProperty.call(heSoViTri, k);
            return { ...p, heSo: coHeSoViTri ? heSoViTri[k]! : hs.heSoChuyen * hs.heSoNhom, coHeSoViTri };
          })
          .filter((p) => p.heSo > 0);
        const gioCong = gio.reduce((s, p) => s + p.gio, 0);
        return { soNhom, gio, gioCong, hs, trongSo: gio.reduce((s, p) => s + p.gio * p.heSo, 0) };
      });
    return [{ idx, loai_chuyen: ct.loai_chuyen, nhom }];
  });
  // Mẫu số: chia quỹ → Σ(giờ × hệ số); nhân thẳng → Σ giờ (phần thùng chia đều theo giờ rồi mới nhân hệ số).
  const nhanThang = caiDat.cachTinh === 'nhan_thang';
  const tongTrongSo = chuyen.reduce((s, c) => s + c.nhom.reduce((s2, g) => s2 + (nhanThang ? g.gioCong : g.trongSo), 0), 0);
  return {
    quy,
    chuyen: chuyen.map((c) => ({
      idx: c.idx,
      loai_chuyen: c.loai_chuyen,
      nhom: c.nhom.map((g) => {
        const tienNen = tongTrongSo > 0 ? (tienQuy * (nhanThang ? g.gioCong : g.trongSo)) / tongTrongSo : 0;
        const nguoi = g.gio.map((p) => {
          const tienNguoi = nhanThang
            ? (tongTrongSo > 0 ? (tienQuy * p.gio * p.heSo) / tongTrongSo : 0)
            : (g.trongSo > 0 ? (tienNen * p.gio * p.heSo) / g.trongSo : 0);
          return {
            nv: p.nv,
            gioCong: p.gio,
            tien: tienNguoi,
            thungVuotQuyDoi: donGia > 0 ? tienNguoi / donGia : 0,
            ...(p.coHeSoViTri ? { heSoViTri: p.heSo } : {}),
          };
        });
        const tien = nhanThang ? nguoi.reduce((s, p) => s + p.tien, 0) : tienNen;
        return {
          soNhom: g.soNhom,
          soCongNhan: g.gio.length,
          gioCong: g.gioCong,
          heSoChuyen: g.hs.heSoChuyen,
          heSoNhom: g.hs.heSoNhom,
          nhomTuPhieu: g.hs.nhomTuPhieu,
          trongSo: g.trongSo,
          tien,
          tienMoiGio: g.gioCong > 0 ? tien / g.gioCong : 0,
          nguoi,
        };
      }),
    })),
  };
}

/** Khoá gộp một người qua các ngày: id danh mục, chưa gắn danh mục thì theo tên chuẩn hoá. */
export function khoaNguoi(nv: { id_nhan_vien?: string | number | null; ho_ten: string }): string {
  return nv.id_nhan_vien != null && String(nv.id_nhan_vien) !== '' ? `nv:${nv.id_nhan_vien}` : `ten:${khoaTen(nv.ho_ten)}`;
}

export interface NgayThuongVuot {
  ngay: string;
  loai_chuyen: LoaiChuyen;
  soNhom: number;
  gioCong: number;
  thungVuotQuyDoi: number;
  tien: number;
  /** Hệ số đã áp ngày đó; ảnh chụp tháng chốt trước khi có trường này thì không có. */
  heSoChuyen?: number;
  heSoNhom?: number;
  chuyenThuong?: ChuyenSiet;
  hsNs?: number;
  heSoViTri?: number;
  /** Giờ công / giờ TC gốc trên phiếu và tiền lương / TC (chưa làm tròn); ảnh chụp chốt trước 07/12/2026 không có. */
  gioLam?: number;
  gioTc?: number;
  luong?: number;
  tienTc?: number;
}

/** Khoảng hệ số một người được áp trong tháng (bỏ ngày giờ 0 / thiếu hệ số); không còn ngày nào → null. */
export function khoangHeSo(ngay: readonly NgayThuongVuot[], truong: 'heSoChuyen' | 'heSoNhom'): { min: number; max: number } | null {
  const ds = ngay.flatMap((n) => (n.gioCong > 0 && typeof n[truong] === 'number' ? [n[truong] as number] : []));
  return ds.length === 0 ? null : { min: Math.min(...ds), max: Math.max(...ds) };
}

/** Chuỗi hiện ở bản in / Excel: một số khi cả tháng như nhau, «min–max» khi đổi, «—» khi không có. */
export function chuoiKhoangHeSo(ngay: readonly NgayThuongVuot[], truong: 'heSoChuyen' | 'heSoNhom', fmt: (v: number) => string): string {
  const k = khoangHeSo(ngay, truong);
  if (!k) return '—';
  return k.min === k.max ? fmt(k.min) : `${fmt(k.min)}–${fmt(k.max)}`;
}

export interface DongThuongThang {
  khoa: string;
  ho_ten: string;
  id_nhan_vien: string | null;
  /** Vị trí ở ngày gần nhất. */
  vi_tri: string | null;
  /** Các chuyền đã làm, theo thứ tự chuyền. */
  chuyen: LoaiChuyen[];
  soNgay: number;
  gioCong: number;
  thungVuotQuyDoi: number;
  tienTruocKi: number;
  ki: number;
  /** round(tiền trước Ki × Ki). */
  tien: number;
  /** round(Σ lương ngày), round(Σ tiền TC ngày). */
  luong: number;
  tienTc: number;
  /** Lương + tiền TC + thưởng (sau Ki). */
  tongThuNhap: number;
  ngay: NgayThuongVuot[];
}

/** Lương + tiền TC của các ngày (ảnh chụp cũ thiếu khoá → 0), làm tròn đồng. */
export function luongTcTuNgay(ngay: readonly NgayThuongVuot[]): { luong: number; tienTc: number } {
  return {
    luong: Math.round(ngay.reduce((s, n) => s + (n.luong ?? 0), 0)),
    tienTc: Math.round(ngay.reduce((s, n) => s + (n.tienTc ?? 0), 0)),
  };
}

/**
 * Bảng thưởng vượt tháng của một nhà sơ chế: mỗi công nhân một dòng, gộp qua các ngày/chuyền.
 * `heSoLoi` theo khoá người; thiếu = 1. Người có tên trong nhóm nhưng thưởng 0 vẫn có dòng (để thấy đã tính).
 * `caiDat` là một bộ dùng cho cả tháng, hoặc hàm trả cài đặt hiệu lực của từng ngày (mốc «áp dụng từ ngày»).
 * `nhomLuong` (nếu có): người thuộc nhóm QL / NT trong pool thưởng thì lương giờ theo mức riêng của nhóm.
 */
export function tongHopThuongThang(
  phieus: readonly PhieuVuot[],
  kpiTheoNgay: ReadonlyMap<string, KpiSoCheNgay>,
  caiDat: CaiDatThuongVuot | ((ngay: string) => CaiDatThuongVuot),
  viTriLoai: ReadonlySet<string>,
  heSoLoi: Readonly<Record<string, number>> = {},
  nhomLuong?: (viTri: string | null | undefined) => NhomLuong | null
): DongThuongThang[] {
  const theoNguoi = new Map<string, DongThuongThang & { _ngay: Set<string>; _ngayGanNhat: string }>();
  for (const phieu of [...phieus].sort((a, b) => a.ngay.localeCompare(b.ngay))) {
    const cd = typeof caiDat === 'function' ? caiDat(phieu.ngay) : caiDat;
    for (const c of thuongVuotCuaPhieu(phieu, kpiTheoNgay.get(phieu.ngay), cd, viTriLoai).chuyen) {
      for (const g of c.nhom) {
        for (const p of g.nguoi) {
          const khoa = khoaNguoi(p.nv);
          let d = theoNguoi.get(khoa);
          if (!d) {
            d = {
              khoa,
              ho_ten: gonTen(p.nv.ho_ten) ?? p.nv.ho_ten,
              id_nhan_vien: p.nv.id_nhan_vien != null ? String(p.nv.id_nhan_vien) : null,
              vi_tri: p.nv.vi_tri,
              chuyen: [],
              soNgay: 0,
              gioCong: 0,
              thungVuotQuyDoi: 0,
              tienTruocKi: 0,
              ki: 1,
              tien: 0,
              luong: 0,
              tienTc: 0,
              tongThuNhap: 0,
              ngay: [],
              _ngay: new Set(),
              _ngayGanNhat: '',
            };
            theoNguoi.set(khoa, d);
          }
          if (phieu.ngay >= d._ngayGanNhat) {
            d._ngayGanNhat = phieu.ngay;
            d.vi_tri = p.nv.vi_tri;
            d.ho_ten = gonTen(p.nv.ho_ten) ?? d.ho_ten;
          }
          if (p.gioCong > 0) d._ngay.add(phieu.ngay);
          if (!d.chuyen.includes(c.loai_chuyen)) d.chuyen.push(c.loai_chuyen);
          d.gioCong += p.gioCong;
          d.thungVuotQuyDoi += p.thungVuotQuyDoi;
          d.tienTruocKi += p.tien;
          const gioLam = num(p.nv.so_gio_cong);
          const gioTc = num(p.nv.so_gio_tc);
          const mucGio = donGiaGioTheoNhom(cd, nhomLuong?.(p.nv.vi_tri) ?? null);
          d.ngay.push({
            ngay: phieu.ngay,
            loai_chuyen: c.loai_chuyen,
            soNhom: g.soNhom,
            gioCong: p.gioCong,
            thungVuotQuyDoi: p.thungVuotQuyDoi,
            tien: p.tien,
            heSoChuyen: p.hsNs ?? g.heSoChuyen,
            heSoNhom: p.heSoViTri ?? g.heSoNhom,
            ...(p.chuyenThuong ? { chuyenThuong: p.chuyenThuong, hsNs: p.hsNs, heSoViTri: p.heSoViTri } : {}),
            gioLam,
            gioTc,
            luong: gioLam * mucGio.cong,
            tienTc: gioTc * mucGio.tc,
          });
        }
      }
    }
  }
  const thuTu = (l: LoaiChuyen) => (CHUYEN_PRODUCTION_CODES as readonly string[]).indexOf(l);
  const ds = [...theoNguoi.values()]
    .map(({ _ngay, _ngayGanNhat: _bo, ...d }) => {
      const ki = docHeSo(heSoLoi[d.khoa]) ?? 1;
      return { ...d, chuyen: [...d.chuyen].sort((a, b) => thuTu(a) - thuTu(b)), soNgay: _ngay.size, ki };
    })
    .sort((a, b) => thuTu(a.chuyen[0]) - thuTu(b.chuyen[0]) || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
  // Làm tròn cả bảng một lượt để tổng cột Thưởng = quỹ (không lệch vài đồng do làm tròn từng người).
  const dsTien = lamTronGiuTong(ds.map((d) => d.tienTruocKi * d.ki));
  return ds.map((d, i) => {
    const tien = dsTien[i];
    const { luong, tienTc } = luongTcTuNgay(d.ngay);
    return { ...d, tien, luong, tienTc, tongThuNhap: luong + tienTc + tien };
  });
}

export interface DongLuongQlNt {
  khoa: string;
  ho_ten: string;
  id_nhan_vien: string | null;
  /** Vị trí / nhóm lương ở ngày gần nhất. */
  vi_tri: string | null;
  nhomLuong: NhomLuong;
  soNgay: number;
  gioLam: number;
  gioTc: number;
  /** Đã làm tròn đồng. */
  luong: number;
  tienTc: number;
  tong: number;
}

/**
 * Lương theo giờ của quản lý / nhóm trưởng KHÔNG có dòng ở bảng thưởng (`khoaDaCo`): duyệt 5 chuyền sản xuất
 * (bỏ V, Ngoài lô), người có tên và vị trí thuộc nhóm lương QL / NT; lương = giờ × mức của nhóm theo mốc của ngày đó.
 */
export function luongQlNtThang(
  phieus: readonly PhieuVuot[],
  caiDat: CaiDatThuongVuot | ((ngay: string) => CaiDatThuongVuot),
  nhomLuong: (viTri: string | null | undefined) => NhomLuong | null,
  khoaDaCo: ReadonlySet<string>
): DongLuongQlNt[] {
  type Tam = Omit<DongLuongQlNt, 'tong'> & { _ngay: Set<string>; _ngayGanNhat: string };
  const theoNguoi = new Map<string, Tam>();
  for (const phieu of [...phieus].sort((a, b) => a.ngay.localeCompare(b.ngay))) {
    const cd = typeof caiDat === 'function' ? caiDat(phieu.ngay) : caiDat;
    for (const ct of phieu.chi_tiet ?? []) {
      if (!(CHUYEN_PRODUCTION_CODES as readonly string[]).includes(ct.loai_chuyen)) continue;
      for (const nv of ct.nhan_vien ?? []) {
        const ten = gonTen(nv.ho_ten);
        const nhom = nhomLuong(nv.vi_tri);
        if (ten == null || nhom == null) continue;
        const khoa = khoaNguoi(nv);
        if (khoaDaCo.has(khoa)) continue;
        let d = theoNguoi.get(khoa);
        if (!d) {
          d = {
            khoa,
            ho_ten: ten,
            id_nhan_vien: nv.id_nhan_vien != null ? String(nv.id_nhan_vien) : null,
            vi_tri: nv.vi_tri,
            nhomLuong: nhom,
            soNgay: 0,
            gioLam: 0,
            gioTc: 0,
            luong: 0,
            tienTc: 0,
            _ngay: new Set(),
            _ngayGanNhat: '',
          };
          theoNguoi.set(khoa, d);
        }
        if (phieu.ngay >= d._ngayGanNhat) {
          d._ngayGanNhat = phieu.ngay;
          d.ho_ten = ten;
          d.vi_tri = nv.vi_tri;
          d.nhomLuong = nhom;
        }
        const gioLam = num(nv.so_gio_cong);
        const gioTc = num(nv.so_gio_tc);
        if (gioLam + gioTc > 0) d._ngay.add(phieu.ngay);
        const muc = donGiaGioTheoNhom(cd, nhom);
        d.gioLam += gioLam;
        d.gioTc += gioTc;
        d.luong += gioLam * muc.cong;
        d.tienTc += gioTc * muc.tc;
      }
    }
  }
  const thuTuNhom = (n: NhomLuong) => NHOM_LUONG.indexOf(n);
  return [...theoNguoi.values()]
    .map(({ _ngay, _ngayGanNhat: _bo, ...d }) => {
      const luong = Math.round(d.luong);
      const tienTc = Math.round(d.tienTc);
      return { ...d, soNgay: _ngay.size, luong, tienTc, tong: luong + tienTc };
    })
    .sort((a, b) => thuTuNhom(a.nhomLuong) - thuTuNhom(b.nhomLuong) || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
}

/** Sai số dấu phẩy động bỏ qua khi lấy phần nguyên (7000 tính ra 6999,9999999 vẫn là 7000). */
const EPS_LAM_TRON = 1e-6;

/**
 * Làm tròn từng số về đồng mà tổng vẫn = round(tổng gốc) — phân bổ phần dư lớn nhất:
 * lấy phần nguyên từng số, phần thiếu chia 1đ lần lượt cho số có phần lẻ lớn nhất (bằng nhau thì số đứng trước).
 */
export function lamTronGiuTong(vals: readonly number[]): number[] {
  const nguyen = vals.map((v) => Math.floor(v + EPS_LAM_TRON));
  const le = vals.map((v, i) => Math.max(0, v - nguyen[i]));
  let thieu = Math.round(vals.reduce((s, v) => s + v, 0)) - nguyen.reduce((s, v) => s + v, 0);
  const thuTu = le.map((_, i) => i).sort((a, b) => le[b] - le[a] || a - b);
  for (const i of thuTu) {
    if (thieu <= 0) break;
    nguyen[i] += 1;
    thieu -= 1;
  }
  return nguyen;
}

export interface DongThuongNgay {
  khoa: string;
  ho_ten: string;
  vi_tri: string | null;
  /** Chuyền · nhóm đã làm trong ngày (thường 1). */
  viec: { loai_chuyen: LoaiChuyen; soNhom: number }[];
  gioLam: number;
  gioTc: number;
  gioCong: number;
  thungVuotQuyDoi: number;
  /** Đã làm tròn đồng. Thưởng là tiền trước Ki (Ki chỉ áp cuối tháng). */
  luong: number;
  tienTc: number;
  thuong: number;
  tong: number;
}

/**
 * Bảng một ngày từ bảng tháng: mỗi công nhân có làm ngày đó (giờ > 0 hoặc có thưởng) một dòng, giữ thứ tự bảng tháng.
 * Ảnh chụp cũ không có giờ gốc → giờ công lấy theo giờ tính thưởng, giờ TC 0.
 */
export function bangThuongNgay(ds: readonly DongThuongThang[], ngay: string): DongThuongNgay[] {
  const dong = ds.flatMap((d) => {
    const cacNgay = d.ngay.filter((n) => n.ngay === ngay);
    if (cacNgay.length === 0) return [];
    const cong = (f: (n: NgayThuongVuot) => number) => cacNgay.reduce((s, n) => s + f(n), 0);
    const gioLam = cong((n) => n.gioLam ?? n.gioCong);
    const gioTc = cong((n) => n.gioTc ?? 0);
    const thuongTho = cong((n) => n.tien);
    if (gioLam + gioTc <= 0 && thuongTho <= 0) return [];
    const { luong, tienTc } = luongTcTuNgay(cacNgay);
    return [
      {
        khoa: d.khoa,
        ho_ten: d.ho_ten,
        vi_tri: d.vi_tri,
        viec: cacNgay.map((n) => ({ loai_chuyen: n.loai_chuyen, soNhom: n.soNhom })),
        gioLam,
        gioTc,
        gioCong: cong((n) => n.gioCong),
        thungVuotQuyDoi: cong((n) => n.thungVuotQuyDoi),
        luong,
        tienTc,
        thuongTho,
      },
    ];
  });
  // Làm tròn trên cả danh sách người của ngày → tổng cột Thưởng = quỹ ngày.
  const dsThuong = lamTronGiuTong(dong.map((d) => d.thuongTho));
  return dong.map(({ thuongTho: _bo, ...d }, i) => {
    const thuong = dsThuong[i];
    return { ...d, thuong, tong: d.luong + d.tienTc + thuong };
  });
}

/** Tổng của bảng ngày. */
export function tongBangNgay(ds: readonly DongThuongNgay[]) {
  return ds.reduce(
    (s, d) => ({
      gioLam: s.gioLam + d.gioLam,
      gioTc: s.gioTc + d.gioTc,
      gio: s.gio + d.gioCong,
      thung: s.thung + d.thungVuotQuyDoi,
      luong: s.luong + d.luong,
      tienTc: s.tienTc + d.tienTc,
      thuong: s.thuong + d.thuong,
      tong: s.tong + d.tong,
    }),
    { gioLam: 0, gioTc: 0, gio: 0, thung: 0, luong: 0, tienTc: 0, thuong: 0, tong: 0 }
  );
}

/** Các ngày trong tháng có dữ liệu (tăng dần) — gợi ý cho ô chọn ngày. */
export function cacNgayCoDuLieu(ds: readonly DongThuongThang[]): string[] {
  return [...new Set(ds.flatMap((d) => d.ngay.map((n) => n.ngay)))].sort();
}

/** Tra nhanh kết quả vượt theo chuyền → số nhóm (bảng tổng hợp nhóm của bản in / Excel; phiếu đã lưu mỗi chuyền một dòng). */
export function vuotTheoChuyenNhom(ds: readonly ChuyenThuongVuot[]): Map<LoaiChuyen, Map<number, NhomThuongVuot>> {
  return new Map(ds.map((c) => [c.loai_chuyen, new Map(c.nhom.map((g) => [g.soNhom, g]))]));
}

export interface DongThuongVuotPhieu {
  ho_ten: string;
  loai_chuyen: LoaiChuyen;
  soNhom: number;
  gioCong: number;
  /** Đã làm tròn đồng. */
  tien: number;
}

/** Công nhân có thưởng vượt (> 0) trong một phiếu, theo thứ tự chuyền → nhóm → danh sách. */
export function dsThuongVuotPhieu(ds: readonly ChuyenThuongVuot[]): DongThuongVuotPhieu[] {
  return ds.flatMap((c) =>
    c.nhom.flatMap((g) =>
      g.nguoi
        .map((p) => ({ ho_ten: p.nv.ho_ten, loai_chuyen: c.loai_chuyen, soNhom: g.soNhom, gioCong: p.gioCong, tien: Math.round(p.tien) }))
        .filter((p) => p.tien > 0)
    )
  );
}
