/**
 * Kiểm kê kho nhóm kho farm — PostgREST, tên bảng/RPC theo biến thể (`bt`, kho-bien-the/bien-the.ts).
 * Bảng: đợt, _kho, _chi_tiet. Tồn sổ: view tồn kho. Điều chỉnh: RPC *_kiem_ke_*_apply_dieu_chinh_*.
 */
import { db, fetchTablePage, fetchAllRows, throwDbError, type PaginatedTableResult } from '../../../../lib/db';
import { buildPostgrestSearchOr, type PgFilterable } from '../../../../lib/postgrest-search';
import i18n from '../../../../lib/i18n';
import { getKhoRef } from '../../../kho-van/danh-sach-kho/services/kho-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { getFarmHangHoaRef } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import { getTonKhoPTTheoKy } from '../../ton-kho-phan-thuoc/services/farm-ton-kho-pt';
import { computeKetQuaKiemKePT } from '../core/ket-qua';
import {
  coTheSuaDotPT,
  coTheXoaDotPT,
  coTheSuaChiTietPT,
  coTheSuaDongKiemKePT,
  coTheSuaSoLuongSoPT,
  coTheChuyenTrangThaiDotPT,
} from '../core/quyen-sua-dot';
import type {
  DotKiemKePT,
  DotKiemKePTTomTat,
  DotKiemKePTCreate,
  ChiTietKiemKePT,
  ChiTietKiemKePTUpdate,
  TrangThaiDotKiemKePT,
  TaoDanhSachKiemKePTFilters,
} from '../core/types';
import type { DotKiemKePTListServerQuery } from './kiem-ke-pt-list-query';
import { KKPT_SORT_MAC_DINH } from './kiem-ke-pt-list-query';
import type { KhoBienThe } from '../../kho-bien-the/bien-the';
import { canDuaVaoKiemKe } from '../../hang-hoa-phan-thuoc/core/trang-thai';

const DOT_COLUMNS =
  'id,ma_dot,ten_dot,ngay_bat_dau,ngay_ket_thuc,trang_thai,id_nguoi_phu_trach,id_nguoi_tao,ghi_chu,tg_tao,tg_cap_nhat';
const DOT_TOM_TAT_COLUMNS =
  'id,ma_dot,ten_dot,ngay_bat_dau,ngay_ket_thuc,trang_thai,id_nguoi_phu_trach,id_nguoi_tao';
const CHI_TIET_COLUMNS =
  'id,id_dot_kiem_ke_pt,id_kho,id_hang_hoa,so_luong_so,so_luong_thuc_te,ket_qua,ghi_chu_dong,id_nguoi_kiem,ngay_kiem,tg_tao,tg_cap_nhat,id_phieu_kho_dieu_chinh,so_luong_dieu_chinh,tg_dieu_chinh_ton';

/** Cột tham gia ô tìm kiếm ở server. */
const DOT_SEARCH_SPEC = {
  text: ['ma_dot', 'ten_dot', 'trang_thai', 'ghi_chu'],
  numeric: ['id'],
  dates: ['ngay_bat_dau', 'ngay_ket_thuc'],
} as const;

