/**
 * Quản lý hợp đồng – DB: (fp_mh_hop_dong, fp_mh_hop_dong_ct, v_hop_dong_summary)
 */
import {
  db,
  fetchAllRows,
  fetchTablePage,
  throwDbError,
  type PaginatedTableResult,
} from '../../../../lib/db';
import { applyPostgrestSearch, type PgFilterable, tachBuilder } from '../../../../lib/postgrest-search';
import {
  HOP_DONG_SORTABLE_DB_COLUMNS,
  HOP_DONG_SORT_MAC_DINH,
  type HopDongListServerQuery,
} from './hop-dong-list-query';
import type { HopDong, HopDongChiTiet, HopDongChiTietEnriched } from '../core/types';
import type { HopDongFormValues, HopDongChiTietLineValues } from '../core/schema';
import { LOAI_DOT, type TrangThaiHopDong } from '../core/constants';
import { chuanHoaDongTheoLoai, tongHopCoc, type TongHopCoc } from '../core/tinh-tien-dot';
import { getDoiTacRef } from '../../../kho-van/danh-sach-doi-tac/services/doi-tac-service';
import i18n from '../../../../lib/i18n';

const TABLE_HOP = 'fp_mh_hop_dong';
const TABLE_CT = 'fp_mh_hop_dong_ct';
const VIEW_SUMMARY = 'v_hop_dong_summary';

const HOP_ROW_COLUMNS =
  'id,ngay,id_nha_cung_cap,ten_nha_cung_cap,ma_hop_dong,ten_hop_dong,noi_dung,so_luong_cay,don_gia,thanh_tien,trang_thai,ghi_chu,hinh_anh_urls,id_nguoi_tao,tg_tao,tg_cap_nhat';

/**
 * Không liệt kê từng cột computed trên view: nếu DB chưa chạy migration thêm cột
 * mới, select có cột không tồn tại → 400.
 * `*` chỉ trả các cột thực có; rowToHop map thiếu → null.
 */
const VIEW_SUMMARY_SELECT = '*';

const CT_SELECT =
  'id,id_hop_dong,ngay,ten_dot,so_tien,so_cay_thuc_nhan,loai_dot,tien_tru_coc,ghi_chu,id_chi_nhanh,id_nguoi_tao,tg_tao,tg_cap_nhat';

/** Chỉ dùng để gom nhóm theo hợp đồng (danh sách) — không phụ thuộc view summary. */
const CT_AGG_SELECT = 'id_hop_dong,so_tien,so_cay_thuc_nhan,loai_dot,tien_tru_coc';

interface CtAggRow {
  id_hop_dong: number;
  so_tien: number | null;
  so_cay_thuc_nhan: number | null;
  loai_dot: string | null;
  tien_tru_coc: number | string | null;
}

type CtAgg = { dot: number; tongTien: number; tongCay: number; coc: TongHopCoc };

const CT_AGG_RONG: CtAgg = { dot: 0, tongTien: 0, tongCay: 0, coc: tongHopCoc([]) };

function buildCtAggMap(ctRows: CtAggRow[]): Map<number, CtAgg> {
  const theoHop = new Map<number, CtAggRow[]>();
  for (const r of ctRows) {
    const ds = theoHop.get(r.id_hop_dong);
    if (ds) ds.push(r);
    else theoHop.set(r.id_hop_dong, [r]);
  }
  const m = new Map<number, CtAgg>();
  for (const [id, ds] of theoHop) {
    let tongTien = 0;
    let tongCay = 0;
    for (const r of ds) {
      tongTien += Number(r.so_tien) || 0;
      tongCay += Number(r.so_cay_thuc_nhan) || 0;
    }
    m.set(id, { dot: ds.length, tongTien, tongCay, coc: tongHopCoc(ds) });
  }
  return m;
}

