/**
 * Phiếu giờ chờ chuối — `fp_farm_cho_chuoi` (migration 162). Cột duyệt và giờ chờ / giờ trừ do DB ghi,
 * client không gửi. Lương khoán, Báo cáo sơ chế và Thống kê sản xuất đọc giờ trừ qua `fetchGioTruDaDuyet`.
 */
import { db, fetchAllRows, fetchTablePage, throwDbError, type PaginatedTableResult } from '../../../../lib/db';
import i18n from '../../../../lib/i18n';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { gioTruTheoNgayNha, type FarmChoChuoi, type KhauCho, type LyDoCho } from '../core/cho-chuoi';
import type { TrangThaiOt } from '../core/types';
import type { ChoChuoiFormValues } from '../core/schema';
import type { PhamViXem, PhieuOtListQuery } from './phieu-ot.service';

const TABLE = 'fp_farm_cho_chuoi';
const ROW: string =
  'id,ngay,id_chi_nhanh,ten_chi_nhanh,trang_thai,khau,so_nguoi,gio_bat_dau,gio_ket_thuc,ly_do,ty_le_tru,tong_gio_cho,' +
  'gio_tru,anh_bat_dau_urls,anh_ket_thuc_urls,ghi_chu,tg_gui_duyet,id_nguoi_duyet,tg_duyet,ly_do_khong_duyet,id_nguoi_tao';

type DbRow = Record<string, unknown>;

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const s = (v: unknown) => (v == null || v === '' ? null : String(v));
const gio = (v: unknown) => String(v ?? '').slice(0, 5);
const mang = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

function rowToModel(r: DbRow): FarmChoChuoi {
  return {
    id: String(r.id),
    ngay: String(r.ngay).slice(0, 10),
    id_chi_nhanh: String(r.id_chi_nhanh),
    ten_chi_nhanh: s(r.ten_chi_nhanh),
    trang_thai: r.trang_thai as TrangThaiOt,
    khau: r.khau as KhauCho,
    so_nguoi: n(r.so_nguoi),
    gio_bat_dau: gio(r.gio_bat_dau),
    gio_ket_thuc: gio(r.gio_ket_thuc),
    ly_do: r.ly_do as LyDoCho,
    ty_le_tru: n(r.ty_le_tru),
    tong_gio_cho: n(r.tong_gio_cho),
    gio_tru: n(r.gio_tru),
    anh_bat_dau_urls: mang(r.anh_bat_dau_urls),
    anh_ket_thuc_urls: mang(r.anh_ket_thuc_urls),
    ghi_chu: s(r.ghi_chu),
    tg_gui_duyet: s(r.tg_gui_duyet),
    id_nguoi_duyet: s(r.id_nguoi_duyet),
    tg_duyet: s(r.tg_duyet),
    ly_do_khong_duyet: s(r.ly_do_khong_duyet),
    id_nguoi_tao: s(r.id_nguoi_tao),
  };
}

