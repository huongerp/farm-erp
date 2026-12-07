import { db, fetchTablePage, throwDbError, type PaginatedTableResult } from '../../../../lib/db';
import { applyPostgrestSearch, type PgFilterable, tachBuilder } from '../../../../lib/postgrest-search';
import {
  BANG_CAI_DAT,
  BANG_DANH_MUC,
  BANG_DONG_LOI,
  BANG_LICH_SU,
  BANG_VU_VIEC,
  NGUONG_CANH_BAO_MAC_DINH,
  VIEW_DONG_LOI,
  VIEW_LIST,
} from '../core/constants';
import { rongThanhNull, type VuViecFormValues } from '../core/schema';
import type {
  CaiDatPakh,
  DanhMucPakh,
  DongLoiPakh,
  LichSuTrangThaiPakh,
  LoaiDanhMuc,
  TraContKetQua,
  TrangThaiPakh,
  VuViecPakh,
} from '../core/types';
import type { PakhListServerQuery, PakhPhamVi } from './phan-anh-khach-hang-list-query';

type Row = Record<string, unknown>;

const IMPOSSIBLE_ID = -1;
const str = (v: unknown): string => (v == null ? '' : String(v));
const strOrNull = (v: unknown): string | null => (v == null || v === '' ? null : String(v));
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const toNum = (v: string | null | undefined): number | null => {
  if (v == null || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const idArr = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x)) : []);

/* ───────── Mapper ───────── */

export function mapVuViec(r: Row): VuViecPakh {
  return {
    id: str(r.id),
    ma_vu_viec: str(r.ma_vu_viec),
    ngay_nhan: str(r.ngay_nhan),
    so_cont: str(r.so_cont),
    so_xe: strOrNull(r.so_xe),
    khach_hang: strOrNull(r.khach_hang),
    ngay_xuat_cont: strOrNull(r.ngay_xuat_cont),
    tuan: numOrNull(r.tuan),
    nam_tuan: numOrNull(r.nam_tuan),
    pham_cap: strOrNull(r.pham_cap),
    port: strOrNull(r.port),
    so_ngay_neo: numOrNull(r.so_ngay_neo),
    farm_dong: strOrNull(r.farm_dong),
    mo_ta: strOrNull(r.mo_ta),
    hinh_anh_urls: Array.isArray(r.hinh_anh_urls) ? (r.hinh_anh_urls as unknown[]).map(String) : [],
    trang_thai: str(r.trang_thai) as TrangThaiPakh,
    nguyen_nhan_goc: strOrNull(r.nguyen_nhan_goc),
    bien_phap_khac_phuc: strOrNull(r.bien_phap_khac_phuc),
    han_khac_phuc: strOrNull(r.han_khac_phuc),
    id_nguoi_phu_trach: strOrNull(r.id_nguoi_phu_trach),
    ten_nguoi_phu_trach: strOrNull(r.ten_nguoi_phu_trach),
    ngay_hoan_tat: strOrNull(r.ngay_hoan_tat),
    id_nguoi_tao: strOrNull(r.id_nguoi_tao),
    ten_nguoi_tao: strOrNull(r.ten_nguoi_tao),
    tg_tao: str(r.tg_tao),
    tg_cap_nhat: str(r.tg_cap_nhat),
    so_dong: num(r.so_dong),
    tong_thung_xuat: num(r.tong_thung_xuat),
    tong_thung_loi: num(r.tong_thung_loi),
    ty_le_loi: numOrNull(r.ty_le_loi),
    tong_boi_thuong_usd: num(r.tong_boi_thuong_usd),
    chi_nhanh_ids: idArr(r.chi_nhanh_ids),
    loai_loi_ids: idArr(r.loai_loi_ids),
    don_vi_chiu_tn: strOrNull(r.don_vi_chiu_tn),
    loai_loi: strOrNull(r.loai_loi),
  };
}

