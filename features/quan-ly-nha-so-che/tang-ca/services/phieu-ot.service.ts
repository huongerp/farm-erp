/**
 * Phiếu đăng ký & xác nhận OT — `fp_farm_tang_ca_dang_ky` (migration 138).
 * Danh sách phân trang ở server; cột duyệt (người / thời điểm) do trigger ghi, client không gửi.
 */
import { db, fetchAllRows, fetchTablePage, throwDbError, type PaginatedTableResult } from '../../../../lib/db';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { FarmTangCaDangKy, TrangThaiOt } from '../core/types';
import type { PhieuOtFormValues } from '../core/schema';
import type { DuBaoThungBuong } from '../core/phieu-ot';

const TABLE = 'fp_farm_tang_ca_dang_ky';
const ROW: string =
  'id,ngay,id_chi_nhanh,ten_chi_nhanh,trang_thai,tp_thung_15h,buong_ton_nha_cho,buong_sap_ve,thung_moi_buong,' +
  'thung_du_kien_them,ns_chuan,gio_bat_dau_du_kien,gio_ket_thuc_du_kien,qs_san_xuat,qs_ngoai_sx,gio_nghi_8h,' +
  'anh_nghi_8h_urls,gio_vao_ot,anh_vao_ot_urls,giam_sat_xac_nhan,ghi_chu,tg_gui_duyet,id_nguoi_duyet,tg_duyet,' +
  'ly_do_khong_duyet,id_nguoi_tao,tg_tao,tg_cap_nhat';

export interface PhamViXem {
  viewAll: boolean;
  allowedBranchIds: string[];
}

export interface PhieuOtListQuery extends PhamViXem {
  page: number;
  pageSize: number;
  idChiNhanh: string[];
  trangThai: TrangThaiOt[];
  ngayFrom: string | null;
  ngayTo: string | null;
}

type DbRow = Record<string, unknown>;

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const s = (v: unknown) => (v == null || v === '' ? null : String(v));
/** time 'HH:MM:SS' → 'HH:MM' cho input type=time */
const gio = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 5) : null);

function rowToModel(r: DbRow): FarmTangCaDangKy {
  return {
    id: String(r.id),
    ngay: String(r.ngay).slice(0, 10),
    id_chi_nhanh: String(r.id_chi_nhanh),
    ten_chi_nhanh: s(r.ten_chi_nhanh),
    trang_thai: (r.trang_thai as TrangThaiOt) ?? 'nhap',
    tp_thung_15h: n(r.tp_thung_15h),
    buong_ton_nha_cho: n(r.buong_ton_nha_cho),
    buong_sap_ve: n(r.buong_sap_ve),
    thung_moi_buong: n(r.thung_moi_buong),
    thung_du_kien_them: n(r.thung_du_kien_them),
    ns_chuan: n(r.ns_chuan),
    gio_bat_dau_du_kien: gio(r.gio_bat_dau_du_kien),
    gio_ket_thuc_du_kien: gio(r.gio_ket_thuc_du_kien),
    qs_san_xuat: n(r.qs_san_xuat),
    qs_ngoai_sx: n(r.qs_ngoai_sx),
    gio_nghi_8h: gio(r.gio_nghi_8h),
    anh_nghi_8h_urls: Array.isArray(r.anh_nghi_8h_urls) ? (r.anh_nghi_8h_urls as string[]) : [],
    gio_vao_ot: gio(r.gio_vao_ot),
    anh_vao_ot_urls: Array.isArray(r.anh_vao_ot_urls) ? (r.anh_vao_ot_urls as string[]) : [],
    giam_sat_xac_nhan: r.giam_sat_xac_nhan === true,
    ghi_chu: s(r.ghi_chu),
    tg_gui_duyet: s(r.tg_gui_duyet),
    id_nguoi_duyet: s(r.id_nguoi_duyet),
    tg_duyet: s(r.tg_duyet),
    ly_do_khong_duyet: s(r.ly_do_khong_duyet),
    id_nguoi_tao: s(r.id_nguoi_tao),
    tg_tao: String(r.tg_tao ?? ''),
    tg_cap_nhat: String(r.tg_cap_nhat ?? ''),
  };
}

