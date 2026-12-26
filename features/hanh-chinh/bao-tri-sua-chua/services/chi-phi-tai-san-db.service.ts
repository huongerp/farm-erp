/**
 * Service chi phí tài sản – đọc/ghi DB.
 * Bảng: fp_ts_chi_phi_tai_san (phiếu), fp_ts_trang_thai_chi_phi_tai_san (thiết lập trạng thái).
 * Map: id_trang_thai + ten_trang_thai (DB) <-> trang_thai enum (app: cho_duyet | da_duyet | khong_duyet | trich_quy | da_thanh_toan).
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
  BTSC_SORTABLE_DB_COLUMNS,
  BTSC_SORT_MAC_DINH,
  type BaoTriSuaChuaListServerQuery,
} from './bao-tri-sua-chua-list-query';
import { formatDate, formatDateShort } from '../../../../lib/utils';
import type { PhieuBaoTriSuaChua, PhieuBaoTriSuaChuaCreate } from '../core/types';
import type { TrangThaiPhieu } from '../core/types';
import type { ThongTinDuyet } from '../core/duyet';
import i18n from '../../../../lib/i18n';

const TABLE_PHIEU = 'fp_ts_chi_phi_tai_san';
const TABLE_TRANG_THAI = 'fp_ts_trang_thai_chi_phi_tai_san';
const TABLE_TAI_SAN = 'fp_ts_tai_san';
const TABLE_NHAN_VIEN = 'fp_var_nhan_vien';

const PHIEU_CHI_PHI_ROW_COLUMNS =
  'id,ma_phieu,ngay,id_tai_san,ma_tai_san,ten_tai_san,id_chi_nhanh,ten_chi_nhanh,id_hang_muc,ten_hang_muc,mo_ta,so_tien,so_lit,so_km,id_lich_bao_duong,ngay_bao_duong_xong,id_nha_cung_cap,ten_nha_cung_cap,ghi_chu,id_trang_thai,ten_trang_thai,nguoi_duyet,id_nguoi_duyet,tg_duyet,id_nguoi_tao,ten_nguoi_tao,tg_tao,tg_cap_nhat';

const RPC_NEXT_MA_PHIEU = 'get_next_ma_phieu_chi_phi_tai_san';

async function fetchNextMaPhieu(): Promise<string> {
  const { data, error } = await db.rpc(RPC_NEXT_MA_PHIEU);
  if (error) throwDbError(error);
  if (typeof data !== 'string' || !data.trim()) {
    throw new Error('get_next_ma_phieu_chi_phi_tai_san did not return string');
  }
  return data.trim();
}

function parseNguoiTaoDbId(idNguoiTao: string): number | null {
  const t = idNguoiTao.trim();
  if (!t || !/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return Number.isNaN(n) ? null : n;
}

/** Lấy mã/tên tài sản hiện tại để lưu tắt trên phiếu và đồng bộ khi sửa phiếu */
async function fetchTaiSanMaTen(idTaiSan: string): Promise<{ ma_tai_san: string; ten_tai_san: string } | null> {
  const n = parseInt(idTaiSan, 10);
  if (Number.isNaN(n)) return null;
  const { data, error } = await db
    .from(TABLE_TAI_SAN)
    .select('ma_tai_san, ten_tai_san')
    .eq('id', n)
    .maybeSingle();
  if (error || !data) return null;
  return {
    ma_tai_san: data.ma_tai_san != null ? String(data.ma_tai_san) : '',
    ten_tai_san: data.ten_tai_san != null ? String(data.ten_tai_san) : '',
  };
}

/** id + tên chi nhánh lưu tắt trên phiếu (id rỗng / không phải số → null). */
function chiNhanhPayload(data: PhieuBaoTriSuaChuaCreate): { id_chi_nhanh: number | null; ten_chi_nhanh: string | null } {
  const n = data.id_chi_nhanh ? parseInt(data.id_chi_nhanh, 10) : NaN;
  if (Number.isNaN(n)) return { id_chi_nhanh: null, ten_chi_nhanh: null };
  return { id_chi_nhanh: n, ten_chi_nhanh: data.ten_chi_nhanh?.trim() || null };
}

