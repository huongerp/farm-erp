/**
 * Thu hoạch — DB: fp_farm_thu_hoach
 */
import {
  db,
  fetchAllRows,
  fetchTablePage,
  throwDbError,
  type PaginatedTableResult,
} from '../../../../lib/db';
import { applyPostgrestSearch, type PgFilterable } from '../../../../lib/postgrest-search';
import {
  THU_HOACH_SORTABLE_DB_COLUMNS,
  THU_HOACH_SORT_MAC_DINH,
  type ThuHoachListServerQuery,
} from './thu-hoach-list-query';
import i18n from '../../../../lib/i18n';
import type { FarmThuHoach, FarmThuHoachThang } from '../core/types';
import { THU_HOACH_DAY_SUFFIXES } from '../core/types';
import type { ThuHoachKeHoachFormValues, ThuHoachThucTeFormValues } from '../core/schema';
import { parseIdToInt8, parseThuDuKienFromDb } from '../core/utils';

const TABLE = 'fp_farm_thu_hoach';

const THU_HOACH_ROW_COLUMNS =
  'id,nam,tuan,id_chi_nhanh,ten_chi_nhanh,ke_hoach_t2,ke_hoach_t3,ke_hoach_t4,ke_hoach_t5,ke_hoach_t6,ke_hoach_t7,ke_hoach_cn,thuc_te_t2,thuc_te_t3,thuc_te_t4,thuc_te_t5,thuc_te_t6,thuc_te_t7,thuc_te_cn,ghi_chu,id_nguoi_tao,tg_tao,tg_cap_nhat,trao_doi,du_thu_tuan,thu_du_kien';

interface DbRow {
  id: number;
  nam: number;
  tuan: number;
  id_chi_nhanh: number | null;
  ten_chi_nhanh: string | null;
  ke_hoach_t2: string | number | null;
  ke_hoach_t3: string | number | null;
  ke_hoach_t4: string | number | null;
  ke_hoach_t5: string | number | null;
  ke_hoach_t6: string | number | null;
  ke_hoach_t7: string | number | null;
  ke_hoach_cn: string | number | null;
  thuc_te_t2: string | number | null;
  thuc_te_t3: string | number | null;
  thuc_te_t4: string | number | null;
  thuc_te_t5: string | number | null;
  thuc_te_t6: string | number | null;
  thuc_te_t7: string | number | null;
  thuc_te_cn: string | number | null;
  ghi_chu: string | null;
  id_nguoi_tao: number | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
  trao_doi: string | null;
  du_thu_tuan?: string | number | null;
  thu_du_kien?: unknown;
}

