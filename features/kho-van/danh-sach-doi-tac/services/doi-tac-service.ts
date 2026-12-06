import { db, fetchAllRows, fetchTablePage, type PaginatedTableResult } from '../../../../lib/db';
import { applyPostgrestSearch, type PgFilterable } from '../../../../lib/postgrest-search';
import {
  DOI_TAC_SORTABLE_DB_COLUMNS,
  DOI_TAC_SORT_MAC_DINH,
  type DoiTacListServerQuery,
} from './doi-tac-list-query';
import { getCachedRef, REF_CACHE_KEYS } from '../../../../lib/ref-cache';
import type { DoiTac, LoaiDoiTac, NhomDoiTac, Tag, TrangThaiDoiTac } from '../core/types';
import { TRANG_THAI_DOI_TAC } from '../core/types';
import type { DoiTacFormValues } from '../core/schema';
import i18n from '../../../../lib/i18n';
import { throwDbError } from '../../../../lib/db-errors';

const TABLE_NHOM = 'fp_mh_nhom_doi_tac';
const TABLE_TAG = 'fp_mh_tag_doi_tac';
const TABLE_DOI_TAC = 'fp_mh_danh_sach_doi_tac';

const NHOM_DOI_TAC_COLUMNS = 'id,ma_nhom,ten_nhom,loai,thu_tu,trang_thai,tg_tao,tg_cap_nhat';
const TAG_DOI_TAC_COLUMNS = 'id,ten_tag';
const DOI_TAC_ROW_COLUMNS =
  'id,ma_doi_tac,ten_doi_tac,loai_doi_tac,id_nhom,dia_chi,dien_thoai,email,mo_ta,ngan_hang_bin,so_tai_khoan,chu_tai_khoan,tag_ids,trang_thai,thu_tu,tg_tao,tg_cap_nhat';