/** id + tên nhà cung cấp lưu tắt (không chọn → cả hai null, để bỏ chọn khi sửa). */
function nhaCungCapPayload(data: PhieuBaoTriSuaChuaCreate): { id_nha_cung_cap: number | null; ten_nha_cung_cap: string | null } {
  const n = data.id_nha_cung_cap ? parseInt(data.id_nha_cung_cap, 10) : NaN;
  if (Number.isNaN(n)) return { id_nha_cung_cap: null, ten_nha_cung_cap: null };
  return { id_nha_cung_cap: n, ten_nha_cung_cap: data.ten_nha_cung_cap?.trim() || null };
}

/** Lịch bảo dưỡng + ngày xong; bỏ chọn lịch thì ngày xong cũng trống. */
function lichBaoDuongPayload(data: PhieuBaoTriSuaChuaCreate): {
  id_lich_bao_duong: number | null;
  ngay_bao_duong_xong: string | null;
} {
  if (!data.id_lich_bao_duong) return { id_lich_bao_duong: null, ngay_bao_duong_xong: null };
  return { id_lich_bao_duong: Number(data.id_lich_bao_duong), ngay_bao_duong_xong: data.ngay_bao_duong_xong || null };
}

/** Cột người duyệt; không có thông tin duyệt → để trống (phiếu mới). */
function duyetPayload(duyet: ThongTinDuyet | null | undefined): {
  id_nguoi_duyet: number | null;
  nguoi_duyet: string | null;
  tg_duyet: string | null;
} {
  const n = duyet?.id_nguoi_duyet ? parseInt(duyet.id_nguoi_duyet, 10) : NaN;
  return {
    id_nguoi_duyet: Number.isNaN(n) ? null : n,
    nguoi_duyet: duyet?.nguoi_duyet?.trim() || null,
    tg_duyet: duyet?.tg_duyet ?? null,
  };
}

/** Map id_trang_thai (DB) -> TrangThaiPhieu (app). Seed: 1=CHO_DUYET, 2=DA_DUYET, 3=KHONG_DUYET, 4=TRICH_QUY (migration 079), 5=DA_THANH_TOAN (migration 104) */
const ID_TO_TRANG_THAI: Record<number, TrangThaiPhieu> = {
  1: 'cho_duyet',
  2: 'da_duyet',
  3: 'khong_duyet',
  4: 'trich_quy',
  5: 'da_thanh_toan',
};

const TRANG_THAI_TO_ID: Record<TrangThaiPhieu, number> = {
  cho_duyet: 1,
  da_duyet: 2,
  khong_duyet: 3,
  trich_quy: 4,
  da_thanh_toan: 5,
};

function idTrangThaiToEnum(id: number): TrangThaiPhieu {
  return ID_TO_TRANG_THAI[id] ?? 'cho_duyet';
}

