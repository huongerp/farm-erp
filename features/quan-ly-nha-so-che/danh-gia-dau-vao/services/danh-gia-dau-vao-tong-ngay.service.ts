/**
 * Tổng theo ngày của phiếu Đánh giá đầu vào (cộng MỌI chuyến trong ngày — migration 057):
 * - `fn_dgdv_tong_ngay`: tổng thu + KSC của một ngày + chi nhánh. Báo cáo sơ chế và Dự báo SL đóng
 *   thùng dùng để hiện ô khoá — DB ghi đè đúng số này bằng trigger.
 * - View `v_fp_farm_dgdv_tong_ngay_day`: ngày × chi nhánh × lô × dây (dòng `id_mau_1` null = đứt dây).
 * - View `v_fp_farm_dgdv_tong_chuyen`: tổng từng chuyến (1 dòng / phiếu).
 */
import { db, fetchAllRows, throwDbError } from '../../../../lib/db';
import type { DgdvLoiNgayRow } from '../core/nhom-loi';
import { tachBuilder, type PgFilterable } from '../../../../lib/postgrest-search';

export interface DgdvTongNgay {
  /** Σ số lượng các dây + Σ đứt dây. */
  tong_thu: number;
  /** Σ số lượng lỗi (không sơ chế). */
  ksc: number;
}

const RPC_TONG_NGAY = 'fn_dgdv_tong_ngay';
const VIEW_TONG_NGAY_DAY = 'v_fp_farm_dgdv_tong_ngay_day';
const VIEW_TONG_CHUYEN = 'v_fp_farm_dgdv_tong_chuyen';
const VIEW_THANG_DAY = 'v_fp_farm_dgdv_thang_day';