/** Row từ DB fp_mh_nhom_doi_tac */
interface NhomRow {
  id: number;
  ma_nhom: string;
  ten_nhom: string;
  loai: string | null;
  thu_tu: number | null;
  trang_thai: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

/** Row từ DB fp_mh_tag_doi_tac */
interface TagRow {
  id: number;
  ten_tag: string;
}

/** Row từ DB fp_mh_danh_sach_doi_tac */
interface DoiTacRow {
  id: number;
  ma_doi_tac: string;
  ten_doi_tac: string;
  loai_doi_tac: string;
  id_nhom: number | null;
  dia_chi: string | null;
  dien_thoai: string | null;
  email: string | null;
  mo_ta: string | null;
  ngan_hang_bin: string | null;
  so_tai_khoan: string | null;
  chu_tai_khoan: string | null;
  tag_ids: number[] | null;
  trang_thai: string | null;
  thu_tu: number | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

function rowToNhom(row: NhomRow): NhomDoiTac {
  const loai = row.loai === 'nha_cung_cap' || row.loai === 'khach_hang' ? row.loai : null;
  return {
    id: String(row.id),
    ma_nhom: row.ma_nhom ?? '',
    ten_nhom: row.ten_nhom ?? '',
    loai: loai ?? undefined,
    thu_tu: row.thu_tu ?? 0,
    trang_thai: (row.trang_thai as NhomDoiTac['trang_thai']) ?? TRANG_THAI_DOI_TAC.DANG_HOAT_DONG,
    tg_tao: row.tg_tao ?? undefined,
    tg_cap_nhat: row.tg_cap_nhat ?? undefined,
  };
}

function rowToTag(row: TagRow): Tag {
  return {
    id: String(row.id),
    ten_tag: row.ten_tag ?? '',
  };
}

function rowToDoiTac(row: DoiTacRow, tenNhom?: string, tenTags?: string[]): DoiTac {
  return {
    id: String(row.id),
    ma_ncc: row.ma_doi_tac ?? '',
    ten_ncc: row.ten_doi_tac ?? '',
    loai_doi_tac: row.loai_doi_tac as LoaiDoiTac,
    id_nhom: row.id_nhom != null ? String(row.id_nhom) : null,
    ten_nhom: tenNhom,
    dia_chi: row.dia_chi ?? undefined,
    dien_thoai: row.dien_thoai ?? undefined,
    email: row.email ?? undefined,
    mo_ta: row.mo_ta ?? undefined,
    ngan_hang_bin: row.ngan_hang_bin ?? undefined,
    so_tai_khoan: row.so_tai_khoan ?? undefined,
    chu_tai_khoan: row.chu_tai_khoan ?? undefined,
    tag_ids: (row.tag_ids ?? []).map(String),
    ten_tags: tenTags,
    trang_thai: (row.trang_thai as DoiTac['trang_thai']) ?? TRANG_THAI_DOI_TAC.DANG_HOAT_DONG,
    thu_tu: row.thu_tu ?? 0,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

/** Enrich danh sách đối tác với ten_nhom, ten_tags từ nhom + tag */
function enrichDoiTacList(
  rows: DoiTacRow[],
  nhomList: NhomDoiTac[],
  tagList: Tag[]
): DoiTac[] {
  const nhomMap: Record<string, string> = {};
  nhomList.forEach((n) => { nhomMap[n.id] = n.ten_nhom; });
  const tagMap: Record<string, string> = {};
  tagList.forEach((t) => { tagMap[t.id] = t.ten_tag; });
  return rows.map((row) => {
    const tenNhom = row.id_nhom != null ? nhomMap[String(row.id_nhom)] : undefined;
    const tenTags = (row.tag_ids ?? []).map((id) => tagMap[String(id)]).filter(Boolean);
    return rowToDoiTac(row, tenNhom, tenTags);
  });
}

// ============ Nhóm đối tác ============

export const getAllNhomDoiTac = async (): Promise<NhomDoiTac[]> => {
  const data = await fetchAllRows<NhomRow>((from, to) =>
    db.from(TABLE_NHOM).select(NHOM_DOI_TAC_COLUMNS).order('thu_tu', { ascending: true }).range(from, to)
  );
  return data.map(rowToNhom);
};

export type NhomDoiTacFormValues = {
  ma_nhom: string;
  ten_nhom: string;
  /** Bắt buộc: nha_cung_cap | khach_hang */
  loai: LoaiDoiTac;
  thu_tu?: number;
  trang_thai: string;
};

export const createNhomDoiTac = async (data: NhomDoiTacFormValues): Promise<NhomDoiTac> => {
  const ma = data.ma_nhom.trim().toUpperCase();
  const { data: existing } = await db.from(TABLE_NHOM).select('id').eq('ma_nhom', ma).maybeSingle();
  if (existing) throw new Error(i18n.t('doiTac.service.duplicateCode'));

  const row = {
    ma_nhom: ma,
    ten_nhom: data.ten_nhom.trim(),
    loai: data.loai,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
    trang_thai: data.trang_thai || null,
  };

  const { data: inserted, error } = await db.from(TABLE_NHOM).insert(row).select(NHOM_DOI_TAC_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToNhom(inserted as NhomRow);
};

export const updateNhomDoiTac = async (id: string, data: NhomDoiTacFormValues): Promise<NhomDoiTac> => {
  const ma = data.ma_nhom.trim().toUpperCase();
  const { data: other } = await db.from(TABLE_NHOM).select('id').eq('ma_nhom', ma).neq('id', Number(id)).maybeSingle();
  if (other) throw new Error(i18n.t('doiTac.service.duplicateCode'));

  const row = {
    ma_nhom: ma,
    ten_nhom: data.ten_nhom.trim(),
    loai: data.loai,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
    trang_thai: data.trang_thai || null,
    tg_cap_nhat: new Date().toISOString(),
  };

  const { data: updated, error } = await db
    .from(TABLE_NHOM)
    .update(row)
    .eq('id', Number(id))
    .select(NHOM_DOI_TAC_COLUMNS)
    .single();
  if (error) throwDbError(error);
  return rowToNhom(updated as NhomRow);
};

export const deleteNhomDoiTac = async (id: string): Promise<void> => {
  const { error } = await db.from(TABLE_NHOM).delete().eq('id', Number(id));
  if (error) throwDbError(error);
};

export const deleteNhomDoiTacMany = async (ids: string[]): Promise<void> => {
  const numIds = ids.map(Number);
  const { error } = await db.from(TABLE_NHOM).delete().in('id', numIds);
  if (error) throwDbError(error);
};

// ============ Tag đối tác ============

export const getAllTag = async (): Promise<Tag[]> => {
  const data = await fetchAllRows<TagRow>((from, to) =>
    db.from(TABLE_TAG).select(TAG_DOI_TAC_COLUMNS).range(from, to)
  );
  return data.map(rowToTag);
};

export const createTag = async (ten_tag: string): Promise<Tag> => {
  const name = ten_tag.trim();
  if (!name) throw new Error(i18n.t('doiTac.validation.tagNameRequired'));
  const { data: existing } = await db
    .from(TABLE_TAG)
    .select(TAG_DOI_TAC_COLUMNS)
    .ilike('ten_tag', name)
    .maybeSingle();
  if (existing) return rowToTag(existing as TagRow);

  const { data: inserted, error } = await db.from(TABLE_TAG).insert({ ten_tag: name }).select(TAG_DOI_TAC_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToTag(inserted as TagRow);
};

export const updateTag = async (id: string, ten_tag: string): Promise<Tag> => {
  const name = ten_tag.trim();
  if (!name) throw new Error(i18n.t('doiTac.validation.tagNameRequired'));
  const { data: updated, error } = await db
    .from(TABLE_TAG)
    .update({ ten_tag: name })
    .eq('id', Number(id))
    .select(TAG_DOI_TAC_COLUMNS)
    .single();
  if (error) throwDbError(error);
  return rowToTag(updated as TagRow);
};

export const deleteTag = async (id: string): Promise<void> => {
  const numId = Number(id);
  const { error: rpcErr } = await db.rpc('remove_tag_from_partners', { p_tag_id: numId });
  if (rpcErr) throwDbError(rpcErr);
  const { error } = await db.from(TABLE_TAG).delete().eq('id', numId);
  if (error) throwDbError(error);
};

export const deleteTagMany = async (ids: string[]): Promise<void> => {
  const numIds = ids.map(Number);
  const { error: rpcErr } = await db.rpc('remove_tags_from_partners', { p_tag_ids: numIds });
  if (rpcErr) throwDbError(rpcErr);
  const { error } = await db.from(TABLE_TAG).delete().in('id', numIds);
  if (error) throwDbError(error);
};

// ============ Danh sách đối tác ============

/** Cột tham gia ô tìm kiếm ở server. */
const DOI_TAC_SEARCH_SPEC = {
  text: [
    'ma_doi_tac',
    'ten_doi_tac',
    'loai_doi_tac',
    'dia_chi',
    'dien_thoai',
    'email',
    'mo_ta',
    'so_tai_khoan',
    'chu_tai_khoan',
    'trang_thai',
  ],
  numeric: ['id', 'thu_tu'],
} as const;

/** Lọc + sắp xếp dùng chung cho trang danh sách và cho lượt tải phục vụ xuất file. */
function applyDoiTacListQuery<Q extends PgFilterable>(q: Q, query: DoiTacListServerQuery): Q {
  let sel = q;

  if (query.loai) sel = sel.eq('loai_doi_tac', query.loai);
  if (query.status.length === 1) {
    sel = sel.eq(
      'trang_thai',
      query.status[0] === 'Active' ? TRANG_THAI_DOI_TAC.DANG_HOAT_DONG : TRANG_THAI_DOI_TAC.NGUNG_HOAT_DONG
    );
  }
  if (query.idNhom.length > 0) sel = sel.in('id_nhom', query.idNhom.map(Number).filter(Number.isFinite));

  sel = applyPostgrestSearch(sel, query.searchTerm, DOI_TAC_SEARCH_SPEC);

  const dbSortable = query.sortColumn != null && DOI_TAC_SORTABLE_DB_COLUMNS.has(query.sortColumn);
  const sortCol = dbSortable ? query.sortColumn! : DOI_TAC_SORT_MAC_DINH.column;
  const ascending = dbSortable ? query.sortDirection !== 'desc' : DOI_TAC_SORT_MAC_DINH.ascending;

  sel = sel.order(sortCol, { ascending });
  if (sortCol === 'thu_tu') sel = sel.order('ma_doi_tac', { ascending: true });
  return sel.order('id', { ascending: false });
}

export async function getDoiTacPage(query: DoiTacListServerQuery): Promise<PaginatedTableResult<DoiTac>> {
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const result = await fetchTablePage<DoiTacRow>(query.page, query.pageSize, async (from, to) => {
    const base = db.from(TABLE_DOI_TAC).select(DOI_TAC_ROW_COLUMNS, { count: 'exact' });
    const res = await applyDoiTacListQuery(base, query).range(from, to);
    return { data: (res.data as unknown as DoiTacRow[] | null) ?? null, error: res.error, count: res.count };
  });
  return { ...result, data: enrichDoiTacList(result.data, nhomList, tagList) };
}

/** Toàn bộ bản ghi khớp bộ lọc — chỉ gọi khi mở hộp thoại Xuất file. */
export async function fetchAllDoiTacForListQuery(query: DoiTacListServerQuery): Promise<DoiTac[]> {
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const rows = await fetchAllRows<DoiTacRow>((from, to) => {
    const base = db.from(TABLE_DOI_TAC).select(DOI_TAC_ROW_COLUMNS);
    return applyDoiTacListQuery(base, query).range(from, to);
  });
  return enrichDoiTacList(rows, nhomList, tagList);
}

/**
 * Tóm tắt toàn bộ đối tác (5 cột) — chip lọc phải đếm trên TOÀN BỘ dữ liệu và
 * form cần số thứ tự kế tiếp, nhưng không cần tải cả bảng như trước.
 */
export async function getDoiTacTomTat(): Promise<DoiTacTomTat[]> {
  const rows = await fetchAllRows<{
    id: number;
    loai_doi_tac: string;
    id_nhom: number | null;
    trang_thai: string | null;
    thu_tu: number | null;
  }>((from, to) =>
    db.from(TABLE_DOI_TAC).select('id,loai_doi_tac,id_nhom,trang_thai,thu_tu').range(from, to)
  );
  return rows.map((r) => ({
    id: String(r.id),
    loai_doi_tac: r.loai_doi_tac as DoiTac['loai_doi_tac'],
    id_nhom: r.id_nhom != null ? String(r.id_nhom) : null,
    trang_thai: (r.trang_thai as DoiTac['trang_thai']) ?? TRANG_THAI_DOI_TAC.DANG_HOAT_DONG,
    thu_tu: r.thu_tu ?? 0,
  }));
}

export interface DoiTacTomTat {
  id: string;
  loai_doi_tac: DoiTac['loai_doi_tac'];
  id_nhom: string | null;
  trang_thai: DoiTac['trang_thai'];
  thu_tu: number;
}

export const getAllDoiTac = async (loai?: LoaiDoiTac): Promise<DoiTac[]> => {
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const list = await fetchAllRows<DoiTacRow>((from, to) => {
    let q = db
      .from(TABLE_DOI_TAC)
      .select(DOI_TAC_ROW_COLUMNS)
      .order('thu_tu', { ascending: true })
      .order('ma_doi_tac', { ascending: true })
      .range(from, to);
    if (loai) q = q.eq('loai_doi_tac', loai);
    return q;
  });
  return enrichDoiTacList(list, nhomList, tagList);
};

/** Đối tác tối thiểu (không enrich nhóm/tag) — map tên NCC/KH trong phiếu kho. */
export type DoiTacRefLite = {
  id: string;
  ma_ncc: string;
  ten_ncc: string;
  loai_doi_tac: LoaiDoiTac;
  trang_thai: TrangThaiDoiTac;
};

export const getDoiTacRef = async (loai?: LoaiDoiTac): Promise<DoiTacRefLite[]> => {
  return getCachedRef(REF_CACHE_KEYS.doiTac(loai), async () => {
    const list = await fetchAllRows<Pick<DoiTacRow, 'id' | 'ma_doi_tac' | 'ten_doi_tac' | 'loai_doi_tac' | 'trang_thai'>>((from, to) => {
      let q = db
        .from(TABLE_DOI_TAC)
        .select('id, ma_doi_tac, ten_doi_tac, loai_doi_tac, trang_thai')
        .order('thu_tu', { ascending: true })
        .order('ma_doi_tac', { ascending: true })
        .range(from, to);
      if (loai) q = q.eq('loai_doi_tac', loai);
      return q;
    });
    return list.map((row) => ({
      id: String(row.id),
      ma_ncc: row.ma_doi_tac ?? '',
      ten_ncc: row.ten_doi_tac ?? '',
      loai_doi_tac: row.loai_doi_tac as LoaiDoiTac,
      trang_thai: (row.trang_thai as TrangThaiDoiTac) ?? TRANG_THAI_DOI_TAC.DANG_HOAT_DONG,
    }));
  });
};

export const getDoiTacById = async (id: string): Promise<DoiTac | null> => {
  const { data: row, error } = await db
    .from(TABLE_DOI_TAC)
    .select(DOI_TAC_ROW_COLUMNS)
    .eq('id', Number(id))
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const [enriched] = enrichDoiTacList([row as DoiTacRow], nhomList, tagList);
  return enriched;
};

export const createDoiTac = async (data: DoiTacFormValues): Promise<DoiTac> => {
  const code = data.ma_ncc.trim().toUpperCase();
  const { data: existing } = await db.from(TABLE_DOI_TAC).select('id').eq('ma_doi_tac', code).maybeSingle();
  if (existing) throw new Error(i18n.t('doiTac.service.duplicateCode'));

  const row = {
    ma_doi_tac: code,
    ten_doi_tac: data.ten_ncc.trim(),
    loai_doi_tac: data.loai_doi_tac,
    id_nhom: data.id_nhom && data.id_nhom.trim() ? Number(data.id_nhom) : null,
    dia_chi: data.dia_chi?.trim() || null,
    dien_thoai: data.dien_thoai?.trim() || null,
    email: data.email?.trim() || null,
    mo_ta: data.mo_ta?.trim() || null,
    ngan_hang_bin: data.ngan_hang_bin?.trim() || null,
    so_tai_khoan: data.so_tai_khoan?.trim() || null,
    chu_tai_khoan: data.chu_tai_khoan?.trim() || null,
    tag_ids: Array.isArray(data.tag_ids) ? data.tag_ids.map(Number).filter((n) => !Number.isNaN(n)) : [],
    trang_thai: data.trang_thai || null,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
  };

  const { data: inserted, error } = await db.from(TABLE_DOI_TAC).insert(row).select(DOI_TAC_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const [enriched] = enrichDoiTacList([inserted as DoiTacRow], nhomList, tagList);
  return enriched;
};

export const updateDoiTac = async (id: string, data: DoiTacFormValues): Promise<DoiTac> => {
  const code = data.ma_ncc.trim().toUpperCase();
  const numId = Number(id);
  const { data: other } = await db
    .from(TABLE_DOI_TAC)
    .select('id')
    .eq('ma_doi_tac', code)
    .neq('id', numId)
    .maybeSingle();
  if (other) throw new Error(i18n.t('doiTac.service.duplicateCode'));

  const row = {
    ma_doi_tac: code,
    ten_doi_tac: data.ten_ncc.trim(),
    loai_doi_tac: data.loai_doi_tac,
    id_nhom: data.id_nhom && data.id_nhom.trim() ? Number(data.id_nhom) : null,
    dia_chi: data.dia_chi?.trim() || null,
    dien_thoai: data.dien_thoai?.trim() || null,
    email: data.email?.trim() || null,
    mo_ta: data.mo_ta?.trim() || null,
    ngan_hang_bin: data.ngan_hang_bin?.trim() || null,
    so_tai_khoan: data.so_tai_khoan?.trim() || null,
    chu_tai_khoan: data.chu_tai_khoan?.trim() || null,
    tag_ids: Array.isArray(data.tag_ids) ? data.tag_ids.map(Number).filter((n) => !Number.isNaN(n)) : [],
    trang_thai: data.trang_thai || null,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
    tg_cap_nhat: new Date().toISOString(),
  };

  const { data: updated, error } = await db
    .from(TABLE_DOI_TAC)
    .update(row)
    .eq('id', numId)
    .select(DOI_TAC_ROW_COLUMNS)
    .single();
  if (error) throwDbError(error);
  const [nhomList, tagList] = await Promise.all([getAllNhomDoiTac(), getAllTag()]);
  const [enriched] = enrichDoiTacList([updated as DoiTacRow], nhomList, tagList);
  return enriched;
};

export const deleteDoiTac = async (id: string): Promise<void> => {
  const { error } = await db.from(TABLE_DOI_TAC).delete().eq('id', Number(id));
  if (error) throwDbError(error);
};

export const deleteDoiTacMany = async (ids: string[]): Promise<void> => {
  const numIds = ids.map(Number);
  const { error } = await db.from(TABLE_DOI_TAC).delete().in('id', numIds);
  if (error) throwDbError(error);
};

/** Kích hoạt / ngừng nhiều đối tác — một lệnh UPDATE chỉ chạm cột trạng thái. */
export const updateDoiTacStatusMany = async (ids: string[], status: TrangThaiDoiTac): Promise<void> => {
  const numIds = ids.map(Number).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  const { error } = await db
    .from(TABLE_DOI_TAC)
    .update({ trang_thai: status, tg_cap_nhat: new Date().toISOString() })
    .in('id', numIds);
  if (error) throwDbError(error);
};