/** Ghi đè các chỉ số tổng hợp từ dòng chi tiết (khớp list & luôn đúng khi view chưa có cột). */
function applyAggregatesFromChiTiet(hop: HopDong): HopDong {
  const lines = hop.chi_tiet ?? [];
  let tongTien = 0;
  let tongCay = 0;
  for (const c of lines) {
    tongTien += Number(c.so_tien) || 0;
    tongCay += Number(c.so_cay_thuc_nhan) || 0;
  }
  const tt = hop.thanh_tien ?? 0;
  const sl = hop.so_luong_cay != null ? Number(hop.so_luong_cay) : 0;
  const coc = tongHopCoc(lines);
  return {
    ...hop,
    tong_da_thanh_toan: tongTien,
    so_dot_thanh_toan: lines.length,
    tong_cay_da_giao: tongCay,
    tien_con_lai: tt - tongTien,
    cay_con_lai: sl - tongCay,
    tien_coc: coc.tienCoc,
    coc_da_tru: coc.cocDaTru,
    coc_con_lai: coc.cocConLai,
  };
}

function enrichSummaryRowWithCtAgg(row: HopSummaryRow, agg: CtAgg): HopSummaryRow {
  const tt = row.thanh_tien != null ? Number(row.thanh_tien) : 0;
  const sl = row.so_luong_cay != null ? Number(row.so_luong_cay) : 0;
  return {
    ...row,
    tong_da_thanh_toan: agg.tongTien,
    so_dot_thanh_toan: agg.dot,
    tong_cay_da_giao: agg.tongCay,
    tien_con_lai: tt - agg.tongTien,
    cay_con_lai: sl - agg.tongCay,
    tien_coc: agg.coc.tienCoc,
    coc_da_tru: agg.coc.cocDaTru,
    coc_con_lai: agg.coc.cocConLai,
  };
}