async function ganTenNguoi(items: FarmChoChuoi[]): Promise<FarmChoChuoi[]> {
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

export async function getChoChuoiPage(query: PhieuOtListQuery): Promise<PaginatedTableResult<FarmChoChuoi>> {
  const page = await fetchTablePage<DbRow>(query.page, query.pageSize, async (from, to) => {
    const base = db.from(TABLE).select(ROW, { count: 'exact' });
    let q = apPhamVi(base, query);
    if (query.idChiNhanh.length) q = q.in('id_chi_nhanh', query.idChiNhanh.map(Number));
    if (query.trangThai.length) q = q.in('trang_thai', query.trangThai);
    if (query.ngayFrom) q = q.gte('ngay', query.ngayFrom);
    if (query.ngayTo) q = q.lte('ngay', query.ngayTo);
    const res = await q
      .order('ngay', { ascending: false })
      .order('ten_chi_nhanh', { ascending: true })
      .order('gio_bat_dau', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to);
    return { data: (res.data as unknown as DbRow[] | null) ?? null, error: res.error, count: res.count };
  });
  return { ...page, data: await ganTenNguoi(page.data.map(rowToModel)) };
}

/** Mọi phiếu trong khoảng ngày (tab Tổng hợp, soát trùng giờ) — không tra tên người. */
export async function getChoChuoiTheoKhoang(
  tuNgay: string | null,
  denNgay: string | null,
  p: PhamViXem,
  idChiNhanh: string[] = []
): Promise<FarmChoChuoi[]> {
  const rows = await fetchAllRows<DbRow>((from, to) => {
    const base = db.from(TABLE).select(ROW);
    let q = apPhamVi(base, p);
    if (idChiNhanh.length) q = q.in('id_chi_nhanh', idChiNhanh.map(Number));
    if (tuNgay) q = q.gte('ngay', tuNgay);
    if (denNgay) q = q.lte('ngay', denNgay);
    return q.order('id').range(from, to);
  });
  return rows.map(rowToModel);
}

/**
 * Σ giờ trừ ĐÃ DUYỆT theo ngày × nhà (`khoaNgayNha`). `idChiNhanh` rỗng = mọi nhà; ngày rỗng = không giới hạn.
 */
export async function fetchGioTruDaDuyet(p: {
  idChiNhanh?: string | null;
  tuNgay?: string | null;
  denNgay?: string | null;
}): Promise<Map<string, number>> {
  const rows = await fetchAllRows<DbRow>((from, to) => {
    let q = db.from(TABLE).select('id,ngay,id_chi_nhanh,trang_thai,gio_tru').eq('trang_thai', 'da_duyet');
    if (p.idChiNhanh) q = q.eq('id_chi_nhanh', Number(p.idChiNhanh));
    if (p.tuNgay) q = q.gte('ngay', p.tuNgay);
    if (p.denNgay) q = q.lte('ngay', p.denNgay);
    return q.order('id').range(from, to);
  });
  return gioTruTheoNgayNha(
    rows.map((r) => ({
      ngay: String(r.ngay).slice(0, 10),
      id_chi_nhanh: String(r.id_chi_nhanh),
      trang_thai: r.trang_thai as TrangThaiOt,
      gio_tru: n(r.gio_tru),
    }))
  );
}

export async function getChoChuoiById(id: string): Promise<FarmChoChuoi | null> {
  const { data, error } = await db.from(TABLE).select(ROW).eq('id', Number(id)).maybeSingle();
  if (error) throwDbError(error);
  if (!data) return null;
  const [it] = await ganTenNguoi([rowToModel(data as unknown as DbRow)]);
  return it;
}

function formToPayload(v: ChoChuoiFormValues) {
  return {
    ngay: v.ngay,
    id_chi_nhanh: Number(v.id_chi_nhanh),
    ten_chi_nhanh: v.ten_chi_nhanh?.trim() || null,
    khau: v.khau,
    so_nguoi: v.so_nguoi,
    gio_bat_dau: v.gio_bat_dau,
    gio_ket_thuc: v.gio_ket_thuc,
    ly_do: v.ly_do,
    ty_le_tru: v.ty_le_tru,
    anh_bat_dau_urls: v.anh_bat_dau_urls,
    anh_ket_thuc_urls: v.anh_ket_thuc_urls,
    ghi_chu: v.ghi_chu?.trim() || null,
  };
}

export async function createChoChuoi(v: ChoChuoiFormValues, guiDuyet: boolean): Promise<void> {
  const { error } = await db.from(TABLE).insert({ ...formToPayload(v), trang_thai: guiDuyet ? 'cho_duyet' : 'nhap' });
  if (error) throwDbError(error);
}

/** UPDATE / DELETE trả 0 dòng (RLS lọc mất hoặc phiếu đã xoá) phải là lỗi, không báo thành công. */
function batBuocCoDong(data: unknown[] | null) {
  if (!data || data.length === 0) throw new Error(i18n.t('tangCa.choChuoi.loi.khongGhiDuoc'));
}

export async function updateChoChuoi(id: string, v: ChoChuoiFormValues, trangThaiMoi?: TrangThaiOt): Promise<void> {
  const payload: Record<string, unknown> = formToPayload(v);
  if (trangThaiMoi) payload.trang_thai = trangThaiMoi;
  const { data, error } = await db.from(TABLE).update(payload).eq('id', Number(id)).select('id');
  if (error) throwDbError(error);
  batBuocCoDong(data);
}

export async function setTrangThaiChoChuoi(id: string, trangThai: TrangThaiOt, lyDo?: string | null): Promise<void> {
  const payload: Record<string, unknown> = { trang_thai: trangThai };
  if (trangThai === 'khong_duyet') payload.ly_do_khong_duyet = lyDo?.trim() || null;
  const { data, error } = await db.from(TABLE).update(payload).eq('id', Number(id)).select('id');
  if (error) throwDbError(error);
  batBuocCoDong(data);
}

export async function deleteChoChuoi(id: string): Promise<void> {
  const { data, error } = await db.from(TABLE).delete().eq('id', Number(id)).select('id');
  if (error) throwDbError(error);
  batBuocCoDong(data);
}
