import type { KeHoachDayKey, ThuHoachDaySuffix } from './types';
import { THU_HOACH_DAY_SUFFIXES } from './types';
import { TRANG_THAI } from '../../../../lib/constants';
import { mocTheoNgay, tinhNsKyVong, type HeSoKyVong, type MocKyVong } from './ke-hoach-nhan-su-cai-dat';
import { sumTongCongQuyDoiPhieu, type FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';

const MOT_NGAY = 86_400_000;

/** `?ngay=` trên URL có phải ngày yyyy-mm-dd có thật không. */
export function laNgayYmdHopLe(v: string | null | undefined): v is string {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function homNayYmd(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export function addCalendarDaysIso(isoDate: string, deltaDays: number): string {
  const raw = isoDate.slice(0, 10);
  const [y, m, d] = raw.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return raw;
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Các cột nhân sự nhập tay của bảng Kế hoạch nhân sự sơ chế (DB: integer >= 0). */
export const KE_HOACH_NHAN_SU_TRUONG_SO = [
  'tong_nhan_su',
  'ns_dk_lam_viec',
  'ns_ky_vong_sc',
  'ns_dam_bao_so_che',
  'ns_kho',
  'ns_can_bo_sung',
  'ns_du',
  'tang_cuong_nsc',
  'tang_cuong_lo',
] as const;
export type KeHoachNhanSuTruongSo = (typeof KE_HOACH_NHAN_SU_TRUONG_SO)[number];

/** Ai nhập / ai chốt dòng này (DB tự ghi, app chỉ đọc — migration 158). */
export interface DauVetNhap {
  /** Giữ nguyên chuỗi DB trả (đủ micro giây): RPC chốt đối chiếu để chặn chốt số cũ. */
  tg_nhap?: string | null;
  nguoi_nhap?: string | null;
  tg_chot?: string | null;
  nguoi_chot?: string | null;
}

/** Một dòng nhập tay đã lưu / sẽ lưu (khoá tự nhiên: ngày + chi nhánh). */
export interface KeHoachNhanSuNhap extends DauVetNhap {
  id_chi_nhanh: string;
  ten_chi_nhanh: string | null;
  tong_nhan_su: number;
  ns_dk_lam_viec: number;
  ns_ky_vong_sc: number;
  ns_dam_bao_so_che: number;
  ns_kho: number;
  ns_can_bo_sung: number;
  ns_du: number;
  tang_cuong_nsc: number;
  tang_cuong_lo: number;
  ghi_chu: string | null;
}

/** Một nhà sơ chế để dựng dòng bảng (lấy từ danh mục chi nhánh). */
export interface NhaSoCheNguon {
  id: string;
  ten: string;
}

/** Farm/chi nhánh đầy đủ hơn để lọc nhà sơ chế theo cờ và phạm vi xem. */
export interface FarmSoCheNguon extends NhaSoCheNguon {
  co_so_che: boolean;
  trang_thai: string;
}

export interface LocNhaSoCheOptions {
  viewAll: boolean;
  allowedIds: readonly string[];
  /** Id farm người dùng bỏ chọn (ẩn khỏi bảng, lưu ở máy). */
  anIds: Iterable<string>;
}

/**
 * Lọc farm thành danh sách nhà sơ chế của tab Kế hoạch nhân sự:
 * đang dùng, có sơ chế, trong phạm vi được xem và không bị bỏ chọn.
 */
export function locNhaSoChe(
  farms: readonly FarmSoCheNguon[],
  { viewAll, allowedIds, anIds }: LocNhaSoCheOptions
): NhaSoCheNguon[] {
  const allowed = new Set(allowedIds.map(String));
  const hidden = new Set(anIds);
  return farms
    .filter(
      (f) =>
        f.trang_thai === TRANG_THAI.DANG_DUNG &&
        f.co_so_che &&
        (viewAll || allowed.has(String(f.id))) &&
        !hidden.has(String(f.id))
    )
    .map((f) => ({ id: String(f.id), ten: f.ten }));
}

/** Đọc danh sách id farm bị bỏ chọn từ localStorage; dữ liệu hỏng thì coi như chưa bỏ chọn. */
export function docFarmAn(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const ids = parsed.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim());
    return [...new Set(ids)];
  } catch {
    return [];
  }
}

/** Dòng Thu hoạch tuần rút gọn để cộng kế hoạch đúng ngày (các cột ke_hoach_t2…cn). */
export type DongKeHoachTuan = {
  id_chi_nhanh?: string | number | null;
} & Partial<Record<KeHoachDayKey, string | number | null>>;

/** Dự thu (kế hoạch) của một nhà sơ chế trong ngày. */
export interface DongDuThuNgay {
  id_chi_nhanh: string;
  du_thu: number;
}

/** Dữ liệu Báo cáo sơ chế một ngày: header + chi tiết chỉ tiêu + KPI/thưởng. */
export interface BcscNgayNguon {
  id_chi_nhanh?: string | number | null;
  ct?: { ma_chi_tieu: string; gia_tri: string | number | null }[] | null;
  kpi?: { ten_hang_muc: string | null; thuc_te: string | null }[] | null;
}

export interface SoLieuBcscTheoChiNhanh {
  id_chi_nhanh: string;
  ton_dau_ngay: number | null;
  sl_thu_thuc_te: number | null;
  nang_suat_sc: number | null;
}

/** Phiếu Báo cáo nhân công rút gọn, đủ để tính Công QĐ. */
export type PhieuCongNgay = Pick<FarmBaoCaoNhanCong, 'id_chi_nhanh' | 'chi_tiet'>;

/** Nhân sự thực tế đi làm của một nhà sơ chế trong ngày = Công QĐ trên Báo cáo nhân công. */
export interface NsThucTeNgay {
  id_chi_nhanh: string;
  ns_thuc_te: number;
}

export interface KeHoachNhanSuDong extends DauVetNhap {
  id_chi_nhanh: string;
  ten_nha_so_che: string;
  /** Tồn đầu ngày — Báo cáo sơ chế cùng ngày (chỉ tiêu sl_buong_ton_dau_ngay). */
  ton_dau_ngay: number | null;
  /** Dự thu — kế hoạch đúng ngày trên phiếu Thu hoạch tuần. */
  du_thu: number | null;
  /** SL thu thực tế — Tổng thu hoạch trên Báo cáo sơ chế cùng ngày. */
  sl_thu_thuc_te: number | null;
  /** Chênh lệch TH = SL thu thực tế − Dự thu. */
  chenh_lech_th: number | null;
  /** NS thực tế đi làm — Công QĐ trên Báo cáo nhân công cùng ngày; chưa có phiếu → null. */
  ns_thuc_te: number | null;
  /** Năng suất sơ chế thực tế trên Báo cáo sơ chế (thùng / giờ công). */
  nang_suat_sc: number | null;
  tong_nhan_su: number;
  ns_dk_lam_viec: number;
  ns_ky_vong_sc: number;
  ns_dam_bao_so_che: number;
  ns_kho: number;
  ns_can_bo_sung: number;
  ns_du: number;
  tang_cuong_nsc: number;
  tang_cuong_lo: number;
  ghi_chu: string;
  /** Có = NS kỳ vọng SC tự tính theo công thức này, không gõ tay. Dòng đã chốt không có: giữ số lúc chốt. */
  he_so_ky_vong?: HeSoKyVong | null;
}

export interface KeHoachNhanSuTong {
  ton_dau_ngay: number | null;
  du_thu: number | null;
  sl_thu_thuc_te: number | null;
  chenh_lech_th: number | null;
  ns_thuc_te: number | null;
  tong_nhan_su: number;
  ns_dk_lam_viec: number;
  ns_ky_vong_sc: number;
  ns_dam_bao_so_che: number;
  ns_kho: number;
  ns_can_bo_sung: number;
  ns_du: number;
  tang_cuong_nsc: number;
  tang_cuong_lo: number;
}

/**
 * Ngày yyyy-mm-dd → (năm ISO, tuần ISO, thứ trong tuần) khớp cột ke_hoach_t2…cn của Thu hoạch.
 * Nghịch đảo của `ngayCuaThu` trong `ngay-thu-hoach.ts`.
 */
export function tuanIsoCuaNgay(ngay: string): { nam: number; tuan: number; thu: ThuHoachDaySuffix } {
  const [y, m, d] = ngay.slice(0, 10).split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  if (!Number.isFinite(ms)) throw new Error('Ngày không hợp lệ');
  const date = new Date(ms);
  const day = date.getUTCDay() || 7;
  const thu = THU_HOACH_DAY_SUFFIXES[day - 1];
  const thu5 = new Date(ms + (4 - day) * MOT_NGAY);
  const nam = thu5.getUTCFullYear();
  const ngay4Thang1 = Date.UTC(nam, 0, 4);
  const thu2Tuan1 = ngay4Thang1 - ((new Date(ngay4Thang1).getUTCDay() + 6) % 7) * MOT_NGAY;
  const tuan = Math.floor((ms - thu2Tuan1) / (7 * MOT_NGAY)) + 1;
  return { nam, tuan, thu };
}

/**
 * Cộng kế hoạch của đúng thứ `thu` theo chi nhánh. Chi nhánh đã có phiếu tuần thì có mặt trong
 * kết quả (kể cả kế hoạch ngày = 0); chưa có phiếu thì không có trong map → hiện «—».
 */
export function gopDuThuNgay(rows: readonly DongKeHoachTuan[], thu: ThuHoachDaySuffix): DongDuThuNgay[] {
  const cot: KeHoachDayKey = `ke_hoach_${thu}`;
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.id_chi_nhanh == null || row.id_chi_nhanh === '') continue;
    const id = String(row.id_chi_nhanh);
    const n = Number(row[cot] ?? 0);
    map.set(id, (map.get(id) ?? 0) + (Number.isFinite(n) ? n : 0));
  }
  return [...map].map(([id_chi_nhanh, du_thu]) => ({ id_chi_nhanh, du_thu }));
}