interface HopDbRow {
  id: number;
  ngay: string | null;
  id_nha_cung_cap: number;
  ten_nha_cung_cap: string | null;
  ma_hop_dong: string;
  ten_hop_dong: string | null;
  noi_dung: string | null;
  so_luong_cay: number | null;
  don_gia: number | null;
  thanh_tien: number | null;
  trang_thai: string;
  ghi_chu: string | null;
  hinh_anh_urls: unknown;
  id_nguoi_tao: number | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

type HopSummaryRow = HopDbRow & {
  ref_ten_nha_cung_cap?: string | null;
  ref_ma_nha_cung_cap?: string | null;
  ref_ten_nguoi_tao?: string | null;
  tong_da_thanh_toan?: number | string | null;
  so_dot_thanh_toan?: number | string | null;
  tong_cay_da_giao?: number | string | null;
  tien_con_lai?: number | string | null;
  cay_con_lai?: number | string | null;
  tien_coc?: number | string | null;
  coc_da_tru?: number | string | null;
  coc_con_lai?: number | string | null;
};

interface ChiTietDbRow {
  id: number;
  id_hop_dong: number;
  ngay: string | null;
  ten_dot: string | null;
  so_tien: number | null;
  so_cay_thuc_nhan: number | null;
  loai_dot: string | null;
  tien_tru_coc: number | string | null;
  ghi_chu: string | null;
  id_chi_nhanh: number | null;
  id_nguoi_tao: number | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

function toNum(s: string | null | undefined): number | null {
  if (s == null || s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function numFromSummary(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function rowToHop(
  row: HopSummaryRow,
  enrich?: { chi_tiet?: HopDongChiTiet[] }
): HopDong {
  const tong = numFromSummary(row.tong_da_thanh_toan);
  return {
    id: String(row.id),
    ngay: row.ngay,
    id_nha_cung_cap: String(row.id_nha_cung_cap),
    ten_nha_cung_cap: row.ref_ten_nha_cung_cap ?? row.ten_nha_cung_cap ?? undefined,
    ma_hop_dong: row.ma_hop_dong ?? '',
    ten_hop_dong: row.ten_hop_dong,
    noi_dung: row.noi_dung,
    so_luong_cay: row.so_luong_cay != null ? Number(row.so_luong_cay) : null,
    don_gia: row.don_gia != null ? Number(row.don_gia) : null,
    thanh_tien: row.thanh_tien != null ? Number(row.thanh_tien) : null,
    trang_thai: row.trang_thai as TrangThaiHopDong,
    ghi_chu: row.ghi_chu,
    hinh_anh_urls: Array.isArray(row.hinh_anh_urls)
      ? (row.hinh_anh_urls as unknown[]).filter((s): s is string => typeof s === 'string')
      : [],
    id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : null,
    ten_nguoi_tao: row.ref_ten_nguoi_tao ?? undefined,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
    tong_da_thanh_toan: tong,
    so_dot_thanh_toan: numFromSummary(row.so_dot_thanh_toan),
    tong_cay_da_giao: numFromSummary(row.tong_cay_da_giao),
    tien_con_lai: numFromSummary(row.tien_con_lai),
    cay_con_lai: numFromSummary(row.cay_con_lai),
    tien_coc: numFromSummary(row.tien_coc),
    coc_da_tru: numFromSummary(row.coc_da_tru),
    coc_con_lai: numFromSummary(row.coc_con_lai),
    chi_tiet: enrich?.chi_tiet,
  };
}

function rowToChiTiet(row: ChiTietDbRow, idHopStr: string): HopDongChiTiet {
  return {
    id: String(row.id),
    id_hop_dong: idHopStr,
    ngay: row.ngay,
    ten_dot: row.ten_dot,
    so_tien: row.so_tien != null ? Number(row.so_tien) : null,
    so_cay_thuc_nhan: row.so_cay_thuc_nhan != null ? Number(row.so_cay_thuc_nhan) : null,
    loai_dot: row.loai_dot === LOAI_DOT.COC ? LOAI_DOT.COC : LOAI_DOT.THANH_TOAN,
    tien_tru_coc: Number(row.tien_tru_coc) || 0,
    ghi_chu: row.ghi_chu,
    id_chi_nhanh: row.id_chi_nhanh != null ? String(row.id_chi_nhanh) : null,
    id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : null,
    tg_tao: row.tg_tao,
    tg_cap_nhat: row.tg_cap_nhat,
  };
}

/** Cột ghi được của một dòng (chung insert/update); dòng cọc chuẩn hoá về 0 cây, 0 trừ cọc. */
function lineToCtFields(line: HopDongChiTietLineValues) {
  const c = chuanHoaDongTheoLoai(line);
  return {
    ngay: c.ngay?.trim() || null,
    ten_dot: c.ten_dot?.trim() || null,
    so_tien: c.so_tien != null ? Number(c.so_tien) : null,
    so_cay_thuc_nhan: c.so_cay_thuc_nhan != null ? Number(c.so_cay_thuc_nhan) : null,
    loai_dot: c.loai_dot,
    tien_tru_coc: Number(c.tien_tru_coc) || 0,
    ghi_chu: c.ghi_chu?.trim() || null,
    id_chi_nhanh: toNum(c.id_chi_nhanh ?? undefined),
  };
}

function lineToCtPayload(
  idHopNum: number,
  c: HopDongChiTietLineValues,
  idNguoiTaoNum: number | null
) {
  return {
    id_hop_dong: idHopNum,
    ...lineToCtFields(c),
    id_nguoi_tao: idNguoiTaoNum != null && Number.isFinite(idNguoiTaoNum) ? idNguoiTaoNum : null,
  };
}

/** Cột tham gia ô tìm kiếm ở server. */
const HOP_DONG_SEARCH_SPEC = {
  text: ['ma_hop_dong', 'ten_hop_dong', 'ten_nha_cung_cap', 'noi_dung', 'ghi_chu', 'trang_thai'],
  numeric: ['id', 'so_luong_cay', 'thanh_tien'],
  dates: ['ngay'],
} as const;

/** Lọc + sắp xếp dùng chung cho trang danh sách và cho lượt tải phục vụ xuất file. */
function applyHopDongListQuery<Q extends PgFilterable>(q: Q, query: HopDongListServerQuery): Q {
  let sel = q;

  if (query.trangThai.length > 0) sel = sel.in('trang_thai', query.trangThai);
  if (query.nccIds.length > 0) {
    sel = sel.in('id_nha_cung_cap', query.nccIds.map(Number).filter(Number.isFinite));
  }
  if (query.nguoiTaoIds.length > 0) {
    sel = sel.in('id_nguoi_tao', query.nguoiTaoIds.map(Number).filter(Number.isFinite));
  }
  if (query.dateFrom) sel = sel.gte('ngay', query.dateFrom);
  if (query.dateTo) sel = sel.lte('ngay', query.dateTo);

  sel = applyPostgrestSearch(sel, query.searchTerm, HOP_DONG_SEARCH_SPEC);

  const dbSortable = query.sortColumn != null && HOP_DONG_SORTABLE_DB_COLUMNS.has(query.sortColumn);
  const sortCol = dbSortable ? query.sortColumn! : HOP_DONG_SORT_MAC_DINH.column;
  const ascending = dbSortable ? query.sortDirection !== 'desc' : HOP_DONG_SORT_MAC_DINH.ascending;

  return sel.order(sortCol, { ascending, nullsFirst: false }).order('id', { ascending: false });
}

/** Tổng hợp chi tiết (số đợt / tiền / cây) cho đúng các hợp đồng trong trang. */
async function ctAggChoIds(ids: number[]): Promise<Map<number, CtAgg>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await db.from(TABLE_CT).select(CT_AGG_SELECT).in('id_hop_dong', ids);
  if (error) throwDbError(error, { resource: `${TABLE_CT}.agg` });
  return buildCtAggMap((data ?? []) as CtAggRow[]);
}

export async function getHopDongPageDb(
  query: HopDongListServerQuery
): Promise<PaginatedTableResult<HopDong>> {
  const result = await fetchTablePage<HopSummaryRow>(query.page, query.pageSize, async (from, to) => {
    const res = await applyHopDongListQuery(
      tachBuilder(db.from(VIEW_SUMMARY).select(VIEW_SUMMARY_SELECT, { count: 'exact' })),
      query
    ).range(from, to);
    return { data: (res.data as unknown as HopSummaryRow[] | null) ?? null, error: res.error, count: res.count };
  });

  const aggMap = await ctAggChoIds(result.data.map((r) => r.id));
  return {
    ...result,
    data: result.data.map((row) => {
      const agg = aggMap.get(row.id) ?? CT_AGG_RONG;
      return rowToHop(enrichSummaryRowWithCtAgg(row, agg));
    }),
  };
}

/** Toàn bộ bản ghi khớp bộ lọc — chỉ gọi khi mở hộp thoại Xuất file. */
export async function fetchAllHopDongForListQuery(query: HopDongListServerQuery): Promise<HopDong[]> {
  const rows = await fetchAllRows<HopSummaryRow>((from, to) =>
    applyHopDongListQuery(tachBuilder(db.from(VIEW_SUMMARY).select(VIEW_SUMMARY_SELECT)), query).range(from, to)
  );
  const aggMap = await ctAggChoIds(rows.map((r) => r.id));
  return rows.map((row) => {
    const agg = aggMap.get(row.id) ?? CT_AGG_RONG;
    return rowToHop(enrichSummaryRowWithCtAgg(row, agg));
  });
}

export async function getAllHopDongDb(): Promise<HopDong[]> {
  const rows = await fetchAllRows<HopSummaryRow>((from, to) =>
    db
      .from(VIEW_SUMMARY)
      .select(VIEW_SUMMARY_SELECT)
      .order('ngay', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .range(from, to)
  );

  const ctRows = await fetchAllRows<CtAggRow>((from, to) =>
    db.from(TABLE_CT).select(CT_AGG_SELECT).order('id', { ascending: true }).range(from, to)
  );
  const aggMap = buildCtAggMap(ctRows);

  return rows.map((row) => {
    const agg = aggMap.get(row.id) ?? CT_AGG_RONG;
    return rowToHop(enrichSummaryRowWithCtAgg(row, agg));
  });
}

export async function getHopDongByIdDb(id: string): Promise<HopDong | null> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;

  const { data: row, error } = await db
    .from(VIEW_SUMMARY)
    .select(VIEW_SUMMARY_SELECT)
    .eq('id', idNum)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;

  const { data: ctRows = [] } = await db
    .from(TABLE_CT)
    .select(CT_SELECT)
    .eq('id_hop_dong', idNum)
    .order('ngay', { ascending: true, nullsFirst: false })
    .order('id', { ascending: true });

  const chi_tiet = (ctRows as ChiTietDbRow[]).map((r) => rowToChiTiet(r, id));
  const hop = rowToHop(row as HopSummaryRow, { chi_tiet });
  return applyAggregatesFromChiTiet(hop);
}

export async function createHopDongDb(data: HopDongFormValues, idNguoiTao: string): Promise<HopDong> {
  const ma = data.ma_hop_dong.trim();
  const { data: existing } = await db.from(TABLE_HOP).select('id').eq('ma_hop_dong', ma).maybeSingle();
  if (existing) throw new Error(i18n.t('hopDong.service.duplicateMa'));

  const nvId = Number(idNguoiTao);
  if (!Number.isFinite(nvId)) throw new Error(i18n.t('hopDong.validation.userRequired'));

  const doiTacList = await getDoiTacRef('nha_cung_cap');
  const nccMap: Record<string, string> = {};
  doiTacList.forEach((d) => {
    nccMap[d.id] = d.ten_ncc;
  });

  const payload = {
    ngay: data.ngay.trim(),
    id_nha_cung_cap: Number(data.id_nha_cung_cap),
    ten_nha_cung_cap: nccMap[data.id_nha_cung_cap] ?? null,
    ma_hop_dong: ma,
    ten_hop_dong: data.ten_hop_dong.trim(),
    noi_dung: data.noi_dung?.trim() || null,
    so_luong_cay: numOrNull(data.so_luong_cay),
    don_gia: numOrNull(data.don_gia),
    thanh_tien: numOrNull(data.thanh_tien),
    trang_thai: data.trang_thai,
    ghi_chu: data.ghi_chu?.trim() || null,
    hinh_anh_urls: Array.isArray(data.hinh_anh_urls) ? data.hinh_anh_urls : [],
    id_nguoi_tao: nvId,
  };

  const { data: inserted, error } = await db.from(TABLE_HOP).insert(payload).select(HOP_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  const idHop = (inserted as HopDbRow).id;
  const idStr = String(idHop);

  const got = await getHopDongByIdDb(idStr);
  if (!got) throw new Error(i18n.t('hopDong.service.notFound'));
  return got;
}

export async function updateHopDongDb(id: string, data: HopDongFormValues): Promise<HopDong> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('hopDong.service.notFound'));

  const { data: oldRow, error: fetchErr } = await db.from(TABLE_HOP).select(HOP_ROW_COLUMNS).eq('id', idNum).maybeSingle();
  if (fetchErr || !oldRow) throw new Error(i18n.t('hopDong.service.notFound'));

  const ma = data.ma_hop_dong.trim();
  const { data: other } = await db.from(TABLE_HOP).select('id').eq('ma_hop_dong', ma).neq('id', idNum).maybeSingle();
  if (other) throw new Error(i18n.t('hopDong.service.duplicateMa'));

  const doiTacList = await getDoiTacRef('nha_cung_cap');
  const nccMap: Record<string, string> = {};
  doiTacList.forEach((d) => {
    nccMap[d.id] = d.ten_ncc;
  });

  const payload = {
    ngay: data.ngay.trim(),
    id_nha_cung_cap: Number(data.id_nha_cung_cap),
    ten_nha_cung_cap: nccMap[data.id_nha_cung_cap] ?? null,
    ma_hop_dong: ma,
    ten_hop_dong: data.ten_hop_dong.trim(),
    noi_dung: data.noi_dung?.trim() || null,
    so_luong_cay: numOrNull(data.so_luong_cay),
    don_gia: numOrNull(data.don_gia),
    thanh_tien: numOrNull(data.thanh_tien),
    trang_thai: data.trang_thai,
    ghi_chu: data.ghi_chu?.trim() || null,
    hinh_anh_urls: Array.isArray(data.hinh_anh_urls) ? data.hinh_anh_urls : [],
  };

  const { error: updateErr } = await db.from(TABLE_HOP).update(payload).eq('id', idNum);
  if (updateErr) throwDbError(updateErr);

  const got = await getHopDongByIdDb(id);
  if (!got) throw new Error(i18n.t('hopDong.service.notFound'));
  return got;
}

export async function updateHopDongTrangThaiDb(
  id: string,
  trang_thai: TrangThaiHopDong,
  ghi_chu: string | null
): Promise<HopDong> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('hopDong.service.notFound'));
  const { error } = await db
    .from(TABLE_HOP)
    .update({ trang_thai, ghi_chu: ghi_chu?.trim() || null })
    .eq('id', idNum);
  if (error) throwDbError(error);
  const got = await getHopDongByIdDb(id);
  if (!got) throw new Error(i18n.t('hopDong.service.notFound'));
  return got;
}

export async function insertHopDongChiTietDb(
  idHopDong: string,
  row: HopDongChiTietLineValues,
  idNguoiTao: string | null
): Promise<HopDongChiTiet> {
  const idHop = Number(idHopDong);
  if (Number.isNaN(idHop)) throw new Error(i18n.t('hopDong.service.notFound'));
  const nv = idNguoiTao != null ? Number(idNguoiTao) : null;
  const payload = lineToCtPayload(idHop, row, nv != null && Number.isFinite(nv) ? nv : null);
  const { data: inserted, error } = await db.from(TABLE_CT).insert(payload).select(CT_SELECT).single();
  if (error) throwDbError(error);
  return rowToChiTiet(inserted as ChiTietDbRow, idHopDong);
}

export async function updateHopDongChiTietDb(idCt: string, row: HopDongChiTietLineValues): Promise<void> {
  const idNum = Number(idCt);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('hopDong.service.notFound'));
  const { data: exists } = await db.from(TABLE_CT).select('id').eq('id', idNum).maybeSingle();
  if (!exists) throw new Error(i18n.t('hopDong.service.notFound'));
  const payload = lineToCtFields(row);
  const { error } = await db.from(TABLE_CT).update(payload).eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deleteHopDongChiTietDb(idCt: string): Promise<void> {
  const idNum = Number(idCt);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('hopDong.service.notFound'));
  const { error } = await db.from(TABLE_CT).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deleteHopDongDb(id: string): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('hopDong.service.notFound'));
  const { error } = await db.from(TABLE_HOP).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deleteHopDongManyDb(ids: string[]): Promise<void> {
  const numIds = ids.map((s) => Number(s)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  const { error } = await db.from(TABLE_HOP).delete().in('id', numIds);
  if (error) throwDbError(error);
}

interface HopLiteRow {
  id: number;
  ma_hop_dong: string;
  ten_hop_dong: string | null;
  ten_nha_cung_cap: string | null;
  id_nha_cung_cap: number;
  trang_thai: string;
}

const HOP_LITE_SELECT = 'id,ma_hop_dong,ten_hop_dong,ten_nha_cung_cap,id_nha_cung_cap,trang_thai';

/** Tất cả dòng thanh toán kèm thông tin hợp đồng cha (tab Thanh toán) */
export async function getAllHopDongChiTietEnrichedDb(): Promise<HopDongChiTietEnriched[]> {
  const [ctRows, hopRows] = await Promise.all([
    fetchAllRows<ChiTietDbRow>((from, to) =>
      db
        .from(TABLE_CT)
        .select(CT_SELECT)
        .order('ngay', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .range(from, to)
    ),
    fetchAllRows<HopLiteRow>((from, to) =>
      db.from(TABLE_HOP).select(HOP_LITE_SELECT).order('id', { ascending: true }).range(from, to)
    ),
  ]);

  const hopMap = new Map<number, HopLiteRow>();
  for (const h of hopRows) hopMap.set(h.id, h);

  return ctRows.map((r) => {
    const hop = hopMap.get(r.id_hop_dong);
    const idHopStr = String(r.id_hop_dong);
    const base = rowToChiTiet(r, idHopStr);
    return {
      ...base,
      ma_hop_dong: hop?.ma_hop_dong ?? null,
      ten_hop_dong: hop?.ten_hop_dong ?? null,
      ten_nha_cung_cap: hop?.ten_nha_cung_cap ?? null,
      id_nha_cung_cap: hop?.id_nha_cung_cap != null ? String(hop.id_nha_cung_cap) : null,
      trang_thai_hop_dong: hop?.trang_thai ?? null,
    };
  });
}