export function mapDongLoi(r: Row): DongLoiPakh {
  return {
    id: str(r.id),
    id_vu_viec: str(r.id_vu_viec),
    thu_tu: num(r.thu_tu),
    loai_don_vi: str(r.loai_don_vi) as DongLoiPakh['loai_don_vi'],
    id_chi_nhanh: strOrNull(r.id_chi_nhanh),
    ten_chi_nhanh: strOrNull(r.ten_chi_nhanh),
    id_nhom_nguyen_nhan: strOrNull(r.id_nhom_nguyen_nhan),
    ten_nhom_nguyen_nhan: strOrNull(r.ten_nhom_nguyen_nhan),
    id_loai_loi: strOrNull(r.id_loai_loi),
    ten_loai_loi: strOrNull(r.ten_loai_loi),
    sl_thung_xuat: num(r.sl_thung_xuat),
    sl_thung_loi: num(r.sl_thung_loi),
    ty_le_loi: numOrNull(r.ty_le_loi),
    boi_thuong_usd: num(r.boi_thuong_usd),
    ghi_chu: strOrNull(r.ghi_chu),
    ma_vu_viec: str(r.ma_vu_viec),
    ngay_nhan: str(r.ngay_nhan),
    so_cont: str(r.so_cont),
    so_xe: strOrNull(r.so_xe),
    khach_hang: strOrNull(r.khach_hang),
    ngay_xuat_cont: strOrNull(r.ngay_xuat_cont),
    tuan: numOrNull(r.tuan),
    nam_tuan: numOrNull(r.nam_tuan),
    pham_cap: strOrNull(r.pham_cap),
    port: strOrNull(r.port),
    so_ngay_neo: numOrNull(r.so_ngay_neo),
    farm_dong: strOrNull(r.farm_dong),
    mo_ta: strOrNull(r.mo_ta),
    trang_thai: str(r.trang_thai) as TrangThaiPakh,
  };
}

function mapDanhMuc(r: Row): DanhMucPakh {
  return {
    id: str(r.id),
    loai: str(r.loai) as LoaiDanhMuc,
    ten: str(r.ten),
    thu_tu: num(r.thu_tu),
    dang_dung: r.dang_dung !== false,
  };
}

/* ───────── Bộ lọc dùng chung ───────── */