async function ganTenNguoi(items: FarmTangCaDangKy[]): Promise<FarmTangCaDangKy[]> {
  if (items.length === 0) return items;
  const ten = new Map((await getEmployeesRef()).map((e) => [String(e.id), e.ho_ten]));
  return items.map((it) => ({
    ...it,
    ten_nguoi_tao: it.id_nguoi_tao ? (ten.get(it.id_nguoi_tao) ?? null) : null,
    ten_nguoi_duyet: it.id_nguoi_duyet ? (ten.get(it.id_nguoi_duyet) ?? null) : null,
  }));
}

function apPhamVi<Q extends PgFilterable>(q: Q, p: PhamViXem): Q {
  if (p.viewAll) return q;
  const ids = p.allowedBranchIds.map(Number).filter(Number.isFinite);
  return ids.length === 0 ? q.eq('id', -1) : q.in('id_chi_nhanh', ids);
}

export async function getPhieuOtPage(query: PhieuOtListQuery): Promise<PaginatedTableResult<FarmTangCaDangKy>> {
  const page = await fetchTablePage<DbRow>(query.page, query.pageSize, async (from, to) => {
    // Gán builder ra biến trước — truyền thẳng vào hàm generic làm TS suy kiểu quá sâu (TS2589).
    const base = db.from(TABLE).select(ROW, { count: 'exact' });
    let q = apPhamVi(base, query);
    if (query.idChiNhanh.length) q = q.in('id_chi_nhanh', query.idChiNhanh.map(Number));
    if (query.trangThai.length) q = q.in('trang_thai', query.trangThai);
    if (query.ngayFrom) q = q.gte('ngay', query.ngayFrom);
    if (query.ngayTo) q = q.lte('ngay', query.ngayTo);
    const res = await q.order('ngay', { ascending: false }).order('ten_chi_nhanh', { ascending: true }).range(from, to);
    return { data: (res.data as unknown as DbRow[] | null) ?? null, error: res.error, count: res.count };
  });
  return { ...page, data: await ganTenNguoi(page.data.map(rowToModel)) };
}

/** Mọi phiếu trong khoảng ngày (tổng hợp các farm, suất cơm tháng) — không tra tên người. */
export async function getPhieuOtTheoKhoang(tuNgay: string, denNgay: string, p: PhamViXem): Promise<FarmTangCaDangKy[]> {
  const rows = await fetchAllRows<DbRow>((from, to) => {
    const base = db.from(TABLE).select(ROW);
    return apPhamVi(base, p).gte('ngay', tuNgay).lte('ngay', denNgay).order('id').range(from, to);
  });
  return rows.map(rowToModel);
}

export async function getPhieuOtById(id: string): Promise<FarmTangCaDangKy | null> {
  const { data, error } = await db.from(TABLE).select(ROW).eq('id', Number(id)).maybeSingle();
  if (error) throwDbError(error);
  if (!data) return null;
  const [it] = await ganTenNguoi([rowToModel(data as unknown as DbRow)]);
  return it;
}

function formToPayload(v: PhieuOtFormValues) {
  return {
    ngay: v.ngay,
    id_chi_nhanh: Number(v.id_chi_nhanh),
    ten_chi_nhanh: v.ten_chi_nhanh?.trim() || null,
    tp_thung_15h: v.tp_thung_15h,
    buong_ton_nha_cho: v.buong_ton_nha_cho,
    buong_sap_ve: v.buong_sap_ve,
    thung_moi_buong: v.thung_moi_buong,
    ns_chuan: v.ns_chuan,
    gio_bat_dau_du_kien: v.gio_bat_dau_du_kien || null,
    gio_ket_thuc_du_kien: v.gio_ket_thuc_du_kien || null,
    qs_san_xuat: v.qs_san_xuat,
    qs_ngoai_sx: v.qs_ngoai_sx,
    gio_nghi_8h: v.gio_nghi_8h || null,
    anh_nghi_8h_urls: v.anh_nghi_8h_urls,
    gio_vao_ot: v.gio_vao_ot || null,
    anh_vao_ot_urls: v.anh_vao_ot_urls,
    giam_sat_xac_nhan: v.giam_sat_xac_nhan,
    ghi_chu: v.ghi_chu?.trim() || null,
  };
}