/** Id chi nhánh hợp lệ cho RPC (bigint dương), không hợp lệ → null. */
export function idChiNhanhChoRpc(idChiNhanh: string | number | null | undefined): number | null {
  if (idChiNhanh == null || String(idChiNhanh).trim() === '') return null;
  const n = Number(idChiNhanh);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Số không âm từ giá trị PostgREST (bigint có thể là chuỗi); rác / âm → 0. */
const soKhongAm = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** RPC trả TABLE → PostgREST trả mảng 1 dòng; bigint có thể về dạng chuỗi. Không có dòng = 0. */
export function docDgdvTongNgay(data: unknown): DgdvTongNgay {
  const dong = Array.isArray(data) ? data[0] : data;
  const o = dong && typeof dong === 'object' ? (dong as Record<string, unknown>) : {};
  return { tong_thu: soKhongAm(o.tong_thu), ksc: soKhongAm(o.ksc) };
}

export async function getDgdvTongNgayDb(ngay: string, idChiNhanh: number): Promise<DgdvTongNgay> {
  const { data, error } = await db.rpc(RPC_TONG_NGAY, { p_ngay: ngay, p_id_chi_nhanh: idChiNhanh });
  if (error) throwDbError(error);
  return docDgdvTongNgay(data);
}

/**
 * Ngày + chi nhánh đã có phiếu Đánh giá đầu vào chưa (RPC `fn_dgdv_co_phieu_ngay`, migration 101).
 * Chưa có → Báo cáo sơ chế cho nhập tay thu hoạch / KSC (DB không ghi đè).
 */
export async function getDgdvCoPhieuNgayDb(ngay: string, idChiNhanh: number): Promise<boolean> {
  const { data, error } = await db.rpc('fn_dgdv_co_phieu_ngay', { p_ngay: ngay, p_id_chi_nhanh: idChiNhanh });
  if (error) throwDbError(error);
  return data === true;
}

// ---- Cân mẫu buồng cộng dồn (ngày + chi nhánh) ---------------------------------------

/**
 * Σ cân mẫu mọi chuyến trong ngày + chi nhánh (migration 091). `ap_dung` = ngày đã qua
 * NGAY_AP_DUNG → Dự báo SL đóng thùng khoá dòng 1–2 theo số này (DB trigger ghi đè).
 */
export interface DgdvCanMauNgay {
  so_buong: number;
  tong_kg: number;
  ap_dung: boolean;
}

const RPC_CAN_MAU_NGAY = 'fn_dgdv_can_mau_ngay';

/** RPC trả TABLE (luôn 1 dòng) → PostgREST trả mảng; không có dòng / null → 0, 0, không áp dụng. */
export function docDgdvCanMauNgay(data: unknown): DgdvCanMauNgay {
  const dong = Array.isArray(data) ? data[0] : data;
  const o = dong && typeof dong === 'object' ? (dong as Record<string, unknown>) : {};
  return { so_buong: soKhongAm(o.so_buong), tong_kg: soKhongAm(o.tong_kg), ap_dung: o.ap_dung === true };
}

export async function getDgdvCanMauNgayDb(ngay: string, idChiNhanh: number): Promise<DgdvCanMauNgay> {
  const { data, error } = await db.rpc(RPC_CAN_MAU_NGAY, { p_ngay: ngay, p_id_chi_nhanh: idChiNhanh });
  if (error) throwDbError(error);
  return docDgdvCanMauNgay(data);
}

// ---- Buồng 4-5 nải trong ngày (dòng 10.1 của Dự báo SL đóng thùng) ---------------------------

const RPC_BUONG_4_5_NAI_NGAY = 'fn_dgdv_buong_4_5_nai_ngay';

/** RPC trả bigint (PostgREST có thể trả chuỗi) — rác / âm / null → 0. */
export function docDgdvBuong45Nai(data: unknown): number {
  return Math.floor(soKhongAm(data));
}

/**
 * Số buồng 4-5 nải (đã trừ huỷ) của Đánh giá đầu vào trong ngày + chi nhánh (migration 128).
 * Dự báo SL đóng thùng dùng cho dòng 10.1 — DB trigger ghi đè đúng số này khi lưu.
 */
export async function getDgdvBuong45NaiNgayDb(ngay: string, idChiNhanh: number): Promise<number> {
  const { data, error } = await db.rpc(RPC_BUONG_4_5_NAI_NGAY, { p_ngay: ngay, p_id_chi_nhanh: idChiNhanh });
  if (error) throwDbError(error);
  return docDgdvBuong45Nai(data);
}

// ---- Tổng ngày × lô × dây (mọi chuyến) ---------------------------------------------

/** Một dòng view tổng ngày × dây. `id_mau_1` null = dòng đứt dây của lô (không có dây / tuần thu hoạch). */
export interface DgdvTongNgayDay {
  ngay: string;
  id_chi_nhanh: string;
  /** tuần farm của ngày */
  nam: number;
  tuan: number;
  id_lo: string;
  ten_lo: string | null;
  to_truong: string | null;
  id_mau_1: string | null;
  id_mau_2: string | null;
  xe_doi: boolean;
  th_nam: number | null;
  th_tuan: number | null;
  so_luong: number;
  so_luong_huy: number;
}

type Id = number | string;
const str = (v: Id | null | undefined): string | null => (v == null || v === '' ? null : String(v));
const soHoacNull = (v: unknown): number | null => (v == null ? null : soKhongAm(v));

export function mapTongNgayDay(r: Record<string, unknown>): DgdvTongNgayDay {
  return {
    ngay: String(r.ngay ?? '').slice(0, 10),
    id_chi_nhanh: String(r.id_chi_nhanh),
    nam: soKhongAm(r.nam),
    tuan: soKhongAm(r.tuan),
    id_lo: String(r.id_lo),
    ten_lo: (r.ten_lo as string | null) ?? null,
    to_truong: (r.to_truong as string | null) ?? null,
    id_mau_1: str(r.id_mau_1 as Id | null),
    id_mau_2: str(r.id_mau_2 as Id | null),
    xe_doi: !!r.xe_doi,
    th_nam: soHoacNull(r.th_nam),
    th_tuan: soHoacNull(r.th_tuan),
    so_luong: soKhongAm(r.so_luong),
    so_luong_huy: soKhongAm(r.so_luong_huy),
  };
}

/** Phạm vi chi nhánh: một chi nhánh, hoặc mọi chi nhánh được xem khi `idChiNhanh` rỗng. */
export interface DgdvPhamViTong {
  idChiNhanh: string | null;
  viewAll: boolean;
  allowedBranchIds: string[];
}

function locKhoang<Q extends PgFilterable>(q: Q, tu: string, den: string): Q {
  let x = q;
  if (tu) x = x.gte('ngay', tu);
  if (den) x = x.lte('ngay', den);
  return x;
}

/** Lọc khoảng tháng `YYYY-MM` (đầu rỗng = không giới hạn) cho view tháng × dây. */
function locThang<Q extends PgFilterable>(q: Q, tu: string, den: string): Q {
  let x = q;
  if (tu) x = x.gte('thang', tu);
  if (den) x = x.lte('thang', den);
  return x;
}

/** Khoảng [tu, den], đầu rỗng = không giới hạn phía đó; ngược chiều → không có dòng nào. */
const khoangHopLe = (tu: string, den: string) => !(tu && den && den < tu);

function locChiNhanh<Q extends PgFilterable>(q: Q, pv: DgdvPhamViTong): Q {
  if (pv.idChiNhanh) return q.eq('id_chi_nhanh', idChiNhanhChoRpc(pv.idChiNhanh) ?? -1);
  if (pv.viewAll) return q;
  const ids = pv.allowedBranchIds.map(Number).filter(Number.isFinite);
  return ids.length === 0 ? q.eq('id_chi_nhanh', -1) : q.in('id_chi_nhanh', ids);
}

/**
 * Tổng ngày × lô × dây trong khoảng [tu, den] (cộng mọi chuyến; đầu rỗng = không giới hạn).
 * `toTruong` (tên gốc như đã nhập) → chỉ lô của các tổ trưởng đó, lọc ở server.
 */
export async function getDgdvTongNgayDayDb(
  tu: string,
  den: string,
  pv: DgdvPhamViTong,
  toTruong?: readonly string[]
): Promise<DgdvTongNgayDay[]> {
  if (!khoangHopLe(tu, den)) return [];
  if (toTruong && toTruong.length === 0) return [];
  const rows = await fetchAllRows<Record<string, unknown>>((from, to) => {
    // Gán builder ra biến trước — truyền thẳng vào hàm generic làm TS suy kiểu quá sâu (TS2589).
    const base = db.from(VIEW_TONG_NGAY_DAY).select('*');
    const q = locChiNhanh(locKhoang(base, tu, den), pv);
    return (toTruong ? q.in('to_truong', [...toTruong]) : q)
      .order('ngay')
      .order('id_chi_nhanh')
      .order('id_lo')
      .range(from, to);
  });
  return rows.map(mapTongNgayDay);
}

// ---- Tổng tháng × chi nhánh × dây (theo tuần thu hoạch) ---------------------------------

/** Một dòng view `v_fp_farm_dgdv_thang_day`: tháng của tuần thu hoạch × chi nhánh × dây. */
export interface DgdvThangDay {
  /** 'YYYY-MM' — tháng chứa Thứ Năm của tuần thu hoạch T2–CN */
  thang: string;
  id_chi_nhanh: string;
  id_mau_1: string | null;
  id_mau_2: string | null;
  xe_doi: boolean;
  th_nam: number | null;
  th_tuan: number | null;
  tong_thu: number;
  ksc: number;
}

export function mapThangDay(r: Record<string, unknown>): DgdvThangDay {
  return {
    thang: String(r.thang ?? '').slice(0, 7),
    id_chi_nhanh: String(r.id_chi_nhanh),
    id_mau_1: str(r.id_mau_1 as Id | null),
    id_mau_2: str(r.id_mau_2 as Id | null),
    xe_doi: !!r.xe_doi,
    th_nam: soHoacNull(r.th_nam),
    th_tuan: soHoacNull(r.th_tuan),
    tong_thu: soKhongAm(r.tong_thu),
    ksc: soKhongAm(r.ksc),
  };
}

/**
 * Tháng × chi nhánh × dây trong khoảng tháng [tu, den] (`YYYY-MM`; đầu rỗng = không giới hạn).
 * Tháng xếp theo tuần thu hoạch của dây, lọc khoảng tháng + phạm vi chi nhánh ở server.
 */
export async function getDgdvThangDayDb(tu: string, den: string, pv: DgdvPhamViTong): Promise<DgdvThangDay[]> {
  if (!khoangHopLe(tu, den)) return [];
  const rows = await fetchAllRows<Record<string, unknown>>((from, to) => {
    // Gán builder ra biến trước — truyền thẳng vào hàm generic làm TS suy kiểu quá sâu (TS2589).
    const base = db.from(VIEW_THANG_DAY).select('*');
    const q = locChiNhanh(locThang(base, tu, den), pv);
    return q
      .order('thang')
      .order('th_nam')
      .order('th_tuan')
      .order('id_mau_1')
      .order('id_mau_2')
      .order('xe_doi')
      .order('id_chi_nhanh')
      .range(from, to);
  });
  return rows.map(mapThangDay);
}

// ---- Tổng theo chuyến ----------------------------------------------------------------

export interface DgdvTongChuyen {
  id: string;
  ngay: string;
  chuyen: number;
  id_chi_nhanh: string;
  tong_so_luong: number;
  tong_dut_day: number;
  tong_thu: number;
  ksc: number;
  trang_thai: string;
  /** Cân mẫu buồng của chuyến (migration 091). */
  gio_can_mau: string | null;
  so_buong_can_mau: number;
  tong_can_nang_mau: number;
}

export function mapTongChuyen(r: Record<string, unknown>): DgdvTongChuyen {
  return {
    id: String(r.id),
    ngay: String(r.ngay ?? '').slice(0, 10),
    chuyen: soKhongAm(r.chuyen),
    id_chi_nhanh: String(r.id_chi_nhanh),
    tong_so_luong: soKhongAm(r.tong_so_luong),
    tong_dut_day: soKhongAm(r.tong_dut_day),
    tong_thu: soKhongAm(r.tong_thu),
    ksc: soKhongAm(r.ksc),
    trang_thai: String(r.trang_thai ?? ''),
    gio_can_mau: r.gio_can_mau == null || r.gio_can_mau === '' ? null : String(r.gio_can_mau).slice(0, 5),
    so_buong_can_mau: soKhongAm(r.so_buong_can_mau),
    tong_can_nang_mau: soKhongAm(r.tong_can_nang_mau),
  };
}

/** Tổng từng chuyến có ngày trong khoảng [tu, den] (đầu rỗng = không giới hạn), xếp ngày → chi nhánh → chuyến. */
export async function getDgdvTongChuyenDb(tu: string, den: string, pv: DgdvPhamViTong): Promise<DgdvTongChuyen[]> {
  if (!khoangHopLe(tu, den)) return [];
  const rows = await fetchAllRows<Record<string, unknown>>((from, to) =>
    locChiNhanh(
      locKhoang(
        tachBuilder(db
          .from(VIEW_TONG_CHUYEN)
          .select(
            'id,ngay,chuyen,id_chi_nhanh,tong_so_luong,tong_dut_day,tong_thu,ksc,trang_thai,gio_can_mau,so_buong_can_mau,tong_can_nang_mau'
          )),
        tu,
        den
      ),
      pv
    )
      .order('ngay')
      .order('id_chi_nhanh')
      .order('chuyen')
      .range(from, to)
  );
  return rows.map(mapTongChuyen);
}

// ---- Lỗi theo ngày × lô (báo cáo tỷ lệ lỗi theo nhóm) --------------------------------

const VIEW_LOI_NGAY = 'v_fp_farm_dgdv_loi_ngay';

export function mapLoiNgay(r: Record<string, unknown>): DgdvLoiNgayRow {
  return {
    ngay: String(r.ngay ?? '').slice(0, 10),
    id_chi_nhanh: String(r.id_chi_nhanh),
    id_lo: String(r.id_lo),
    loai: r.loai === 'huy' ? 'huy' : 'danh_gia',
    ten: String(r.ten ?? ''),
    so_buong: soKhongAm(r.so_buong),
  };
}

/**
 * Chữ lỗi đã gom theo (ngày, chi nhánh, lô, ô) từ view `v_fp_farm_dgdv_loi_ngay` (migration 094) —
 * `danh_gia` = Σ số lượng theo ô Đánh giá, `huy` = Σ số huỷ theo Lý do huỷ. Khoảng [tu, den] như các view
 * tổng khác (đầu rỗng = không giới hạn).
 */
export async function getDgdvLoiNgayDb(tu: string, den: string, pv: DgdvPhamViTong): Promise<DgdvLoiNgayRow[]> {
  if (!khoangHopLe(tu, den)) return [];
  const rows = await fetchAllRows<Record<string, unknown>>((from, to) =>
    locChiNhanh(locKhoang(tachBuilder(db.from(VIEW_LOI_NGAY).select('ngay,id_chi_nhanh,id_lo,loai,ten,so_buong')), tu, den), pv)
      .order('ngay')
      .order('id_chi_nhanh')
      .order('id_lo')
      .range(from, to)
  );
  return rows.map(mapLoiNgay);
}

// ---- Số sơ chế của Báo cáo sơ chế (cột «% BC cuối ngày») --------------------------------------

const BANG_BCSC = 'fp_farm_bao_cao_so_che';
const MA_TONG_SO_CHE = 'tong_buong_so_che';

/**
 * Tổng buồng sơ chế (chỉ tiêu `tong_buong_so_che`) của Báo cáo sơ chế trong khoảng → Map `ngay|id_chi_nhanh`.
 * Ngày chưa có báo cáo không có khoá (khác 0). Báo cáo duy nhất / (ngày, chi nhánh) — `uq_fp_farm_bcsc_chi_nhanh_ngay`.
 */
export async function getBcscSoCheDb(tu: string, den: string, pv: DgdvPhamViTong): Promise<Map<string, number>> {
  if (!khoangHopLe(tu, den)) return new Map();
  const rows = await fetchAllRows<Record<string, unknown>>((from, to) =>
    locChiNhanh(
      locKhoang(tachBuilder(db.from(BANG_BCSC).select('ngay,id_chi_nhanh,ct:fp_farm_bao_cao_so_che_ct(gia_tri)')), tu, den).eq(
        'ct.ma_chi_tieu',
        MA_TONG_SO_CHE
      ),
      pv
    )
      .order('ngay')
      .order('id_chi_nhanh')
      .range(from, to)
  );
  const m = new Map<string, number>();
  for (const r of rows) {
    const ct = Array.isArray(r.ct) ? (r.ct as { gia_tri: unknown }[]) : [];
    m.set(`${String(r.ngay ?? '').slice(0, 10)}|${String(r.id_chi_nhanh)}`, ct.reduce((s, x) => s + soKhongAm(x.gia_tri), 0));
  }
  return m;
}

// ---- Tổ trưởng đã nhập ở các lô của phiếu (tuỳ chọn chip Tổ trưởng) -----------------------------

/** Mọi tên tổ trưởng (gốc, khác rỗng) đã nhập ở lô của phiếu — để gom tuỳ chọn và lọc `in` ở server. */
export async function getDgdvTenToTruongDb(): Promise<string[]> {
  const rows = await fetchAllRows<{ to_truong: string | null }>((from, to) =>
    db.from('fp_farm_dgdv_lo').select('to_truong').not('to_truong', 'is', null).order('id').range(from, to)
  );
  return [...new Set(rows.map((r) => r.to_truong ?? '').filter((x) => x.trim() !== ''))];
}