function soHoacNull(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : null;
}

/** Đọc số từ ô KPI dạng text (chấp nhận «4.2848» hoặc «4,2848»). */
export function docSoKpi(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function laDongNangSuat(ten: string | null | undefined): boolean {
  const s = (ten ?? '').trim().toLowerCase();
  return s.includes('năng suất sơ chế') || s.includes('năng suất');
}

/** Tách tồn đầu ngày, tổng thu hoạch, năng suất sơ chế từ các phiếu Báo cáo sơ chế cùng ngày. */
export function tachSoLieuBcscTheoChiNhanh(rows: readonly BcscNgayNguon[]): SoLieuBcscTheoChiNhanh[] {
  const map = new Map<string, SoLieuBcscTheoChiNhanh>();
  for (const row of rows) {
    if (row.id_chi_nhanh == null || row.id_chi_nhanh === '') continue;
    const id = String(row.id_chi_nhanh);
    const ct = row.ct ?? [];
    const tonDau = soHoacNull(ct.find((c) => c.ma_chi_tieu === 'sl_buong_ton_dau_ngay')?.gia_tri);
    const thuHoat = soHoacNull(ct.find((c) => c.ma_chi_tieu === 'tong_buong_thu_hoach')?.gia_tri);
    const kpi = (row.kpi ?? []).find((k) => laDongNangSuat(k.ten_hang_muc));
    map.set(id, {
      id_chi_nhanh: id,
      ton_dau_ngay: tonDau,
      sl_thu_thuc_te: thuHoat,
      nang_suat_sc: docSoKpi(kpi?.thuc_te),
    });
  }
  return [...map.values()];
}

/** Công QĐ theo chi nhánh, đúng số in trên phiếu Báo cáo nhân công (nửa ngày = 0,5; bỏ ngoại lệ). */
export function gopNsThucTeNgay(phieu: readonly PhieuCongNgay[]): NsThucTeNgay[] {
  const map = new Map<string, number>();
  for (const p of phieu) {
    if (p.id_chi_nhanh == null || p.id_chi_nhanh === '') continue;
    const id = String(p.id_chi_nhanh);
    map.set(id, (map.get(id) ?? 0) + sumTongCongQuyDoiPhieu(p as FarmBaoCaoNhanCong));
  }
  return [...map].map(([id_chi_nhanh, ns_thuc_te]) => ({ id_chi_nhanh, ns_thuc_te }));
}

export function chuanHoaSoNhanSu(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

/** NS dư = NS ĐK làm việc − NS đảm bảo SC − NS kho (không âm, khớp CHECK ns_du >= 0). */
export function tinhNsDu(nsDkLamViec: number, nsDamBaoSoChe: number, nsKho: number): number {
  return Math.max(
    0,
    chuanHoaSoNhanSu(nsDkLamViec) - chuanHoaSoNhanSu(nsDamBaoSoChe) - chuanHoaSoNhanSu(nsKho)
  );
}

/** Đọc kết quả RPC `fn_bcsc_ton_dau_ngay`: tồn cuối phiếu liền trước, null khi chưa có phiếu trước. */
export function docTonDauPhieuTruoc(data: unknown): number | null {
  const dong = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null | undefined;
  const n = Number(dong?.ton_dau);
  return dong?.co_phieu_truoc === true && Number.isFinite(n) ? n : null;
}

/** Tồn đầu ngày của chi nhánh chưa có Báo cáo sơ chế cùng ngày, lấy từ tồn cuối phiếu liền trước. */
export interface TonDauPhieuTruoc {
  id_chi_nhanh: string;
  ton_dau: number;
}

/**
 * Ghép tồn đầu ngày: ưu tiên Báo cáo sơ chế cùng ngày; chi nhánh chưa lập báo cáo hôm nay thì
 * lấy tồn cuối phiếu liền trước (cùng chuỗi với `fn_bcsc_ton_dau_ngay`) để thấy tồn mang sang.
 */
export function gopTonDauTuPhieuTruoc(
  bcsc: readonly SoLieuBcscTheoChiNhanh[],
  truoc: readonly TonDauPhieuTruoc[]
): SoLieuBcscTheoChiNhanh[] {
  const truocMap = new Map(truoc.map((t) => [String(t.id_chi_nhanh), t.ton_dau]));
  const ketQua = bcsc.map((r) => {
    if (r.ton_dau_ngay != null) return r;
    const td = truocMap.get(r.id_chi_nhanh);
    return td == null ? r : { ...r, ton_dau_ngay: td };
  });
  const co = new Set(ketQua.map((r) => r.id_chi_nhanh));
  for (const t of truoc) {
    const id = String(t.id_chi_nhanh);
    if (co.has(id)) continue;
    co.add(id);
    ketQua.push({ id_chi_nhanh: id, ton_dau_ngay: t.ton_dau, sl_thu_thuc_te: null, nang_suat_sc: null });
  }
  return ketQua;
}

export function chuanHoaGhiChuNhap(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/** Dựng bảng một ngày: dòng theo danh sách nhà sơ chế; cột nguồn tự lấy, cột nhân sự lấy từ dữ liệu đã nhập. */
export function dungBangKeHoachNhanSu(
  nhaSoChe: readonly NhaSoCheNguon[],
  duThu: readonly DongDuThuNgay[],
  bcsc: readonly SoLieuBcscTheoChiNhanh[],
  nhap: readonly KeHoachNhanSuNhap[],
  nsThucTe: readonly NsThucTeNgay[],
  kyVong?: { ngay: string; mocs: readonly MocKyVong[] }
): KeHoachNhanSuDong[] {
  const duThuMap = new Map(duThu.map((r) => [r.id_chi_nhanh, r.du_thu]));
  const bcscMap = new Map(bcsc.map((r) => [r.id_chi_nhanh, r]));
  const nsThucTeMap = new Map(nsThucTe.map((r) => [r.id_chi_nhanh, r.ns_thuc_te]));
  const nhapMap = new Map(nhap.map((r) => [r.id_chi_nhanh, r]));

  return nhaSoChe.map((nsc) => {
    const id = String(nsc.id);
    const dt = duThuMap.get(id) ?? null;
    const bc = bcscMap.get(id);
    const tt = bc?.sl_thu_thuc_te ?? null;
    const n = nhapMap.get(id);
    const nsDk = chuanHoaSoNhanSu(n?.ns_dk_lam_viec);
    const nsDamBao = chuanHoaSoNhanSu(n?.ns_dam_bao_so_che);
    const nsKho = chuanHoaSoNhanSu(n?.ns_kho);
    const heSo = kyVong && !n?.tg_chot ? mocTheoNgay(kyVong.mocs, id, kyVong.ngay) : null;
    return {
      id_chi_nhanh: id,
      ten_nha_so_che: nsc.ten,
      ton_dau_ngay: bc?.ton_dau_ngay ?? null,
      du_thu: dt,
      sl_thu_thuc_te: tt,
      chenh_lech_th: dt != null && tt != null ? tt - dt : null,
      ns_thuc_te: nsThucTeMap.get(id) ?? null,
      nang_suat_sc: bc?.nang_suat_sc ?? null,
      tong_nhan_su: chuanHoaSoNhanSu(n?.tong_nhan_su),
      ns_dk_lam_viec: nsDk,
      ns_ky_vong_sc: heSo ? tinhNsKyVong(dt, heSo) : chuanHoaSoNhanSu(n?.ns_ky_vong_sc),
      he_so_ky_vong: heSo,
      ns_dam_bao_so_che: nsDamBao,
      ns_kho: nsKho,
      ns_can_bo_sung: chuanHoaSoNhanSu(n?.ns_can_bo_sung),
      ns_du: tinhNsDu(nsDk, nsDamBao, nsKho),
      tang_cuong_nsc: chuanHoaSoNhanSu(n?.tang_cuong_nsc),
      tang_cuong_lo: chuanHoaSoNhanSu(n?.tang_cuong_lo),
      ghi_chu: n?.ghi_chu ?? '',
      tg_nhap: n?.tg_nhap ?? null,
      nguoi_nhap: n?.nguoi_nhap ?? null,
      tg_chot: n?.tg_chot ?? null,
      nguoi_chot: n?.nguoi_chot ?? null,
    };
  });
}

function congCoTheGiaTri(vals: readonly (number | null)[]): number | null {
  const so = vals.filter((v): v is number => v != null);
  return so.length > 0 ? so.reduce((s, v) => s + v, 0) : null;
}

export function tinhTongKeHoachNhanSu(rows: readonly KeHoachNhanSuDong[]): KeHoachNhanSuTong {
  const cong = (key: KeHoachNhanSuTruongSo) => rows.reduce((s, r) => s + r[key], 0);
  return {
    ton_dau_ngay: congCoTheGiaTri(rows.map((r) => r.ton_dau_ngay)),
    du_thu: congCoTheGiaTri(rows.map((r) => r.du_thu)),
    sl_thu_thuc_te: congCoTheGiaTri(rows.map((r) => r.sl_thu_thuc_te)),
    chenh_lech_th: congCoTheGiaTri(rows.map((r) => r.chenh_lech_th)),
    ns_thuc_te: congCoTheGiaTri(rows.map((r) => r.ns_thuc_te)),
    tong_nhan_su: cong('tong_nhan_su'),
    ns_dk_lam_viec: cong('ns_dk_lam_viec'),
    ns_ky_vong_sc: cong('ns_ky_vong_sc'),
    ns_dam_bao_so_che: cong('ns_dam_bao_so_che'),
    ns_kho: cong('ns_kho'),
    ns_can_bo_sung: cong('ns_can_bo_sung'),
    ns_du: cong('ns_du'),
    tang_cuong_nsc: cong('tang_cuong_nsc'),
    tang_cuong_lo: cong('tang_cuong_lo'),
  };
}

export function dongNhapTuBang(dong: KeHoachNhanSuDong): KeHoachNhanSuNhap {
  const ghiChu = chuanHoaGhiChuNhap(dong.ghi_chu);
  return {
    id_chi_nhanh: dong.id_chi_nhanh,
    ten_chi_nhanh: dong.ten_nha_so_che,
    tong_nhan_su: chuanHoaSoNhanSu(dong.tong_nhan_su),
    ns_dk_lam_viec: chuanHoaSoNhanSu(dong.ns_dk_lam_viec),
    ns_ky_vong_sc: chuanHoaSoNhanSu(dong.ns_ky_vong_sc),
    ns_dam_bao_so_che: chuanHoaSoNhanSu(dong.ns_dam_bao_so_che),
    ns_kho: chuanHoaSoNhanSu(dong.ns_kho),
    ns_can_bo_sung: chuanHoaSoNhanSu(dong.ns_can_bo_sung),
    ns_du: tinhNsDu(dong.ns_dk_lam_viec, dong.ns_dam_bao_so_che, dong.ns_kho),
    tang_cuong_nsc: chuanHoaSoNhanSu(dong.tang_cuong_nsc),
    tang_cuong_lo: chuanHoaSoNhanSu(dong.tang_cuong_lo),
    ghi_chu: ghiChu || null,
  };
}

function laDongNhapRong(dong: KeHoachNhanSuNhap): boolean {
  return (
    KE_HOACH_NHAN_SU_TRUONG_SO.every((k) => chuanHoaSoNhanSu(dong[k]) === 0) &&
    chuanHoaGhiChuNhap(dong.ghi_chu) === ''
  );
}

function haiDongNhapKhac(a: KeHoachNhanSuNhap, b: KeHoachNhanSuNhap): boolean {
  return (
    KE_HOACH_NHAN_SU_TRUONG_SO.some(
      (k) => chuanHoaSoNhanSu(a[k]) !== chuanHoaSoNhanSu(b[k])
    ) || chuanHoaGhiChuNhap(a.ghi_chu) !== chuanHoaGhiChuNhap(b.ghi_chu)
  );
}

/**
 * Chỉ trả các dòng nhập tay đã đổi so với bản gốc (hoặc bản gốc chưa có mà người dùng đã nhập).
 * Không gửi dòng chưa từng nhập để ngày mới không sinh loạt dòng 0 vô ích.
 */
export function locDongNhapThayDoi(
  draft: readonly KeHoachNhanSuDong[],
  goc: readonly KeHoachNhanSuNhap[]
): KeHoachNhanSuNhap[] {
  const gocMap = new Map(goc.map((r) => [String(r.id_chi_nhanh), r]));
  const out: KeHoachNhanSuNhap[] = [];
  for (const dong of draft) {
    if (dong.tg_chot) continue;
    const moi = dongNhapTuBang(dong);
    const cu = gocMap.get(String(dong.id_chi_nhanh));
    // NS kỳ vọng tự tính và NS dư (theo các ô nhập) không phải số farm gõ: riêng chúng đổi thì
    // không coi là có thay đổi; sửa ô khác thì lưu kèm số tự tính mới.
    const soSanh = {
      ...moi,
      ns_du: cu?.ns_du ?? 0,
      ...(dong.he_so_ky_vong ? { ns_ky_vong_sc: cu?.ns_ky_vong_sc ?? 0 } : null),
    };
    if (cu) {
      if (haiDongNhapKhac(soSanh, cu)) out.push(moi);
    } else if (!laDongNhapRong(soSanh)) {
      out.push(moi);
    }
  }
  return out;
}

export type TrangThaiDong = 'chua_nhap' | 'da_nhap' | 'da_chot';

export function trangThaiDong(d: DauVetNhap): TrangThaiDong {
  if (d.tg_chot) return 'da_chot';
  return d.tg_nhap ? 'da_nhap' : 'chua_nhap';
}

export type ONhap = Partial<Pick<KeHoachNhanSuDong, KeHoachNhanSuTruongSo | 'ghi_chu'>>;
/** Các ô đang sửa chưa lưu, theo id chi nhánh. */
export type BanNhap = Readonly<Record<string, ONhap>>;

/**
 * Ghi một ô vào bản nháp. Ô trở về đúng số đã lưu thì bỏ khỏi nháp: NumberInput gọi onChange cả khi
 * chỉ bấm vào rồi rời ô, giữ lại sẽ đè số farm vừa nhập từ máy khác.
 */
export function suaBanNhap(ban: BanNhap, daLuu: KeHoachNhanSuDong, patch: ONhap): BanNhap {
  const id = daLuu.id_chi_nhanh;
  const o = Object.fromEntries(
    Object.entries({ ...ban[id], ...patch }).filter(([k, v]) => daLuu[k as keyof ONhap] !== v)
  ) as ONhap;
  const next = { ...ban };
  if (Object.keys(o).length > 0) next[id] = o;
  else delete next[id];
  return next;
}

/** Đặt các ô đang sửa lên số mới nhất từ server; dòng đã chốt bỏ qua phần nháp. */
export function ghepBanNhap(rows: readonly KeHoachNhanSuDong[], ban: BanNhap): KeHoachNhanSuDong[] {
  return rows.map((d) => {
    const o = ban[d.id_chi_nhanh];
    if (!o || d.tg_chot) return d;
    // Công thức vừa được cài trong lúc đang gõ tay: số tự tính thắng.
    const gop = { ...d, ...o, ...(d.he_so_ky_vong ? { ns_ky_vong_sc: d.ns_ky_vong_sc } : null) };
    return { ...gop, ns_du: tinhNsDu(gop.ns_dk_lam_viec, gop.ns_dam_bao_so_che, gop.ns_kho) };
  });
}