function num(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function rowToModel(row: DbRow): FarmThuHoach {
  return {
    id: String(row.id),
    nam: Number(row.nam),
    tuan: Number(row.tuan),
    id_chi_nhanh: row.id_chi_nhanh != null ? String(row.id_chi_nhanh) : null,
    ten_chi_nhanh: row.ten_chi_nhanh ?? null,
    ke_hoach_t2: num(row.ke_hoach_t2),
    ke_hoach_t3: num(row.ke_hoach_t3),
    ke_hoach_t4: num(row.ke_hoach_t4),
    ke_hoach_t5: num(row.ke_hoach_t5),
    ke_hoach_t6: num(row.ke_hoach_t6),
    ke_hoach_t7: num(row.ke_hoach_t7),
    ke_hoach_cn: num(row.ke_hoach_cn),
    thuc_te_t2: num(row.thuc_te_t2),
    thuc_te_t3: num(row.thuc_te_t3),
    thuc_te_t4: num(row.thuc_te_t4),
    thuc_te_t5: num(row.thuc_te_t5),
    thuc_te_t6: num(row.thuc_te_t6),
    thuc_te_t7: num(row.thuc_te_t7),
    thuc_te_cn: num(row.thuc_te_cn),
    du_thu_tuan: num(row.du_thu_tuan),
    thu_du_kien: parseThuDuKienFromDb(row.thu_du_kien),
    ghi_chu: row.ghi_chu ?? null,
    trao_doi: row.trao_doi ?? null,
    id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : null,
    ten_nguoi_tao: null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

function keHoachPayload(values: ThuHoachKeHoachFormValues): Record<string, unknown> {
  const p: Record<string, unknown> = {
    nam: values.nam,
    tuan: values.tuan,
    id_chi_nhanh: parseIdToInt8(values.id_chi_nhanh),
    ten_chi_nhanh: values.ten_chi_nhanh ?? null,
    ghi_chu: values.ghi_chu ?? null,
    trao_doi: values.trao_doi ?? null,
    du_thu_tuan: values.du_thu_tuan ?? 0,
    thu_du_kien: values.thu_du_kien ?? [],
  };
  for (const s of THU_HOACH_DAY_SUFFIXES) {
    p[`ke_hoach_${s}`] = values[`ke_hoach_${s}` as keyof ThuHoachKeHoachFormValues] ?? 0;
  }
  return p;
}

function thucTePayload(values: ThuHoachThucTeFormValues): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const s of THU_HOACH_DAY_SUFFIXES) {
    p[`thuc_te_${s}`] = values[`thuc_te_${s}` as keyof ThuHoachThucTeFormValues] ?? 0;
  }
  return p;
}

/** Cùng định dạng dòng trao đổi phiếu kho: dd/mm/yyyy hh:mm:ss (24h). */
function formatThuHoachTraoDoiTimestamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Nối thêm một dòng trao đổi (không ghi đè lịch sử). */
export async function appendThuHoachTraoDoiDb(
  id: string,
  noiDung: string,
  tenNguoiGhi: string
): Promise<FarmThuHoach> {
  const numId = Number(id);
  if (!Number.isFinite(numId)) throw new Error('Invalid id');
  const text = noiDung.trim();
  if (!text) throw new Error(i18n.t('thuHoach.validation.traoDoiNoiDungRequired'));

  const { data: rowCur, error: eSel } = await db.from(TABLE).select('trao_doi').eq('id', numId).maybeSingle();
  if (eSel) throwDbError(eSel);
  if (rowCur == null) throw new Error(i18n.t('thuHoach.service.notFound'));

  const existing = String((rowCur as { trao_doi?: string | null }).trao_doi ?? '').trim();
  const ts = formatThuHoachTraoDoiTimestamp();
  const who = tenNguoiGhi.trim() || 'Người dùng';
  const entry = `${ts} — ${who}: ${text}`;
  const newTraoDoi = existing ? `${existing}\n${entry}` : entry;

  const { data, error } = await db
    .from(TABLE)
    .update({ trao_doi: newTraoDoi })
    .eq('id', numId)
    .select(THU_HOACH_ROW_COLUMNS)
    .single();
  if (error) throwDbError(error);
  return rowToModel(data as DbRow);
}

/** Cột tham gia ô tìm kiếm ở server. */
const THU_HOACH_SEARCH_SPEC = {
  text: ['ten_chi_nhanh', 'ghi_chu', 'trao_doi'],
  numeric: ['id', 'nam', 'tuan'],
} as const;

/** Lọc + sắp xếp dùng chung cho trang danh sách và cho lượt tải phục vụ xuất file. */
function applyThuHoachListQuery<Q extends PgFilterable>(q: Q, query: ThuHoachListServerQuery): Q {
  let sel = q;

  if (!query.viewAll) {
    const ids = query.allowedBranchIds.map(Number).filter(Number.isFinite);
    sel = ids.length === 0 ? sel.eq('id', -1) : sel.in('id_chi_nhanh', ids);
  }
  if (query.idChiNhanh.length > 0) {
    sel = sel.in('id_chi_nhanh', query.idChiNhanh.map(Number).filter(Number.isFinite));
  }
  if (query.nam.length > 0) sel = sel.in('nam', query.nam.map(Number).filter(Number.isFinite));
  if (query.tuan.length > 0) sel = sel.in('tuan', query.tuan.map(Number).filter(Number.isFinite));

  sel = applyPostgrestSearch(sel, query.searchTerm, THU_HOACH_SEARCH_SPEC);

  const dbSortable = query.sortColumn != null && THU_HOACH_SORTABLE_DB_COLUMNS.has(query.sortColumn);
  const sortCol = dbSortable ? query.sortColumn! : THU_HOACH_SORT_MAC_DINH.column;
  const ascending = dbSortable ? query.sortDirection !== 'desc' : THU_HOACH_SORT_MAC_DINH.ascending;

  sel = sel.order(sortCol, { ascending });
  if (sortCol === 'nam') sel = sel.order('tuan', { ascending });
  return sel.order('id', { ascending: false });
}

export async function getThuHoachPageDb(
  query: ThuHoachListServerQuery
): Promise<PaginatedTableResult<FarmThuHoach>> {
  const result = await fetchTablePage<DbRow>(query.page, query.pageSize, async (from, to) => {
    // Gán builder ra biến trước — truyền thẳng vào hàm generic làm TS suy kiểu quá sâu (TS2589).
    const base = db.from(TABLE).select(THU_HOACH_ROW_COLUMNS, { count: 'exact' });
    const res = await applyThuHoachListQuery(base, query).range(from, to);
    return { data: (res.data as DbRow[] | null) ?? null, error: res.error, count: res.count };
  });
  return { ...result, data: result.data.map(rowToModel) };
}

/** Toàn bộ bản ghi khớp bộ lọc — chỉ gọi khi mở hộp thoại Xuất file. */
export async function fetchAllThuHoachForListQuery(
  query: ThuHoachListServerQuery
): Promise<FarmThuHoach[]> {
  const rows = await fetchAllRows<DbRow>((from, to) => {
    const base = db.from(TABLE).select(THU_HOACH_ROW_COLUMNS);
    return applyThuHoachListQuery(base, query).range(from, to);
  });
  return rows.map(rowToModel);
}

/** Tóm tắt toàn bộ phiếu (5 cột) — chip lọc năm/tuần/chi nhánh + gợi ý chi nhánh. */
export async function getThuHoachTomTatDb(
  viewAll: boolean,
  allowedBranchIds: string[]
): Promise<ThuHoachTomTatRow[]> {
  return fetchAllRows<ThuHoachTomTatRow>((from, to) => {
    let sel = db.from(TABLE).select('id,nam,tuan,id_chi_nhanh,ten_chi_nhanh,id_nguoi_tao,tg_tao');
    if (!viewAll) {
      const ids = allowedBranchIds.map(Number).filter(Number.isFinite);
      sel = ids.length === 0 ? sel.eq('id', -1) : sel.in('id_chi_nhanh', ids);
    }
    return sel.order('nam', { ascending: false }).range(from, to);
  });
}

export interface ThuHoachTomTatRow {
  id: number;
  nam: number;
  tuan: number;
  id_chi_nhanh: number | null;
  ten_chi_nhanh: string | null;
  id_nguoi_tao: number | null;
  tg_tao: string | null;
}

export async function getAllThuHoachDb(): Promise<FarmThuHoach[]> {
  const rows = await fetchAllRows<DbRow>((from, to) =>
    db
      .from(TABLE)
      .select(THU_HOACH_ROW_COLUMNS)
      .order('nam', { ascending: false })
      .order('tuan', { ascending: false })
      .order('tg_cap_nhat', { ascending: false })
      .range(from, to)
  );
  return rows.map(rowToModel);
}

export async function getThuHoachByIdDb(id: string): Promise<FarmThuHoach | null> {
  const numId = Number(id);
  if (!Number.isFinite(numId)) return null;
  const { data, error } = await db.from(TABLE).select(THU_HOACH_ROW_COLUMNS).eq('id', numId).maybeSingle();
  if (error) throwDbError(error);
  if (!data) return null;
  return rowToModel(data as DbRow);
}

export async function createThuHoachDb(
  values: ThuHoachKeHoachFormValues,
  idNguoiTao: string | null
): Promise<FarmThuHoach> {
  const payload = {
    ...keHoachPayload(values),
    id_nguoi_tao: parseIdToInt8(idNguoiTao),
  };
  const { data, error } = await db.from(TABLE).insert(payload).select(THU_HOACH_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToModel(data as DbRow);
}

export async function updateThuHoachKeHoachDb(
  id: string,
  values: ThuHoachKeHoachFormValues
): Promise<FarmThuHoach> {
  const numId = Number(id);
  if (!Number.isFinite(numId)) throw new Error('Invalid id');
  const payload = keHoachPayload(values);
  const { data, error } = await db.from(TABLE).update(payload).eq('id', numId).select(THU_HOACH_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToModel(data as DbRow);
}

export async function updateThuHoachThucTeDb(
  id: string,
  values: ThuHoachThucTeFormValues
): Promise<FarmThuHoach> {
  const numId = Number(id);
  if (!Number.isFinite(numId)) throw new Error('Invalid id');
  const payload = thucTePayload(values);
  const { data, error } = await db.from(TABLE).update(payload).eq('id', numId).select(THU_HOACH_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToModel(data as DbRow);
}

export async function deleteThuHoachDb(id: string): Promise<void> {
  const numId = Number(id);
  if (!Number.isFinite(numId)) throw new Error('Invalid id');
  const { error } = await db.from(TABLE).delete().eq('id', numId);
  if (error) throwDbError(error);
}

export async function deleteThuHoachManyDb(ids: string[]): Promise<void> {
  const numIds = ids.map((id) => Number(id)).filter((n) => Number.isFinite(n));
  if (numIds.length === 0) return;
  const { error } = await db.from(TABLE).delete().in('id', numIds);
  if (error) throwDbError(error);
}

// ---------- Dự thu tháng (fp_farm_thu_hoach_thang) ----------

const TABLE_THANG = 'fp_farm_thu_hoach_thang';
const THANG_COLUMNS = 'id,nam,thang,id_chi_nhanh,ten_chi_nhanh,du_thu_thang,huy_ngoai_dong,ghi_chu';

interface DbRowThang {
  id: number | string;
  nam: number;
  thang: number;
  id_chi_nhanh: number | string | null;
  ten_chi_nhanh: string | null;
  du_thu_thang: string | number | null;
  huy_ngoai_dong: string | number | null;
  ghi_chu: string | null;
}

/** Giá trị số tuỳ chọn từ DB: rỗng/null → null, số không hợp lệ → null. */
function soTuyChon(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function rowThangToModel(row: DbRowThang): FarmThuHoachThang {
  return {
    id: String(row.id),
    nam: Number(row.nam),
    thang: Number(row.thang),
    id_chi_nhanh: row.id_chi_nhanh != null ? String(row.id_chi_nhanh) : null,
    ten_chi_nhanh: row.ten_chi_nhanh ?? null,
    du_thu_thang: soTuyChon(row.du_thu_thang),
    huy_ngoai_dong: soTuyChon(row.huy_ngoai_dong),
    ghi_chu: row.ghi_chu ?? null,
  };
}

/** Dự thu tháng của một farm; `null` khi chưa nhập hoặc chi nhánh không hợp lệ. */
export async function getDuThuThangDb(
  nam: number,
  thang: number,
  idChiNhanh: string | number
): Promise<FarmThuHoachThang | null> {
  const cn = parseIdToInt8(String(idChiNhanh));
  if (cn == null) return null;
  const { data, error } = await db
    .from(TABLE_THANG)
    .select(THANG_COLUMNS)
    .eq('nam', nam)
    .eq('thang', thang)
    .eq('id_chi_nhanh', cn)
    .maybeSingle();
  if (error) throwDbError(error);
  return data ? rowThangToModel(data as unknown as DbRowThang) : null;
}

/**
 * Ghi (thêm hoặc đè) dự thu / huỷ ngoài đồng tháng theo khoá (năm, tháng, chi nhánh).
 * Chỉ gửi trường có giá trị (bỏ key undefined) để lưu một ô không xoá ô kia thành null.
 */
export async function upsertDuThuThangDb(values: {
  nam: number;
  thang: number;
  id_chi_nhanh: string;
  ten_chi_nhanh?: string | null;
  du_thu_thang?: number;
  huy_ngoai_dong?: number;
}): Promise<FarmThuHoachThang> {
  const cn = parseIdToInt8(values.id_chi_nhanh);
  if (cn == null) throw new Error(i18n.t('thuHoach.validation.branchRequired'));
  const payload: Record<string, unknown> = {
    nam: values.nam,
    thang: values.thang,
    id_chi_nhanh: cn,
    ten_chi_nhanh: values.ten_chi_nhanh ?? null,
  };
  if (values.du_thu_thang !== undefined) payload.du_thu_thang = values.du_thu_thang;
  if (values.huy_ngoai_dong !== undefined) payload.huy_ngoai_dong = values.huy_ngoai_dong;
  const { data, error } = await db
    .from(TABLE_THANG)
    .upsert(payload, { onConflict: 'nam,thang,id_chi_nhanh' })
    .select(THANG_COLUMNS)
    .single();
  if (error) throwDbError(error);
  return rowThangToModel(data as unknown as DbRowThang);
}

/** Dự thu tháng của các năm cho tab Thống kê (bảng nhỏ: tối đa 12 dòng × farm × năm). */
export async function listDuThuThangDb(namList: number[]): Promise<FarmThuHoachThang[]> {
  const nams = [...new Set(namList.filter(Number.isFinite))];
  if (nams.length === 0) return [];
  const rows = await fetchAllRows<DbRowThang>((from, to) =>
    db
      .from(TABLE_THANG)
      .select(THANG_COLUMNS)
      .in('nam', nams)
      .order('nam', { ascending: true })
      .order('thang', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  );
  return rows.map(rowThangToModel);
}

/** Một ngày của tuần ISO: Tổng thu Đánh giá đầu vào + ngày đó có dữ liệu ĐGĐV chưa (migration 109). */
export interface ThuHoachDgdvNgay {
  thu: (typeof THU_HOACH_DAY_SUFFIXES)[number];
  ngay: string;
  tong_thu: number;
  /** true → ô thực tế khoá theo ĐGĐV (DB trigger ghi đè). */
  co_dgdv: boolean;
}

/** RPC `fn_thu_hoach_dgdv_tuan`: 7 ngày (T2 → CN) của tuần ISO `nam`/`tuan` + chi nhánh. */
export async function getThuHoachDgdvTuanDb(nam: number, tuan: number, idChiNhanh: number): Promise<ThuHoachDgdvNgay[]> {
  const { data, error } = await db.rpc('fn_thu_hoach_dgdv_tuan', {
    p_nam: nam,
    p_tuan: tuan,
    p_id_chi_nhanh: idChiNhanh,
  });
  if (error) throwDbError(error);
  const rows = (Array.isArray(data) ? data : []) as Record<string, unknown>[];
  return rows
    .filter((r) => (THU_HOACH_DAY_SUFFIXES as readonly string[]).includes(String(r.thu)))
    .map((r) => ({
      thu: r.thu as ThuHoachDgdvNgay['thu'],
      ngay: String(r.ngay ?? '').slice(0, 10),
      tong_thu: Number(r.tong_thu) || 0,
      co_dgdv: r.co_dgdv === true,
    }));
}