function applyChung<Q extends PgFilterable>(q: Q, query: PakhListServerQuery, cot: { farm: string; loaiLoi: string }): Q {
  let b = q;
  if (query.trangThai.length) b = b.in('trang_thai', query.trangThai);
  if (query.ngayFrom) b = b.gte('ngay_nhan', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay_nhan', query.ngayTo);
  if (query.farmIds.length) b = cot.farm === 'chi_nhanh_ids' ? b.overlaps(cot.farm, query.farmIds) : b.in(cot.farm, query.farmIds);
  if (query.loaiLoiIds.length) {
    b = cot.loaiLoi === 'loai_loi_ids' ? b.overlaps(cot.loaiLoi, query.loaiLoiIds) : b.in(cot.loaiLoi, query.loaiLoiIds);
  }
  return b;
}

function applyPhamViList<Q extends PgFilterable>(q: Q, p: PakhPhamVi): Q {
  if (!p.gioiHan) return q;
  if (p.chiNhanhIds.length === 0) return q.eq('id', IMPOSSIBLE_ID);
  return q.overlaps('chi_nhanh_ids', p.chiNhanhIds);
}

function applyPhamViDongLoi<Q extends PgFilterable>(q: Q, p: PakhPhamVi): Q {
  if (!p.gioiHan) return q;
  if (p.chiNhanhIds.length === 0) return q.eq('id', IMPOSSIBLE_ID);
  return q.in('id_chi_nhanh', p.chiNhanhIds);
}

export function applyVuViecListQuery<Q extends PgFilterable>(q: Q, query: PakhListServerQuery): Q {
  let b = applyPhamViList(q, query.phamVi);
  b = applyChung(b, query, { farm: 'chi_nhanh_ids', loaiLoi: 'loai_loi_ids' });
  return applyPostgrestSearch(b, query.searchTerm, { text: ['ma_vu_viec', 'so_cont', 'khach_hang'] });
}

export function applyDongLoiListQuery<Q extends PgFilterable>(q: Q, query: PakhListServerQuery): Q {
  let b = applyPhamViDongLoi(q, query.phamVi);
  b = applyChung(b, query, { farm: 'id_chi_nhanh', loaiLoi: 'id_loai_loi' });
  return applyPostgrestSearch(b, query.searchTerm, {
    text: ['ma_vu_viec', 'so_cont', 'so_xe', 'khach_hang', 'ten_chi_nhanh', 'ten_nhom_nguyen_nhan', 'ten_loai_loi', 'farm_dong'],
  });
}

/* ───────── Tab Vụ việc ───────── */

export async function getVuViecPageDb(
  page: number,
  pageSize: number,
  query: PakhListServerQuery
): Promise<PaginatedTableResult<VuViecPakh>> {
  const res = await fetchTablePage<Row>(page, pageSize, async (from, to) => {
    const sel = applyVuViecListQuery(tachBuilder(db.from(VIEW_LIST).select('*', { count: 'exact' })), query);
    const r = await sel
      .order('ngay_nhan', { ascending: false })
      .order('ma_vu_viec', { ascending: false })
      .range(from, to);
    return { data: r.data as Row[] | null, error: r.error, count: r.count };
  });
  return { ...res, data: res.data.map(mapVuViec) };
}

export async function getVuViecByIdDb(id: string): Promise<VuViecPakh | null> {
  const { data, error } = await db.from(VIEW_LIST).select('*').eq('id', Number(id)).maybeSingle();
  if (error) throwDbError(error);
  return data ? mapVuViec(data as Row) : null;
}

export async function getDongLoiCuaVuDb(idVu: string): Promise<DongLoiPakh[]> {
  const { data, error } = await db
    .from(VIEW_DONG_LOI)
    .select('*')
    .eq('id_vu_viec', Number(idVu))
    .order('thu_tu', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error);
  return ((data ?? []) as Row[]).map(mapDongLoi);
}

export async function getLichSuDb(idVu: string): Promise<LichSuTrangThaiPakh[]> {
  const { data, error } = await db
    .from(BANG_LICH_SU)
    .select('*, nguoi:fp_var_nhan_vien!id_nguoi(ho_va_ten)')
    .eq('id_vu_viec', Number(idVu))
    .order('tg', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error);
  return ((data ?? []) as Row[]).map((r) => ({
    id: str(r.id),
    id_vu_viec: str(r.id_vu_viec),
    tu_trang_thai: (strOrNull(r.tu_trang_thai) as TrangThaiPakh | null) ?? null,
    den_trang_thai: str(r.den_trang_thai) as TrangThaiPakh,
    ghi_chu: strOrNull(r.ghi_chu),
    id_nguoi: strOrNull(r.id_nguoi),
    ten_nguoi: strOrNull((r.nguoi as Row | null)?.ho_va_ten),
    tg: str(r.tg),
  }));
}

/* ───────── Tab Chi tiết lỗi / KPI / Thống kê ───────── */

export async function getDongLoiPageDb(
  page: number,
  pageSize: number,
  query: PakhListServerQuery
): Promise<PaginatedTableResult<DongLoiPakh>> {
  const res = await fetchTablePage<Row>(page, pageSize, async (from, to) => {
    const sel = applyDongLoiListQuery(tachBuilder(db.from(VIEW_DONG_LOI).select('*', { count: 'exact' })), query);
    const r = await sel
      .order('ngay_nhan', { ascending: false })
      .order('ma_vu_viec', { ascending: false })
      .order('thu_tu', { ascending: true })
      .range(from, to);
    return { data: r.data as Row[] | null, error: r.error, count: r.count };
  });
  return { ...res, data: res.data.map(mapDongLoi) };
}

/** Chỉ dùng khi bấm Xuất file. */
export async function fetchAllDongLoiForListQueryDb(
  query: PakhListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<DongLoiPakh[]> {
  const out: DongLoiPakh[] = [];
  let page = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getDongLoiPageDb(page, pageSize, query);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    page += 1;
  }
  return out;
}

export const KPI_MAX_DONG = 5000;

/** Dòng lỗi trong kỳ (theo ngày nhận) cho tab KPI / Thống kê; `catBot` = chạm trần KPI_MAX_DONG. */
export async function getDongLoiTrongKyDb(
  from: string,
  to: string,
  phamVi: PakhPhamVi
): Promise<{ rows: DongLoiPakh[]; catBot: boolean }> {
  const pageSize = 1000;
  const rows: DongLoiPakh[] = [];
  let catBot = false;
  for (let offset = 0; offset < KPI_MAX_DONG; offset += pageSize) {
    let sel = db.from(VIEW_DONG_LOI).select('*', { count: 'exact' });
    sel = applyPhamViDongLoi(sel, phamVi);
    if (from) sel = sel.gte('ngay_nhan', from);
    if (to) sel = sel.lte('ngay_nhan', to);
    const { data, error, count } = await sel
      .order('ngay_nhan', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throwDbError(error);
    const list = ((data ?? []) as Row[]).map(mapDongLoi);
    rows.push(...list);
    if (list.length < pageSize) break;
    if (count != null && rows.length >= count) break;
    if (rows.length >= KPI_MAX_DONG) {
      catBot = count == null || count > rows.length;
      break;
    }
  }
  return { rows, catBot };
}

/* ───────── Danh mục + cài đặt ───────── */

export async function getDanhMucDb(): Promise<DanhMucPakh[]> {
  const { data, error } = await db
    .from(BANG_DANH_MUC)
    .select('*')
    .order('loai', { ascending: true })
    .order('thu_tu', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error);
  return ((data ?? []) as Row[]).map(mapDanhMuc);
}

export async function themDanhMucDb(loai: LoaiDanhMuc, ten: string, thuTu: number): Promise<void> {
  const { error } = await db.from(BANG_DANH_MUC).insert({ loai, ten: ten.trim(), thu_tu: thuTu });
  if (error) throwDbError(error);
}

export async function suaDanhMucDb(
  id: string,
  patch: Partial<Pick<DanhMucPakh, 'ten' | 'thu_tu' | 'dang_dung'>>
): Promise<void> {
  const body: Row = { ...patch };
  if (typeof patch.ten === 'string') body.ten = patch.ten.trim();
  const { error } = await db.from(BANG_DANH_MUC).update(body).eq('id', Number(id));
  if (error) throwDbError(error);
}

export async function getCaiDatDb(): Promise<CaiDatPakh> {
  const { data, error } = await db.from(BANG_CAI_DAT).select('nguong_canh_bao_pct').eq('id', 1).maybeSingle();
  if (error) throwDbError(error);
  const v = data ? Number((data as Row).nguong_canh_bao_pct) : NaN;
  return { nguong_canh_bao_pct: Number.isFinite(v) ? v : NGUONG_CANH_BAO_MAC_DINH };
}

export async function luuCaiDatDb(nguongPct: number): Promise<void> {
  const { error } = await db.from(BANG_CAI_DAT).update({ nguong_canh_bao_pct: nguongPct }).eq('id', 1);
  if (error) throwDbError(error);
}

/* ───────── RPC ───────── */

export async function traContDb(soCont: string): Promise<TraContKetQua | null> {
  const { data, error } = await db.rpc('rpc_pakh_tra_cont', { p_so_cont: soCont.trim() });
  if (error) throwDbError(error);
  if (!data || typeof data !== 'object') return null;
  return data as unknown as TraContKetQua;
}

export async function chuyenTrangThaiDb(id: string, den: TrangThaiPakh, ghiChu: string): Promise<void> {
  const { error } = await db.rpc('rpc_pakh_chuyen_trang_thai', {
    p_id: Number(id),
    p_den: den,
    p_ghi_chu: ghiChu.trim() || null,
  });
  if (error) throwDbError(error);
}

/* ───────── Ghi vụ việc ───────── */

function payloadVuViec(v: VuViecFormValues): Row {
  const soNgayNeo = v.so_ngay_neo === '' || v.so_ngay_neo == null ? null : Number(v.so_ngay_neo);
  return rongThanhNull({
    ngay_nhan: v.ngay_nhan,
    so_cont: v.so_cont.trim(),
    so_xe: v.so_xe?.trim() ?? null,
    khach_hang: v.khach_hang?.trim() ?? null,
    ngay_xuat_cont: v.ngay_xuat_cont ?? null,
    pham_cap: v.pham_cap?.trim() ?? null,
    port: v.port?.trim() ?? null,
    so_ngay_neo: soNgayNeo,
    farm_dong: v.farm_dong?.trim() ?? null,
    mo_ta: v.mo_ta?.trim() ?? null,
    ...payloadKhacPhuc(v),
  });
}

/** Chỉ phần «Khắc phục» — vụ đã chốt thì DB chỉ cho sửa đúng các cột này. */
function payloadKhacPhuc(v: VuViecFormValues): Row {
  return rongThanhNull({
    nguyen_nhan_goc: v.nguyen_nhan_goc?.trim() ?? null,
    bien_phap_khac_phuc: v.bien_phap_khac_phuc?.trim() ?? null,
    han_khac_phuc: v.han_khac_phuc ?? null,
    id_nguoi_phu_trach: toNum(v.id_nguoi_phu_trach),
    hinh_anh_urls: v.hinh_anh_urls ?? [],
  });
}

function payloadDongLoi(idVu: number, d: VuViecFormValues['dong_loi'][number], thuTu: number): Row {
  const laFarm = d.loai_don_vi === 'farm';
  return {
    id_vu_viec: idVu,
    loai_don_vi: d.loai_don_vi,
    id_chi_nhanh: laFarm ? toNum(d.id_chi_nhanh) : null,
    id_nhom_nguyen_nhan: toNum(d.id_nhom_nguyen_nhan),
    id_loai_loi: toNum(d.id_loai_loi),
    sl_thung_xuat: num(d.sl_thung_xuat),
    sl_thung_loi: num(d.sl_thung_loi),
    boi_thuong_usd: num(d.boi_thuong_usd),
    ghi_chu: d.ghi_chu?.trim() || null,
    thu_tu: thuTu,
  };
}

/** Xoá dòng bị bỏ, update dòng có id, insert dòng mới. */
async function luuDongLoi(idVu: number, dong: VuViecFormValues['dong_loi'], idDongCu: string[]): Promise<void> {
  const giu = new Set(dong.map((d) => d.id).filter((x): x is string => !!x));
  const xoa = idDongCu.filter((id) => !giu.has(id)).map(Number);
  if (xoa.length > 0) {
    const { error } = await db.from(BANG_DONG_LOI).delete().in('id', xoa);
    if (error) throwDbError(error);
  }
  const moi: Row[] = [];
  for (let i = 0; i < dong.length; i += 1) {
    const d = dong[i];
    const body = payloadDongLoi(idVu, d, i);
    if (d.id) {
      const { error } = await db.from(BANG_DONG_LOI).update(body).eq('id', Number(d.id));
      if (error) throwDbError(error);
    } else {
      moi.push(body);
    }
  }
  if (moi.length > 0) {
    const { error } = await db.from(BANG_DONG_LOI).insert(moi);
    if (error) throwDbError(error);
  }
}

export async function createVuViecDb(values: VuViecFormValues): Promise<string> {
  const { data, error } = await db.from(BANG_VU_VIEC).insert(payloadVuViec(values)).select('id').single();
  if (error) throwDbError(error);
  const id = Number((data as Row).id);
  try {
    await luuDongLoi(id, values.dong_loi, []);
  } catch (e) {
    // Vụ vừa tạo còn «Mới tiếp nhận» → gỡ để không để lại vụ thiếu dòng lỗi.
    await db.from(BANG_VU_VIEC).delete().eq('id', id);
    throw e;
  }
  return String(id);
}

export async function updateVuViecDb(
  id: string,
  values: VuViecFormValues,
  opts: { idDongCu: string[]; chiKhacPhuc: boolean }
): Promise<void> {
  const idNum = Number(id);
  const body = opts.chiKhacPhuc ? payloadKhacPhuc(values) : payloadVuViec(values);
  const { error } = await db.from(BANG_VU_VIEC).update(body).eq('id', idNum);
  if (error) throwDbError(error);
  if (!opts.chiKhacPhuc) await luuDongLoi(idNum, values.dong_loi, opts.idDongCu);
}

export async function deleteVuViecDb(id: string): Promise<void> {
  const { error } = await db.from(BANG_VU_VIEC).delete().eq('id', Number(id));
  if (error) throwDbError(error);
}

/** Xoá nhiều vụ một lần — trigger `fn_pakh_kiem_sua` vẫn chặn vụ đã xử lý nếu không phải quản trị. */
export async function deleteManyVuViecDb(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await db.from(BANG_VU_VIEC).delete().in('id', ids.map(Number));
  if (error) throwDbError(error);
}