interface DbPhieuRow {
  id: number;
  ma_phieu: string;
  ngay: string;
  id_tai_san: number;
  ma_tai_san: string | null;
  ten_tai_san: string | null;
  id_chi_nhanh: number | null;
  ten_chi_nhanh: string | null;
  id_hang_muc: string;
  ten_hang_muc: string | null;
  mo_ta: string;
  so_tien: number;
  so_lit: number | string | null;
  so_km: number | string | null;
  id_lich_bao_duong: number | null;
  ngay_bao_duong_xong: string | null;
  id_nha_cung_cap: number | null;
  ten_nha_cung_cap: string | null;
  ghi_chu: string | null;
  id_trang_thai: number;
  ten_trang_thai: string | null;
  nguoi_duyet: string | null;
  id_nguoi_duyet: number | null;
  tg_duyet: string | null;
  id_nguoi_tao: number | null;
  ten_nguoi_tao: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

/** Tìm nhanh theo mọi trường hiển thị / xuất (không phân biệt hoa thường). */
function phieuMatchesSearchQuery(p: PhieuBaoTriSuaChua, qRaw: string): boolean {
  const q = qRaw.trim().toLowerCase();
  if (!q) return true;

  const ngayDisp = [p.ngay, formatDate(p.ngay), formatDateShort(p.ngay)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const tien = p.so_tien ?? 0;
  const tienStr = String(tien).toLowerCase();
  const tienLocale = tien.toLocaleString('vi-VN').toLowerCase().replace(/\s/g, '');
  const statusLabels = Object.values(ID_TO_TRANG_THAI).map((k) =>
    String(i18n.t(`baoTriSuaChua.trangThai.${k}`)).toLowerCase()
  );

  const haystack = [
    p.id,
    p.ma_phieu,
    ngayDisp,
    p.id_tai_san,
    p.ma_tai_san,
    p.ten_tai_san,
    p.ten_chi_nhanh,
    p.id_hang_muc,
    p.ten_hang_muc,
    p.mo_ta,
    tienStr,
    tienLocale,
    p.ten_nha_cung_cap,
    p.ghi_chu,
    p.trang_thai,
    ...statusLabels,
    p.nguoi_duyet,
    p.ten_nguoi_tao,
    p.id_nguoi_tao,
  ]
    .filter((x) => x != null && String(x).trim() !== '')
    .map((x) => String(x).toLowerCase())
    .join(' ');

  return haystack.includes(q);
}

function rowToPhieu(row: DbPhieuRow): PhieuBaoTriSuaChua {
  return {
    id: String(row.id),
    ma_phieu: row.ma_phieu,
    ngay: row.ngay,
    id_tai_san: String(row.id_tai_san),
    ma_tai_san: row.ma_tai_san ?? undefined,
    ten_tai_san: row.ten_tai_san ?? undefined,
    id_chi_nhanh: row.id_chi_nhanh != null ? String(row.id_chi_nhanh) : null,
    ten_chi_nhanh: row.ten_chi_nhanh ?? null,
    id_hang_muc: String(row.id_hang_muc),
    ten_hang_muc: row.ten_hang_muc ?? undefined,
    mo_ta: row.mo_ta,
    so_tien: Number(row.so_tien),
    so_lit: row.so_lit != null ? Number(row.so_lit) : null,
    so_km: row.so_km != null ? Number(row.so_km) : null,
    id_lich_bao_duong: row.id_lich_bao_duong != null ? String(row.id_lich_bao_duong) : null,
    ngay_bao_duong_xong: row.ngay_bao_duong_xong ?? null,
    id_nha_cung_cap: row.id_nha_cung_cap != null ? String(row.id_nha_cung_cap) : null,
    ten_nha_cung_cap: row.ten_nha_cung_cap ?? null,
    ghi_chu: row.ghi_chu ?? null,
    trang_thai: idTrangThaiToEnum(row.id_trang_thai),
    nguoi_duyet: row.nguoi_duyet ?? null,
    id_nguoi_duyet: row.id_nguoi_duyet != null ? String(row.id_nguoi_duyet) : null,
    tg_duyet: row.tg_duyet ?? null,
    id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : '',
    ten_nguoi_tao: row.ten_nguoi_tao ?? null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

export interface GetPhieuChiPhiListParams {
  q?: string;
  hang_muc?: string[];
  dateFrom?: string;
  dateTo?: string;
  id_tai_san?: string | string[];
}

/** Cột tham gia ô tìm kiếm ở server. */
const BTSC_SEARCH_SPEC = {
  text: [
    'ma_phieu',
    'ma_tai_san',
    'ten_tai_san',
    'ten_chi_nhanh',
    'ten_hang_muc',
    'mo_ta',
    'ten_nha_cung_cap',
    'ghi_chu',
    'ten_trang_thai',
    'nguoi_duyet',
    'ten_nguoi_tao',
  ],
  numeric: ['id', 'so_tien', 'so_lit', 'so_km'],
  dates: ['ngay'],
} as const;

/** Lọc + sắp xếp dùng chung cho trang danh sách và cho lượt tải phục vụ xuất file. */
function applyBtscListQuery<Q extends PgFilterable>(q: Q, query: BaoTriSuaChuaListServerQuery): Q {
  let sel = q;

  if (query.idTaiSan.length > 0) {
    sel = sel.in('id_tai_san', query.idTaiSan.map(Number).filter(Number.isFinite));
  }
  if (query.idChiNhanh.length > 0) {
    sel = sel.in('id_chi_nhanh', query.idChiNhanh.map(Number).filter(Number.isFinite));
  }
  if (query.hangMuc.length > 0) sel = sel.in('id_hang_muc', query.hangMuc);
  if (query.trangThai.length > 0) {
    // Chip lọc gửi enum app (cho_duyet…) → đổi sang id số của cột id_trang_thai.
    const ids = query.trangThai
      .map((k) => TRANG_THAI_TO_ID[k as TrangThaiPhieu])
      .filter((n): n is number => n !== undefined);
    sel = sel.in('id_trang_thai', ids);
  }
  if (query.idNguoiTao.length > 0) {
    sel = sel.in('id_nguoi_tao', query.idNguoiTao.map(Number).filter(Number.isFinite));
  }
  if (query.ngayFrom) sel = sel.gte('ngay', query.ngayFrom);
  if (query.ngayTo) sel = sel.lte('ngay', query.ngayTo);

  // Phạm vi xem: phiếu do mình tạo HOẶC phiếu của tài sản mình được xem.
  if (query.idTaiSanChoPhep != null) {
    const ids = query.idTaiSanChoPhep.map(Number).filter(Number.isFinite);
    const me = query.idNguoiTaoCuaToi != null ? Number(query.idNguoiTaoCuaToi) : NaN;
    const veChuoi: string[] = [];
    if (Number.isFinite(me)) veChuoi.push(`id_nguoi_tao.eq.${me}`);
    if (ids.length > 0) veChuoi.push(`id_tai_san.in.(${ids.join(',')})`);
    sel = veChuoi.length > 0 ? sel.or(veChuoi.join(',')) : sel.eq('id', -1);
  }

  sel = applyPostgrestSearch(sel, query.searchTerm, BTSC_SEARCH_SPEC);

  const dbSortable = query.sortColumn != null && BTSC_SORTABLE_DB_COLUMNS.has(query.sortColumn);
  const sortCol = dbSortable ? query.sortColumn! : BTSC_SORT_MAC_DINH.column;
  const ascending = dbSortable ? query.sortDirection !== 'desc' : BTSC_SORT_MAC_DINH.ascending;

  return sel.order(sortCol, { ascending }).order('id', { ascending: false });
}

export async function getPhieuChiPhiPageDb(
  query: BaoTriSuaChuaListServerQuery
): Promise<PaginatedTableResult<PhieuBaoTriSuaChua>> {
  const result = await fetchTablePage<DbPhieuRow>(query.page, query.pageSize, async (from, to) => {
    const res = await applyBtscListQuery(
      tachBuilder(db.from(TABLE_PHIEU).select(PHIEU_CHI_PHI_ROW_COLUMNS, { count: 'exact' })),
      query
    ).range(from, to);
    return { data: (res.data as unknown as DbPhieuRow[] | null) ?? null, error: res.error, count: res.count };
  });
  return { ...result, data: result.data.map((r) => rowToPhieu(r)) };
}

/** Toàn bộ bản ghi khớp bộ lọc — chỉ gọi khi mở hộp thoại Xuất file. */
export async function fetchAllPhieuChiPhiForListQuery(
  query: BaoTriSuaChuaListServerQuery
): Promise<PhieuBaoTriSuaChua[]> {
  const rows = await fetchAllRows<DbPhieuRow>((from, to) =>
    applyBtscListQuery(tachBuilder(db.from(TABLE_PHIEU).select(PHIEU_CHI_PHI_ROW_COLUMNS)), query).range(from, to)
  );
  return rows.map((r) => rowToPhieu(r));
}

export async function getPhieuChiPhiListDb(
  params: GetPhieuChiPhiListParams = {}
): Promise<PhieuBaoTriSuaChua[]> {
  let query = db
    .from(TABLE_PHIEU)
    .select(PHIEU_CHI_PHI_ROW_COLUMNS)
    .order('ngay', { ascending: false })
    .order('ma_phieu', { ascending: false })
    .order('id', { ascending: false });

  if (params.id_tai_san !== undefined) {
    const ids = Array.isArray(params.id_tai_san) ? params.id_tai_san : [params.id_tai_san];
    const numIds = ids.map((x) => parseInt(x, 10)).filter((n) => !Number.isNaN(n));
    if (numIds.length > 0) query = query.in('id_tai_san', numIds);
  }
  if (params.hang_muc && params.hang_muc.length > 0) {
    query = query.in('id_hang_muc', params.hang_muc);
  }
  if (params.dateFrom) {
    query = query.gte('ngay', params.dateFrom);
  }
  if (params.dateTo) {
    query = query.lte('ngay', params.dateTo);
  }

  const { data, error } = await query;
  if (error) throwDbError(error);
  let list = (data ?? []).map((r) => rowToPhieu(r as DbPhieuRow));

  if (params.q?.trim()) {
    const q = params.q.trim();
    list = list.filter((p) => phieuMatchesSearchQuery(p, q));
  }

  return list;
}

export async function getPhieuChiPhiByIdDb(id: string): Promise<PhieuBaoTriSuaChua | null> {
  const numId = parseInt(id, 10);
  if (Number.isNaN(numId)) return null;
  const { data, error } = await db.from(TABLE_PHIEU).select(PHIEU_CHI_PHI_ROW_COLUMNS).eq('id', numId).single();
  if (error || !data) return null;
  return rowToPhieu(data as DbPhieuRow);
}

/** Phiếu gắn một lịch bảo dưỡng (nhật ký của lịch đó), mới nhất trước. */
export async function getPhieuTheoLichDb(idLich: string): Promise<PhieuBaoTriSuaChua[]> {
  const rows = await fetchAllRows<DbPhieuRow>((from, to) =>
    db
      .from(TABLE_PHIEU)
      .select(PHIEU_CHI_PHI_ROW_COLUMNS)
      .eq('id_lich_bao_duong', Number(idLich))
      .order('id', { ascending: false })
      .range(from, to)
  );
  return rows.map(rowToPhieu);
}

export async function createPhieuChiPhiDb(
  data: PhieuBaoTriSuaChuaCreate,
  id_nguoi_tao: string,
  options?: { ten_nguoi_tao?: string | null }
): Promise<PhieuBaoTriSuaChua> {
  const idTrangThai = data.trang_thai ? TRANG_THAI_TO_ID[data.trang_thai] : 1;
  const taiSan = await fetchTaiSanMaTen(data.id_tai_san);
  const idNguoiNum = parseNguoiTaoDbId(id_nguoi_tao);
  let tenNguoi = options?.ten_nguoi_tao?.trim() || null;
  if (!tenNguoi && idNguoiNum != null) {
    const { data: nv } = await db
      .from(TABLE_NHAN_VIEN)
      .select('ho_va_ten')
      .eq('id', idNguoiNum)
      .maybeSingle();
    tenNguoi = (nv as { ho_va_ten?: string } | null)?.ho_va_ten?.trim() || null;
  }
  const ma_phieu = await fetchNextMaPhieu();
  const payload = {
    ma_phieu,
    ngay: data.ngay,
    id_tai_san: parseInt(data.id_tai_san, 10),
    ma_tai_san: taiSan?.ma_tai_san || null,
    ten_tai_san: taiSan?.ten_tai_san || null,
    ...chiNhanhPayload(data),
    id_hang_muc: data.id_hang_muc,
    ten_hang_muc: data.ten_hang_muc?.trim() || null,
    mo_ta: data.mo_ta.trim(),
    so_tien: data.so_tien,
    so_lit: data.so_lit ?? null,
    so_km: data.so_km ?? null,
    ...lichBaoDuongPayload(data),
    ...nhaCungCapPayload(data),
    ghi_chu: data.ghi_chu?.trim() ?? null,
    id_trang_thai: idTrangThai,
    ten_trang_thai: null,
    ...duyetPayload(data.duyet),
    id_nguoi_tao: idNguoiNum,
    ten_nguoi_tao: tenNguoi,
  };
  const { data: inserted, error } = await db.from(TABLE_PHIEU).insert(payload).select(PHIEU_CHI_PHI_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToPhieu(inserted as DbPhieuRow);
}

export async function updatePhieuChiPhiDb(
  id: string,
  data: PhieuBaoTriSuaChuaCreate
): Promise<PhieuBaoTriSuaChua> {
  const numId = parseInt(id, 10);
  if (Number.isNaN(numId)) throw new Error(i18n.t('baoTriSuaChua.service.notFound', { defaultValue: 'Phiếu không tồn tại' }));
  const idTrangThai = data.trang_thai != null ? TRANG_THAI_TO_ID[data.trang_thai] : undefined;
  const taiSan = await fetchTaiSanMaTen(data.id_tai_san);
  const payload: Record<string, unknown> = {
    ngay: data.ngay,
    id_tai_san: parseInt(data.id_tai_san, 10),
    ma_tai_san: taiSan?.ma_tai_san || null,
    ten_tai_san: taiSan?.ten_tai_san || null,
    ...chiNhanhPayload(data),
    id_hang_muc: data.id_hang_muc,
    ten_hang_muc: data.ten_hang_muc?.trim() || null,
    mo_ta: data.mo_ta.trim(),
    so_tien: data.so_tien,
    so_lit: data.so_lit ?? null,
    so_km: data.so_km ?? null,
    ...lichBaoDuongPayload(data),
    ...nhaCungCapPayload(data),
    ghi_chu: data.ghi_chu?.trim() ?? null,
  };
  if (idTrangThai !== undefined) payload.id_trang_thai = idTrangThai;
  // Chỉ ghi người duyệt khi trạng thái đổi — sửa nội dung phiếu không xoá người đã duyệt.
  if (data.duyet) Object.assign(payload, duyetPayload(data.duyet));

  const { error } = await db.from(TABLE_PHIEU).update(payload).eq('id', numId);
  if (error) throwDbError(error);
  const { data: updated, error: err2 } = await db.from(TABLE_PHIEU).select(PHIEU_CHI_PHI_ROW_COLUMNS).eq('id', numId).single();
  if (err2 || !updated) throw new Error(i18n.t('baoTriSuaChua.service.notFound', { defaultValue: 'Phiếu không tồn tại' }));
  return rowToPhieu(updated as DbPhieuRow);
}

/**
 * Duyệt / không duyệt hàng loạt — một lệnh UPDATE, chỉ ăn vào phiếu còn Chờ duyệt
 * (phiếu đã xử lý giữ nguyên người duyệt cũ). Không đụng ghi_chu. Trigger
 * `sync_ten_trang_thai` tự điền tên trạng thái. Trả số phiếu đã đổi thật.
 */
export async function duyetPhieuChiPhiManyDb(
  ids: string[],
  trangThai: Exclude<TrangThaiPhieu, 'cho_duyet'>,
  duyet: ThongTinDuyet | null
): Promise<number> {
  const numIds = ids.map((x) => parseInt(x, 10)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return 0;
  const { data, error } = await db
    .from(TABLE_PHIEU)
    .update({ id_trang_thai: TRANG_THAI_TO_ID[trangThai], ...duyetPayload(duyet) })
    .in('id', numIds)
    .eq('id_trang_thai', TRANG_THAI_TO_ID.cho_duyet)
    .select('id');
  if (error) throwDbError(error);
  return data?.length ?? 0;
}

export async function deletePhieuChiPhiDb(ids: string[]): Promise<void> {
  const numIds = ids.map((x) => parseInt(x, 10)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  const { error } = await db.from(TABLE_PHIEU).delete().in('id', numIds);
  if (error) throwDbError(error);
}

/** Lấy danh sách trạng thái phiếu từ bảng thiết lập (để combobox, v.v.) */
export async function getTrangThaiChiPhiListDb(): Promise<{ id: number; ma: string; ten: string }[]> {
  const { data, error } = await db
    .from(TABLE_TRANG_THAI)
    .select('id, ma, ten')
    .order('thu_tu', { ascending: true });
  if (error) throwDbError(error);
  return (data ?? []).map((r: { id: number; ma: string; ten: string }) => ({ id: r.id, ma: r.ma, ten: r.ten }));
}