/** Mục 2 — phần duy nhất tổ trưởng sửa được sau khi phiếu đã duyệt. */
function muc2Payload(v: PhieuOtFormValues) {
  const p = formToPayload(v);
  return {
    gio_nghi_8h: p.gio_nghi_8h,
    anh_nghi_8h_urls: p.anh_nghi_8h_urls,
    gio_vao_ot: p.gio_vao_ot,
    anh_vao_ot_urls: p.anh_vao_ot_urls,
    giam_sat_xac_nhan: p.giam_sat_xac_nhan,
    ghi_chu: p.ghi_chu,
  };
}

/** `guiDuyet` = lưu và gửi luôn (trạng thái chờ duyệt). */
export async function createPhieuOt(v: PhieuOtFormValues, guiDuyet: boolean): Promise<FarmTangCaDangKy> {
  const { data, error } = await db
    .from(TABLE)
    .insert({ ...formToPayload(v), trang_thai: guiDuyet ? 'cho_duyet' : 'nhap' })
    .select(ROW)
    .single();
  if (error) throwDbError(error);
  return rowToModel(data as unknown as DbRow);
}

export async function updatePhieuOt(
  id: string,
  v: PhieuOtFormValues,
  opts: { chiMuc2: boolean; trangThaiMoi?: TrangThaiOt }
): Promise<FarmTangCaDangKy> {
  const payload: Record<string, unknown> = opts.chiMuc2 ? muc2Payload(v) : formToPayload(v);
  if (opts.trangThaiMoi) payload.trang_thai = opts.trangThaiMoi;
  const { data, error } = await db.from(TABLE).update(payload).eq('id', Number(id)).select(ROW).single();
  if (error) throwDbError(error);
  return rowToModel(data as unknown as DbRow);
}

export async function setTrangThaiPhieuOt(id: string, trangThai: TrangThaiOt, lyDo?: string | null): Promise<void> {
  const payload: Record<string, unknown> = { trang_thai: trangThai };
  if (trangThai === 'khong_duyet') payload.ly_do_khong_duyet = lyDo?.trim() || null;
  const { error } = await db.from(TABLE).update(payload).eq('id', Number(id));
  if (error) throwDbError(error);
}

export async function deletePhieuOt(id: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('id', Number(id));
  if (error) throwDbError(error);
}

/** Phiếu đã có cho ngày × nhà (chặn trùng trên form). */
export async function timPhieuOtTrung(idChiNhanh: string, ngay: string): Promise<string | null> {
  const { data, error } = await db
    .from(TABLE)
    .select('id')
    .eq('id_chi_nhanh', Number(idChiNhanh))
    .eq('ngay', ngay)
    .maybeSingle();
  if (error) throwDbError(error);
  return data ? String((data as unknown as DbRow).id) : null;
}

/** Phiếu Dự báo SL đóng thùng gần nhất (≤ ngày) của nhà — nguồn tự tính thùng / buồng. */
export async function getDuBaoThungBuong(
  idChiNhanh: string,
  ngay: string
): Promise<(DuBaoThungBuong & { ngay: string }) | null> {
  const { data, error } = await db
    .from('fp_farm_du_bao_sl_dong_thung')
    .select('ngay,can_nang_binh_quan_buong,ty_le_thu_hoi_ke_hoach,quy_cach_dong_thung_ke_hoach')
    .eq('id_chi_nhanh', Number(idChiNhanh))
    .lte('ngay', ngay)
    .gt('so_buong_can_mau', 0)
    .order('ngay', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!data) return null;
  const r = data as DbRow;
  return {
    ngay: String(r.ngay).slice(0, 10),
    can_nang_binh_quan_buong: r.can_nang_binh_quan_buong,
    ty_le_thu_hoi_ke_hoach: r.ty_le_thu_hoi_ke_hoach,
    quy_cach_dong_thung_ke_hoach: r.quy_cach_dong_thung_ke_hoach,
  };
}