interface DotRow {
  id: number;
  ma_dot: string | null;
  ten_dot: string | null;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  trang_thai: string | null;
  id_nguoi_phu_trach: number;
  id_nguoi_tao: number | null;
  ghi_chu: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

interface ChiTietRow {
  id: number;
  id_dot_kiem_ke_pt: number;
  id_kho: number;
  id_hang_hoa: number;
  so_luong_so: number | string;
  so_luong_thuc_te: number | string | null;
  ket_qua: string | null;
  ghi_chu_dong: string | null;
  id_nguoi_kiem: number | null;
  ngay_kiem: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
  id_phieu_kho_dieu_chinh: number | null;
  so_luong_dieu_chinh: number | string | null;
  tg_dieu_chinh_ton: string | null;
  /** Embed nhiều-một từ bảng hàng hoá của biến thể (chỉ có khi select kèm embed); có thể null. */
  hang_hoa?: { ma_hang_hoa: string | null; ten_hang_hoa: string | null; dvt: string | null } | null;
}

interface DotEnrich {
  ten_nguoi_phu_trach?: string | null;
  ma_nguoi_phu_trach?: string | null;
  ten_nguoi_tao?: string | null;
  ma_nguoi_tao?: string | null;
}

function rowToDot(
  row: DotRow,
  idKhoList: string[],
  enrich?: DotEnrich,
  stats?: { so_hang_hoa: number; so_lech: number }
): DotKiemKePT {
  return {
    id: String(row.id),
    ma_dot: row.ma_dot ?? '',
    ten_dot: row.ten_dot ?? '',
    ngay_bat_dau: row.ngay_bat_dau ?? '',
    ngay_ket_thuc: row.ngay_ket_thuc ?? '',
    trang_thai: (row.trang_thai as TrangThaiDotKiemKePT) ?? 'draft',
    id_nguoi_phu_trach: String(row.id_nguoi_phu_trach),
    ten_nguoi_phu_trach: enrich?.ten_nguoi_phu_trach ?? null,
    ma_nguoi_phu_trach: enrich?.ma_nguoi_phu_trach ?? null,
    id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : null,
    ten_nguoi_tao: enrich?.ten_nguoi_tao ?? null,
    ma_nguoi_tao: enrich?.ma_nguoi_tao ?? null,
    id_kho: idKhoList,
    ghi_chu: row.ghi_chu ?? null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
    so_kho: idKhoList.length,
    so_hang_hoa: stats?.so_hang_hoa ?? 0,
    so_lech: stats?.so_lech ?? 0,
  };
}

function rowToChiTiet(
  row: ChiTietRow,
  enrich?: { ten_kho?: string | null; ma_kho?: string | null; ma_hang?: string | null; ten_hang?: string | null; don_vi_tinh?: string | null; ten_nguoi_kiem?: string | null }
): ChiTietKiemKePT {
  return {
    id: String(row.id),
    id_dot_kiem_ke_pt: String(row.id_dot_kiem_ke_pt),
    id_kho: String(row.id_kho),
    ten_kho: enrich?.ten_kho ?? null,
    ma_kho: enrich?.ma_kho ?? null,
    id_hang_hoa: String(row.id_hang_hoa),
    ma_hang: enrich?.ma_hang ?? null,
    ten_hang: enrich?.ten_hang ?? null,
    don_vi_tinh: enrich?.don_vi_tinh ?? null,
    so_luong_so: Number(row.so_luong_so) || 0,
    so_luong_thuc_te: row.so_luong_thuc_te == null ? null : Number(row.so_luong_thuc_te),
    ket_qua: (row.ket_qua as ChiTietKiemKePT['ket_qua']) ?? 'chua_kiem',
    ghi_chu_dong: row.ghi_chu_dong ?? null,
    id_nguoi_kiem: row.id_nguoi_kiem != null ? String(row.id_nguoi_kiem) : null,
    ten_nguoi_kiem: enrich?.ten_nguoi_kiem ?? null,
    ngay_kiem: row.ngay_kiem ?? null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
    id_phieu_kho_dieu_chinh: row.id_phieu_kho_dieu_chinh != null ? String(row.id_phieu_kho_dieu_chinh) : null,
    so_luong_dieu_chinh: row.so_luong_dieu_chinh == null ? null : Number(row.so_luong_dieu_chinh),
    tg_dieu_chinh_ton: row.tg_dieu_chinh_ton ?? null,
  };
}

/* -------------------------------------------------------------------------- */
/*  Truy vấn phụ dùng chung                                                    */
/* -------------------------------------------------------------------------- */

/** Kho của nhiều đợt trong MỘT request. */
async function khoTheoDotIds(bt: KhoBienThe, dotIds: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (dotIds.length === 0) return map;
  const { data, error } = await db
    .from(bt.bang.dotKiemKeKho)
    .select('id_dot_kiem_ke_pt,id_kho')
    .in('id_dot_kiem_ke_pt', dotIds);
  if (error) throwDbError(error);
  for (const r of (data ?? []) as { id_dot_kiem_ke_pt: number; id_kho: number }[]) {
    const arr = map.get(r.id_dot_kiem_ke_pt) ?? [];
    arr.push(String(r.id_kho));
    map.set(r.id_dot_kiem_ke_pt, arr);
  }
  return map;
}

/**
 * Id đợt có ít nhất một kho trong danh sách.
 * Tra id trước rồi `.in('id', …)` thay vì embed `!inner`: inner-join làm nhân
 * dòng cha nên `count: 'exact'` sai và phân trang lệch.
 */
async function dotIdsTheoKho(bt: KhoBienThe, khoIds: string[]): Promise<number[]> {
  const ids = khoIds.map(Number).filter(Number.isFinite);
  if (ids.length === 0) return [];
  const { data, error } = await db.from(bt.bang.dotKiemKeKho).select('id_dot_kiem_ke_pt').in('id_kho', ids);
  if (error) throwDbError(error);
  return [...new Set((data ?? []).map((r) => Number((r as { id_dot_kiem_ke_pt: unknown }).id_dot_kiem_ke_pt)))];
}

/** Số dòng / số lệch của các đợt (một request `.in()`). */
async function thongKeChiTietTheoDot(
  bt: KhoBienThe,
  dotIds: number[]
): Promise<Record<number, { so_hang_hoa: number; so_lech: number }>> {
  const out: Record<number, { so_hang_hoa: number; so_lech: number }> = {};
  if (dotIds.length === 0) return out;
  const { data } = await db.from(bt.bang.dotKiemKeChiTiet).select('id_dot_kiem_ke_pt,ket_qua').in('id_dot_kiem_ke_pt', dotIds);
  for (const r of (data ?? []) as { id_dot_kiem_ke_pt: number; ket_qua: string | null }[]) {
    if (!out[r.id_dot_kiem_ke_pt]) out[r.id_dot_kiem_ke_pt] = { so_hang_hoa: 0, so_lech: 0 };
    out[r.id_dot_kiem_ke_pt].so_hang_hoa += 1;
    if (r.ket_qua === 'thieu' || r.ket_qua === 'thua') out[r.id_dot_kiem_ke_pt].so_lech += 1;
  }
  return out;
}

interface PreResolved {
  /** Id đợt khớp bộ lọc kho người dùng chọn; `null` = không lọc theo kho. */
  dotIdsLoc: number[] | null;
  /** Id đợt nằm trong phạm vi xem; `null` = xem toàn phạm vi. */
  dotIdsPhamVi: number[] | null;
  /** Id nhân viên khớp từ khoá (tìm theo tên người phụ trách / người tạo). */
  nhanVienIdsTheoTen: number[];
}

/**
 * Điều kiện chung cho cả trang danh sách, bản xuất file và bản tóm tắt.
 * Thuần: mọi truy vấn phụ đã giải sẵn trong `pre`.
 */
function applyKKPTListQuery<T extends PgFilterable>(builder: T, query: DotKiemKePTListServerQuery, pre: PreResolved): T {
  let sel = builder;

  if (query.trangThai.length > 0) sel = sel.in('trang_thai', query.trangThai);

  // Lọc kỳ theo GIAO khoảng: "đợt có chạm vào kỳ", không phải "đợt nằm trọn trong kỳ".
  if (query.ngayFrom) sel = sel.gte('ngay_ket_thuc', query.ngayFrom);
  if (query.ngayTo) sel = sel.lte('ngay_bat_dau', query.ngayTo);

  if (query.idNguoiPhuTrach.length > 0) {
    sel = sel.in('id_nguoi_phu_trach', query.idNguoiPhuTrach.map(Number).filter(Number.isFinite));
  }

  if (pre.dotIdsLoc != null) {
    sel = pre.dotIdsLoc.length === 0 ? sel.eq('id', -1) : sel.in('id', pre.dotIdsLoc);
  }

  if (pre.dotIdsPhamVi != null) {
    const ve: string[] = [];
    const me = query.currentEmployeeId != null ? Number(query.currentEmployeeId) : NaN;
    if (Number.isFinite(me)) ve.push(`id_nguoi_phu_trach.eq.${me}`, `id_nguoi_tao.eq.${me}`);
    if (pre.dotIdsPhamVi.length > 0) ve.push(`id.in.(${pre.dotIdsPhamVi.join(',')})`);
    // Không điều kiện nào hợp lệ = không được xem gì, KHÔNG phải xem tất cả.
    sel = ve.length > 0 ? sel.or(ve.join(',')) : sel.eq('id', -1);
  }

  if (query.searchTerm) {
    const parts = buildPostgrestSearchOr(query.searchTerm, DOT_SEARCH_SPEC);
    if (pre.nhanVienIdsTheoTen.length > 0) {
      parts.push(
        `id_nguoi_phu_trach.in.(${pre.nhanVienIdsTheoTen.join(',')})`,
        `id_nguoi_tao.in.(${pre.nhanVienIdsTheoTen.join(',')})`
      );
    }
    if (parts.length > 0) sel = sel.or(parts.join(','));
  }

  const col = query.sortColumn ?? KKPT_SORT_MAC_DINH.column;
  const asc = query.sortDirection === 'asc';
  // Khoá phụ `id` để thứ tự ổn định giữa các trang.
  return sel.order(col, { ascending: asc }).order('id', { ascending: false }) as T;
}

async function giaiCacDieuKienPhu(bt: KhoBienThe, query: DotKiemKePTListServerQuery): Promise<PreResolved> {
  const employees = await getEmployeesRef();
  const term = query.searchTerm.toLowerCase();
  const nhanVienIdsTheoTen = term
    ? employees
        .filter(
          (e) =>
            (e.ho_ten ?? '').toLowerCase().includes(term) ||
            (e.ma_nhan_vien ?? '').toLowerCase().includes(term)
        )
        .map((e) => Number(e.id))
        .filter(Number.isFinite)
    : [];

  const dotIdsLoc = query.idKho.length > 0 ? await dotIdsTheoKho(bt, query.idKho) : null;
  const dotIdsPhamVi = query.viewAll ? null : await dotIdsTheoKho(bt, query.allowedKhoIds);

  return { dotIdsLoc, dotIdsPhamVi, nhanVienIdsTheoTen };
}

async function enrichDotRows(bt: KhoBienThe, rows: DotRow[]): Promise<DotKiemKePT[]> {
  const employees = await getEmployeesRef();
  const empMap = new Map(employees.map((e) => [e.id, { ten: e.ho_ten, ma: e.ma_nhan_vien }]));
  const dotIds = rows.map((r) => r.id);
  const [khoMap, stats] = await Promise.all([khoTheoDotIds(bt, dotIds), thongKeChiTietTheoDot(bt, dotIds)]);
  return rows.map((row) => {
    const empPhuTrach = empMap.get(String(row.id_nguoi_phu_trach));
    const empTao = row.id_nguoi_tao != null ? empMap.get(String(row.id_nguoi_tao)) : undefined;
    return rowToDot(
      row,
      khoMap.get(row.id) ?? [],
      {
        ten_nguoi_phu_trach: empPhuTrach?.ten ?? null,
        ma_nguoi_phu_trach: empPhuTrach?.ma ?? null,
        ten_nguoi_tao: empTao?.ten ?? null,
        ma_nguoi_tao: empTao?.ma ?? null,
      },
      stats[row.id]
    );
  });
}

/* -------------------------------------------------------------------------- */
/*  Danh sách                                                                  */
/* -------------------------------------------------------------------------- */

/** Một trang danh sách đợt — lọc / sắp xếp / cắt trang ở PostgREST. */
export async function getDotKiemKePTPage(
  bt: KhoBienThe,
  query: DotKiemKePTListServerQuery
): Promise<PaginatedTableResult<DotKiemKePT>> {
  const pre = await giaiCacDieuKienPhu(bt, query);

  const result = await fetchTablePage<DotRow>(query.page, query.pageSize, async (from, to) => {
    // Gán builder ra biến trước — truyền thẳng vào hàm generic làm TS suy kiểu quá sâu (TS2589).
    const base = db.from(bt.bang.dotKiemKe).select(DOT_COLUMNS, { count: 'exact' });
    const sel = applyKKPTListQuery(base, query, pre);
    const res = await sel.range(from, to);
    return { data: (res.data as DotRow[] | null) ?? null, error: res.error, count: res.count };
  });

  return { ...result, data: await enrichDotRows(bt, result.data) };
}

/** Toàn bộ đợt khớp bộ lọc — CHỈ gọi khi bấm Xuất file. */
export async function fetchAllDotKiemKePTForListQuery(
  bt: KhoBienThe,
  query: DotKiemKePTListServerQuery
): Promise<DotKiemKePT[]> {
  const pre = await giaiCacDieuKienPhu(bt, query);
  const rows = await fetchAllRows<DotRow>((from, to) => {
    const base = db.from(bt.bang.dotKiemKe).select(DOT_COLUMNS);
    return applyKKPTListQuery(base, query, pre).range(from, to);
  });
  return enrichDotRows(bt, rows);
}

/**
 * Tóm tắt TOÀN BỘ đợt trong phạm vi xem — nguồn đếm chip lọc và tab Thống kê.
 * Chip phải đếm trên toàn bộ dữ liệu, không phải trang đang xem.
 */
export async function getDotKiemKePTTomTat(
  bt: KhoBienThe,
  phamVi: { viewAll: boolean; allowedKhoIds: string[]; currentEmployeeId: string | null }
): Promise<DotKiemKePTTomTat[]> {
  const employees = await getEmployeesRef();
  const empMap = new Map(employees.map((e) => [e.id, e.ho_ten]));
  const dotIdsPhamVi = phamVi.viewAll ? null : await dotIdsTheoKho(bt, phamVi.allowedKhoIds);

  let sel = db.from(bt.bang.dotKiemKe).select(DOT_TOM_TAT_COLUMNS);
  if (dotIdsPhamVi != null) {
    const ve: string[] = [];
    const me = phamVi.currentEmployeeId != null ? Number(phamVi.currentEmployeeId) : NaN;
    if (Number.isFinite(me)) ve.push(`id_nguoi_phu_trach.eq.${me}`, `id_nguoi_tao.eq.${me}`);
    if (dotIdsPhamVi.length > 0) ve.push(`id.in.(${dotIdsPhamVi.join(',')})`);
    sel = ve.length > 0 ? sel.or(ve.join(',')) : sel.eq('id', -1);
  }
  const { data, error } = await sel
    .order('ngay_ket_thuc', { ascending: false })
    .order('id', { ascending: false });
  if (error) throwDbError(error);

  const rows = (data ?? []) as DotRow[];
  const dotIds = rows.map((r) => r.id);
  const [khoMap, stats] = await Promise.all([khoTheoDotIds(bt, dotIds), thongKeChiTietTheoDot(bt, dotIds)]);

  return rows.map((row) => {
    const idKho = khoMap.get(row.id) ?? [];
    const st = stats[row.id];
    return {
      id: String(row.id),
      ma_dot: row.ma_dot ?? '',
      ten_dot: row.ten_dot ?? '',
      ngay_bat_dau: row.ngay_bat_dau ?? '',
      ngay_ket_thuc: row.ngay_ket_thuc ?? '',
      trang_thai: (row.trang_thai as TrangThaiDotKiemKePT) ?? 'draft',
      id_nguoi_phu_trach: String(row.id_nguoi_phu_trach),
      ten_nguoi_phu_trach: empMap.get(String(row.id_nguoi_phu_trach)) ?? null,
      id_nguoi_tao: row.id_nguoi_tao != null ? String(row.id_nguoi_tao) : null,
      ten_nguoi_tao: row.id_nguoi_tao != null ? empMap.get(String(row.id_nguoi_tao)) ?? null : null,
      id_kho: idKho,
      so_kho: idKho.length,
      so_hang_hoa: st?.so_hang_hoa ?? 0,
      so_lech: st?.so_lech ?? 0,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*  Đợt                                                                        */
/* -------------------------------------------------------------------------- */

export async function getDotKiemKePTById(bt: KhoBienThe, id: string): Promise<DotKiemKePT | null> {
  const idNum = Number(id);
  if (!Number.isFinite(idNum)) return null;
  const { data: row, error } = await db.from(bt.bang.dotKiemKe).select(DOT_COLUMNS).eq('id', idNum).maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;
  const [enriched] = await enrichDotRows(bt, [row as DotRow]);
  return enriched ?? null;
}

/** idNguoiTao = fp_var_nhan_vien.id của user đăng nhập (không fallback sang người phụ trách). */
export async function createDotKiemKePT(
  bt: KhoBienThe,
  data: DotKiemKePTCreate,
  idNguoiTao?: string | null
): Promise<DotKiemKePT> {
  const idNguoiTaoNum =
    idNguoiTao != null && idNguoiTao !== '' && Number.isFinite(Number(idNguoiTao)) ? Number(idNguoiTao) : null;
  const { data: row, error } = await db
    .from(bt.bang.dotKiemKe)
    .insert({
      ma_dot: data.ma_dot.trim(),
      ten_dot: data.ten_dot.trim(),
      ngay_bat_dau: data.ngay_bat_dau,
      ngay_ket_thuc: data.ngay_ket_thuc,
      trang_thai: 'draft',
      id_nguoi_phu_trach: Number(data.id_nguoi_phu_trach),
      id_nguoi_tao: idNguoiTaoNum,
      ghi_chu: data.ghi_chu?.trim() || null,
    })
    .select(DOT_COLUMNS)
    .single();
  if (error) throwDbError(error);

  const idDot = (row as DotRow).id;
  if ((data.id_kho ?? []).length > 0) {
    const { error: errKho } = await db
      .from(bt.bang.dotKiemKeKho)
      .insert(data.id_kho.map((id_kho) => ({ id_dot_kiem_ke_pt: idDot, id_kho: Number(id_kho) })));
    if (errKho) throwDbError(errKho);
  }
  const created = await getDotKiemKePTById(bt, String(idDot));
  if (!created) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  return created;
}

export async function updateDotKiemKePT(
  bt: KhoBienThe,
  id: string,
  data: Partial<DotKiemKePTCreate>,
  /** Cấp cao (cap_bac = 1 hoặc admin/all) được sửa cả đợt đã hoàn thành. */
  capCao = false
): Promise<DotKiemKePT> {
  const idNum = Number(id);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  const existing = await getDotKiemKePTById(bt, id);
  if (!existing) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheSuaDotPT(existing.trang_thai, capCao)) {
    // Ghi chú vẫn cho sửa: đó là chỗ ghi lý do chốt sổ, không đụng số liệu.
    const onlyGhiChu = data.ghi_chu !== undefined && Object.keys(data).length === 1;
    if (!onlyGhiChu) throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCao'));
  }

  const payload: Record<string, unknown> = {};
  if (data.ma_dot != null) payload.ma_dot = data.ma_dot.trim();
  if (data.ten_dot != null) payload.ten_dot = data.ten_dot.trim();
  if (data.ngay_bat_dau != null) payload.ngay_bat_dau = data.ngay_bat_dau;
  if (data.ngay_ket_thuc != null) payload.ngay_ket_thuc = data.ngay_ket_thuc;
  if (data.id_nguoi_phu_trach != null) payload.id_nguoi_phu_trach = Number(data.id_nguoi_phu_trach);
  if (data.ghi_chu !== undefined) payload.ghi_chu = data.ghi_chu?.trim() || null;
  if (Object.keys(payload).length > 0) {
    const { error } = await db.from(bt.bang.dotKiemKe).update(payload).eq('id', idNum);
    if (error) throwDbError(error);
  }

  if (data.id_kho != null) {
    await db.from(bt.bang.dotKiemKeKho).delete().eq('id_dot_kiem_ke_pt', idNum);
    if (data.id_kho.length > 0) {
      const { error } = await db
        .from(bt.bang.dotKiemKeKho)
        .insert(data.id_kho.map((id_kho) => ({ id_dot_kiem_ke_pt: idNum, id_kho: Number(id_kho) })));
      if (error) throwDbError(error);
    }
  }

  // SL sổ = tồn cuối ngày bắt đầu → đổi ngày thì lấy lại sổ cho các dòng chưa điều chỉnh.
  if (data.ngay_bat_dau != null && data.ngay_bat_dau !== existing.ngay_bat_dau) {
    await capNhatSoLuongSoTheoNgayPT(bt, id, capCao);
  }

  const updated = await getDotKiemKePTById(bt, id);
  if (!updated) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  return updated;
}

export async function deleteDotKiemKePT(bt: KhoBienThe, ids: string[], capCao = false): Promise<void> {
  const idNums = ids.map(Number).filter(Number.isFinite);
  if (idNums.length === 0) return;
  const { data: dots } = await db.from(bt.bang.dotKiemKe).select('id,trang_thai').in('id', idNums);
  const chanLai = (dots ?? []).filter(
    (d: { trang_thai: TrangThaiDotKiemKePT }) => !coTheXoaDotPT(d.trang_thai, capCao)
  );
  if (chanLai.length > 0) throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCaoXoa'));
  const { error } = await db.from(bt.bang.dotKiemKe).delete().in('id', idNums);
  if (error) throwDbError(error);
}

export async function changeTrangThaiDotPT(
  bt: KhoBienThe,
  id: string,
  trang_thai: TrangThaiDotKiemKePT,
  capCao = false
): Promise<DotKiemKePT> {
  const idNum = Number(id);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheChuyenTrangThaiDotPT(capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.chiCapCaoDoiTrangThai'));
  }
  const existing = await getDotKiemKePTById(bt, id);
  if (!existing) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  const { error } = await db.from(bt.bang.dotKiemKe).update({ trang_thai }).eq('id', idNum);
  if (error) throwDbError(error);
  const updated = await getDotKiemKePTById(bt, id);
  if (!updated) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  return updated;
}

export async function hoanThanhDotPT(bt: KhoBienThe, id: string): Promise<DotKiemKePT> {
  const dot = await getDotKiemKePTById(bt, id);
  if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (dot.trang_thai !== 'dang_kiem_ke') {
    throw new Error(i18n.t('kiemKeKhoPT.service.onlyHoanThanhWhenDangKiem'));
  }
  const { error } = await db.from(bt.bang.dotKiemKe).update({ trang_thai: 'hoan_thanh' }).eq('id', Number(id));
  if (error) throwDbError(error);
  const updated = await getDotKiemKePTById(bt, id);
  if (!updated) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  return updated;
}

/** Số thứ tự tiếp theo cho mã đợt (app ghép thành KKPT-YYYY-NNNN). */
export async function getNextMaDotKiemKePT(bt: KhoBienThe): Promise<number> {
  const { data, error } = await db.rpc(bt.rpc.maDotKiemKe);
  if (error) throwDbError(error);
  const n = typeof data === 'number' ? data : Number(data);
  return Number.isFinite(n) ? n : 1;
}

/* -------------------------------------------------------------------------- */
/*  Chi tiết                                                                   */
/* -------------------------------------------------------------------------- */

export async function getChiTietByDotPT(bt: KhoBienThe, id_dot: string): Promise<ChiTietKiemKePT[]> {
  const idNum = Number(id_dot);
  if (!Number.isFinite(idNum)) return [];
  // Tên hàng lấy bằng embed (không tải cả danh mục hàng hoá); tải hết theo trang vì có thể > 1000 dòng.
  const rows = await fetchAllRows<ChiTietRow>((from, to) =>
    db
      .from(bt.bang.dotKiemKeChiTiet)
      .select(`${CHI_TIET_COLUMNS},hang_hoa:${bt.bang.hangHoa}(ma_hang_hoa,ten_hang_hoa,dvt)`)
      .eq('id_dot_kiem_ke_pt', idNum)
      .order('id_kho')
      .order('id_hang_hoa')
      .order('id')
      .range(from, to)
  );

  const [khoList, employees] = await Promise.all([getKhoRef(), getEmployeesRef()]);
  const khoMap = new Map(khoList.map((k) => [k.id, { ten: k.ten_kho, ma: k.ma_kho }]));
  const empMap = new Map(employees.map((e) => [e.id, e.ho_ten]));

  return rows.map((row) => {
    const kho = khoMap.get(String(row.id_kho));
    const hh = row.hang_hoa;
    return rowToChiTiet(row, {
      ten_kho: kho?.ten ?? null,
      ma_kho: kho?.ma ?? null,
      ma_hang: hh?.ma_hang_hoa ?? null,
      ten_hang: hh?.ten_hang_hoa ?? null,
      don_vi_tinh: hh?.dvt ?? null,
      ten_nguoi_kiem: row.id_nguoi_kiem != null ? empMap.get(String(row.id_nguoi_kiem)) ?? null : null,
    });
  });
}

/**
 * SL sổ của đợt = tồn CUỐI NGÀY `ngay` (ngày bắt đầu đợt) theo kho × hàng, khoá `kho|hàng`.
 *
 * Cùng RPC với màn Tồn kho (chip Từ ngày – Đến ngày, `tu` trống): tính mọi phiếu
 * `trang_thai <> 'Không duyệt'` (kể cả "Chờ duyệt") có `ngay <= ngay`. Phiếu điều chỉnh do
 * kiểm kê sinh ra cũng ghi đúng ngày bắt đầu (migration 037) → xem Tồn kho ngày đó ra số
 * thực tế đã đếm.
 */
async function layTonTheoNgayPT(bt: KhoBienThe, ngay: string, khoIds: string[]): Promise<Map<string, number>> {
  const khoSet = new Set(khoIds);
  const rows = await getTonKhoPTTheoKy(bt, { tu: '', den: ngay, chiDaDuyet: false });
  const ton = new Map<string, number>();
  for (const r of rows) {
    if (khoSet.has(r.id_kho)) ton.set(`${r.id_kho}|${r.id_hang_hoa}`, r.ton_cuoi);
  }
  return ton;
}

/**
 * Lấy lại SL sổ theo ngày bắt đầu hiện tại của đợt cho mọi dòng CHƯA sinh phiếu điều chỉnh
 * (dòng đã điều chỉnh giữ nguyên sổ — đổi sẽ lệch với phiếu đã ghi), tính lại kết quả.
 * Gọi khi đổi ngày bắt đầu, hoặc từ nút "Lấy lại SL sổ theo ngày". Trả số dòng đã đổi.
 */
export async function capNhatSoLuongSoTheoNgayPT(bt: KhoBienThe, id_dot: string, capCao = false): Promise<number> {
  const dot = await getDotKiemKePTById(bt, id_dot);
  if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheSuaChiTietPT(dot.trang_thai, capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCao'));
  }
  const dongs = (await getChiTietByDotPT(bt, id_dot)).filter((c) => !c.id_phieu_kho_dieu_chinh);
  if (dongs.length === 0) return 0;

  const ton = await layTonTheoNgayPT(bt, dot.ngay_bat_dau, [...new Set(dongs.map((c) => c.id_kho))]);

  // Gom các dòng cùng (sổ mới, kết quả) → một UPDATE … WHERE id IN (…) mỗi nhóm.
  const nhom = new Map<string, { so: number; ketQua: string; ids: number[] }>();
  for (const c of dongs) {
    const so = ton.get(`${c.id_kho}|${c.id_hang_hoa}`) ?? 0;
    if (so === c.so_luong_so) continue;
    const ketQua = computeKetQuaKiemKePT(so, c.so_luong_thuc_te ?? null);
    const key = `${so}|${ketQua}`;
    const g = nhom.get(key) ?? { so, ketQua, ids: [] };
    g.ids.push(Number(c.id));
    nhom.set(key, g);
  }

  const groups = [...nhom.values()];
  for (let i = 0; i < groups.length; i += 8) {
    const results = await Promise.all(
      groups.slice(i, i + 8).map((g) =>
        db.from(bt.bang.dotKiemKeChiTiet).update({ so_luong_so: g.so, ket_qua: g.ketQua }).in('id', g.ids)
      )
    );
    const loi = results.find((r) => r.error)?.error;
    if (loi) throwDbError(loi);
  }
  return groups.reduce((n, g) => n + g.ids.length, 0);
}

/** SL sổ = tồn cuối ngày bắt đầu của đợt → sinh dòng kiểm kê, rồi chuyển đợt sang `dang_kiem_ke`. */
export async function taoDanhSachKiemKePT(
  bt: KhoBienThe,
  id_dot: string,
  filters?: TaoDanhSachKiemKePTFilters,
  capCao = false
): Promise<ChiTietKiemKePT[]> {
  const dot = await getDotKiemKePTById(bt, id_dot);
  if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheSuaChiTietPT(dot.trang_thai, capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCao'));
  }
  if (!dot.id_kho.length) throw new Error(i18n.t('kiemKeKhoPT.service.dotChuaChonKho'));

  const khoIdsToProcess = filters?.id_kho?.length
    ? filters.id_kho.filter((k) => dot.id_kho.includes(k))
    : dot.id_kho;
  if (khoIdsToProcess.length === 0) throw new Error(i18n.t('kiemKeKhoPT.service.dotChuaChonKho'));

  const [hangHoaList, existing, ton] = await Promise.all([
    getFarmHangHoaRef(bt),
    getChiTietByDotPT(bt, id_dot),
    // Một request cho mọi kho trong phạm vi, thay vì một request mỗi kho.
    layTonTheoNgayPT(bt, dot.ngay_bat_dau, khoIdsToProcess),
  ]);

  // Lọc theo danh mục / hàng hóa; trạng thái lọc theo từng kho bên dưới (hàng ngừng còn tồn vẫn kiểm).
  const hangHoaCanKiem = hangHoaList.filter((h) => {
    if (filters?.id_hang_hoa?.length && !filters.id_hang_hoa.includes(h.id)) return false;
    if (filters?.id_danh_muc?.length && (!h.danh_muc_id || !filters.id_danh_muc.includes(h.danh_muc_id))) return false;
    return true;
  });

  const existingKeys = new Set(existing.map((c) => `${c.id_kho}|${c.id_hang_hoa}`));
  const idDotNum = Number(id_dot);
  const toInsert: {
    id_dot_kiem_ke_pt: number;
    id_kho: number;
    id_hang_hoa: number;
    so_luong_so: number;
    ket_qua: string;
  }[] = [];

  for (const id_kho of khoIdsToProcess) {
    for (const hh of hangHoaCanKiem) {
      const key = `${id_kho}|${hh.id}`;
      if (existingKeys.has(key)) continue;
      if (!canDuaVaoKiemKe(hh, ton.get(key) ?? 0)) continue;
      toInsert.push({
        id_dot_kiem_ke_pt: idDotNum,
        id_kho: Number(id_kho),
        id_hang_hoa: Number(hh.id),
        so_luong_so: ton.get(key) ?? 0,
        ket_qua: 'chua_kiem',
      });
      existingKeys.add(key);
    }
  }

  if (toInsert.length === 0) throw new Error(i18n.t('kiemKeKhoPT.service.taoDanhSachEmpty'));

  const { error } = await db.from(bt.bang.dotKiemKeChiTiet).insert(toInsert);
  if (error) throwDbError(error);
  const { error: errDot } = await db.from(bt.bang.dotKiemKe).update({ trang_thai: 'dang_kiem_ke' }).eq('id', idDotNum);
  if (errDot) throwDbError(errDot);

  return getChiTietByDotPT(bt, id_dot);
}

/** Thêm một hàng hóa vào nhiều kho trong MỘT request (bản kiểm kê kho cũ gọi tuần tự từng kho). */
export async function createChiTietKiemKePT(
  bt: KhoBienThe,
  id_dot: string,
  id_kho_list: string[],
  id_hang_hoa: string,
  capCao = false
): Promise<ChiTietKiemKePT[]> {
  const dot = await getDotKiemKePTById(bt, id_dot);
  if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheSuaChiTietPT(dot.trang_thai, capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCao'));
  }

  const khoHopLe = id_kho_list.filter((k) => dot.id_kho.includes(k));
  if (khoHopLe.length === 0) throw new Error(i18n.t('kiemKeKhoPT.service.khoNotInDot'));

  const existing = await getChiTietByDotPT(bt, id_dot);
  const existingKeys = new Set(existing.map((c) => `${c.id_kho}|${c.id_hang_hoa}`));
  const khoCanThem = khoHopLe.filter((k) => !existingKeys.has(`${k}|${id_hang_hoa}`));
  if (khoCanThem.length === 0) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietAlreadyExists'));

  const ton = await layTonTheoNgayPT(bt, dot.ngay_bat_dau, khoCanThem);

  const { error } = await db.from(bt.bang.dotKiemKeChiTiet).insert(
    khoCanThem.map((id_kho) => ({
      id_dot_kiem_ke_pt: Number(id_dot),
      id_kho: Number(id_kho),
      id_hang_hoa: Number(id_hang_hoa),
      so_luong_so: ton.get(`${id_kho}|${id_hang_hoa}`) ?? 0,
      so_luong_thuc_te: null,
      ket_qua: 'chua_kiem',
    }))
  );
  if (error) throwDbError(error);
  return getChiTietByDotPT(bt, id_dot);
}

export async function deleteChiTietKiemKePT(bt: KhoBienThe, id_chi_tiet: string, capCao = false): Promise<void> {
  const idNum = Number(id_chi_tiet);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietNotFound'));
  const { data: row, error: fetchErr } = await db
    .from(bt.bang.dotKiemKeChiTiet)
    .select('id_dot_kiem_ke_pt,id_phieu_kho_dieu_chinh')
    .eq('id', idNum)
    .maybeSingle();
  if (fetchErr || !row) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietNotFound'));
  const r = row as { id_dot_kiem_ke_pt: number; id_phieu_kho_dieu_chinh: number | null };
  const dot = await getDotKiemKePTById(bt, String(r.id_dot_kiem_ke_pt));
  if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  if (!coTheSuaChiTietPT(dot.trang_thai, capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.hoanThanhChiCapCao'));
  }
  const dong = { id_phieu_kho_dieu_chinh: r.id_phieu_kho_dieu_chinh != null ? String(r.id_phieu_kho_dieu_chinh) : null };
  if (!coTheSuaDongKiemKePT(dong, dot.trang_thai, capCao)) {
    throw new Error(i18n.t('kiemKeKhoPT.service.daDieuChinhChiCapCao'));
  }
  const { error } = await db.from(bt.bang.dotKiemKeChiTiet).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function updateChiTietKetQuaPT(
  bt: KhoBienThe,
  id_chi_tiet: string,
  data: ChiTietKiemKePTUpdate,
  id_nguoi_kiem: string,
  capCao = false
): Promise<ChiTietKiemKePT[]> {
  const idNum = Number(id_chi_tiet);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietNotFound'));
  const { data: row, error: fetchErr } = await db
    .from(bt.bang.dotKiemKeChiTiet)
    .select(CHI_TIET_COLUMNS)
    .eq('id', idNum)
    .maybeSingle();
  if (fetchErr || !row) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietNotFound'));

  const r = row as ChiTietRow;
  // Dòng đã sinh phiếu điều chỉnh tồn: đổi số thực tế sẽ lệch với phiếu đã ghi — chỉ cấp cao.
  if (r.id_phieu_kho_dieu_chinh != null && !capCao) {
    throw new Error(i18n.t('kiemKeKhoPT.service.daDieuChinhChiCapCao'));
  }
  const soLuongThucTe =
    data.so_luong_thuc_te !== undefined
      ? data.so_luong_thuc_te
      : r.so_luong_thuc_te == null
        ? null
        : Number(r.so_luong_thuc_te);
  const ghiChuDong = data.ghi_chu_dong !== undefined ? data.ghi_chu_dong : r.ghi_chu_dong;

  // Gõ tay SL sổ: chỉ người tạo đợt / cấp cao (xem coTheSuaSoLuongSoPT).
  let soLuongSo = Number(r.so_luong_so);
  const doiSo = data.so_luong_so !== undefined && data.so_luong_so !== soLuongSo;
  if (doiSo) {
    const dot = await getDotKiemKePTById(bt, String(r.id_dot_kiem_ke_pt));
    if (!dot) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
    const dong = { id_phieu_kho_dieu_chinh: r.id_phieu_kho_dieu_chinh != null ? String(r.id_phieu_kho_dieu_chinh) : null };
    if (!coTheSuaSoLuongSoPT(dong, dot, id_nguoi_kiem, capCao)) {
      throw new Error(i18n.t('kiemKeKhoPT.service.suaSoChiNguoiTao'));
    }
    soLuongSo = data.so_luong_so as number;
  }

  const { error } = await db
    .from(bt.bang.dotKiemKeChiTiet)
    .update({
      ...(doiSo ? { so_luong_so: soLuongSo } : {}),
      so_luong_thuc_te: soLuongThucTe ?? null,
      ghi_chu_dong: ghiChuDong?.trim() || null,
      ket_qua: computeKetQuaKiemKePT(soLuongSo, soLuongThucTe ?? null),
      id_nguoi_kiem: Number(id_nguoi_kiem),
      ngay_kiem: new Date().toISOString(),
    })
    .eq('id', idNum);
  if (error) throwDbError(error);
  return getChiTietByDotPT(bt, String(r.id_dot_kiem_ke_pt));
}

/* -------------------------------------------------------------------------- */
/*  Điều chỉnh tồn (RPC)                                                       */
/* -------------------------------------------------------------------------- */

function throwKiemKePTRpcError(err: { message?: string; code?: string }): never {
  const m = String(err.message ?? '');
  const lower = m.toLowerCase();
  if (m.includes('kiem_ke_chi_tiet_not_found')) throw new Error(i18n.t('kiemKeKhoPT.service.rpcChiTietNotFound'));
  if (m.includes('kiem_ke_dot_not_found')) throw new Error(i18n.t('kiemKeKhoPT.service.rpcDotNotFound'));
  if (m.includes('kiem_ke_dot_not_dang_kiem_ke')) throw new Error(i18n.t('kiemKeKhoPT.service.rpcDotNotDangKiemKe'));
  if (m.includes('kiem_ke_already_adjusted')) throw new Error(i18n.t('kiemKeKhoPT.service.rpcAlreadyAdjusted'));
  if (m.includes('kiem_ke_no_thuc_te')) throw new Error(i18n.t('kiemKeKhoPT.service.noThucTeForDieuChinh'));
  if (m.includes('kiem_ke_no_variance')) throw new Error(i18n.t('kiemKeKhoPT.service.rpcNoVariance'));
  if (
    err.code === 'PGRST202' ||
    /could not find the function/i.test(m) ||
    (lower.includes('schema cache') && lower.includes('function'))
  ) {
    throw new Error(i18n.t('kiemKeKhoPT.service.rpcFunctionNotFound'));
  }
  throw new Error(m || i18n.t('kiemKeKhoPT.service.rpcUnknown'));
}

export async function dieuChinhTonTheoKetQuaPT(
  bt: KhoBienThe,
  id_chi_tiet: string,
  p_nguoi_tao_id?: number | null
): Promise<void> {
  const idNum = Number(id_chi_tiet);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.chiTietNotFound'));
  const nv = p_nguoi_tao_id != null && Number.isFinite(Number(p_nguoi_tao_id)) ? Number(p_nguoi_tao_id) : null;
  const { error } = await db.rpc(bt.rpc.kiemKeDieuChinhChiTiet, {
    p_id_chi_tiet: idNum,
    p_nguoi_tao_id: nv,
  });
  if (error) throwKiemKePTRpcError(error);
}

export async function dieuChinhTonTheoDotPT(
  bt: KhoBienThe,
  id_dot: string,
  p_nguoi_tao_id?: number | null
): Promise<number> {
  const idNum = Number(id_dot);
  if (!Number.isFinite(idNum)) throw new Error(i18n.t('kiemKeKhoPT.service.notFound'));
  const nv = p_nguoi_tao_id != null && Number.isFinite(Number(p_nguoi_tao_id)) ? Number(p_nguoi_tao_id) : null;
  const { data, error } = await db.rpc(bt.rpc.kiemKeDieuChinhDot, {
    p_id_dot: idNum,
    p_nguoi_tao_id: nv,
  });
  if (error) throwKiemKePTRpcError(error);
  const n = typeof data === 'number' ? data : Number(data);
  return Number.isFinite(n) ? n : 0;
}
