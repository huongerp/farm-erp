import { db, fetchAllRows } from '../../../../lib/db';
import { getCachedRef, invalidateRefCache, REF_CACHE_KEYS } from '../../../../lib/ref-cache';
import { writeEachImportRow } from '../../../../lib/import-bulk';
import i18n from '../../../../lib/i18n';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { throwDbError } from '../../../../lib/db-errors';
import type { DanhMucKeToan } from '../core/types';
import type { DanhMucKeToanFormValues } from '../core/schema';

const TABLE = 'fp_var_danh_muc_ke_toan';
const COLUMNS = 'id,ma_dm,ten,phan_loai,thu_tu,trang_thai,mo_ta,tg_tao,tg_cap_nhat';

interface DanhMucKeToanRow {
  id: number;
  ma_dm: string | null;
  ten: string | null;
  phan_loai: string | null;
  thu_tu: number | null;
  trang_thai: string | null;
  mo_ta: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

function rowToDanhMuc(row: DanhMucKeToanRow, soHangHoa?: number): DanhMucKeToan {
  return {
    id: String(row.id),
    ma_dm: row.ma_dm ?? null,
    ten: row.ten ?? '',
    phan_loai: row.phan_loai ?? null,
    thu_tu: row.thu_tu ?? 0,
    trang_thai: (row.trang_thai as DanhMucKeToan['trang_thai']) ?? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
    mo_ta: row.mo_ta ?? null,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
    so_hang_hoa: soHangHoa,
  };
}

/** Đếm hàng hoá theo DM KT. Cột chưa có (chưa chạy migration 106) → trả map rỗng, không làm hỏng danh sách. */
async function demHangHoaTheoDanhMuc(): Promise<Map<string, number>> {
  const dem = new Map<string, number>();
  try {
    const rows = await fetchAllRows<{ id_danh_muc_ke_toan: number | null }>((from, to) =>
      db
        .from('fp_mh_danh_sach_hang_hoa')
        .select('id_danh_muc_ke_toan')
        .not('id_danh_muc_ke_toan', 'is', null)
        .range(from, to)
    );
    for (const r of rows) {
      if (r.id_danh_muc_ke_toan == null) continue;
      const k = String(r.id_danh_muc_ke_toan);
      dem.set(k, (dem.get(k) ?? 0) + 1);
    }
  } catch {
    dem.clear();
  }
  return dem;
}

export const getDanhMucKeToanList = async (): Promise<DanhMucKeToan[]> => {
  const [rows, dem] = await Promise.all([
    fetchAllRows<DanhMucKeToanRow>((from, to) =>
      db
        .from(TABLE)
        .select(COLUMNS)
        .order('thu_tu', { ascending: true })
        .order('ten', { ascending: true })
        .range(from, to)
    ),
    demHangHoaTheoDanhMuc(),
  ]);
  return rows.map((r) => rowToDanhMuc(r, dem.get(String(r.id)) ?? 0));
};

/** DM KT tối thiểu cho dropdown ở module khác (hàng hoá, đơn đặt hàng…). */
export interface DanhMucKeToanRef {
  id: string;
  ma_dm: string | null;
  ten: string;
  phan_loai: string | null;
  trang_thai: string;
  thu_tu: number;
}

export const getDanhMucKeToanRef = async (): Promise<DanhMucKeToanRef[]> =>
  getCachedRef(REF_CACHE_KEYS.danhMucKeToan, async () => {
    const rows = await fetchAllRows<DanhMucKeToanRow>((from, to) =>
      db
        .from(TABLE)
        .select('id,ma_dm,ten,phan_loai,thu_tu,trang_thai')
        .order('thu_tu', { ascending: true })
        .order('ten', { ascending: true })
        .range(from, to)
    );
    return rows.map((r) => ({
      id: String(r.id),
      ma_dm: r.ma_dm ?? null,
      ten: r.ten ?? '',
      phan_loai: r.phan_loai ?? null,
      trang_thai: r.trang_thai ?? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
      thu_tu: r.thu_tu ?? 0,
    }));
  });

export const getDanhMucKeToanById = async (id: string): Promise<DanhMucKeToan | null> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;
  const { data: row, error } = await db.from(TABLE).select(COLUMNS).eq('id', idNum).maybeSingle();
  if (error) throwDbError(error);
  return row ? rowToDanhMuc(row as DanhMucKeToanRow) : null;
};

const chuan = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();

/** Bảng nhỏ (vài chục dòng) → so sánh trùng tên (không phân biệt hoa thường) / mã ở client, tránh escape ilike. */
async function kiemTraTrung(data: DanhMucKeToanFormValues, excludeId?: number): Promise<void> {
  const rows = await fetchAllRows<Pick<DanhMucKeToanRow, 'id' | 'ma_dm' | 'ten'>>((from, to) =>
    db.from(TABLE).select('id,ma_dm,ten').range(from, to)
  );
  const ten = chuan(data.ten);
  const ma = chuan(data.ma_dm);
  for (const r of rows) {
    if (excludeId != null && r.id === excludeId) continue;
    if (chuan(r.ten) === ten) throw new Error(i18n.t('danhMucKeToan.service.duplicateName'));
    if (ma && chuan(r.ma_dm) === ma) throw new Error(i18n.t('danhMucKeToan.service.duplicateCode'));
  }
}

function toPayload(data: DanhMucKeToanFormValues) {
  return {
    ma_dm: data.ma_dm?.trim() || null,
    ten: data.ten.trim(),
    phan_loai: data.phan_loai?.trim() || null,
    mo_ta: data.mo_ta?.trim() || null,
    thu_tu: data.thu_tu ?? 0,
    trang_thai: data.trang_thai,
  };
}

export const createDanhMucKeToan = async (data: DanhMucKeToanFormValues): Promise<DanhMucKeToan> => {
  await kiemTraTrung(data);
  const { data: inserted, error } = await db.from(TABLE).insert(toPayload(data)).select(COLUMNS).single();
  if (error) throwDbError(error);
  invalidateRefCache('danhMucKeToan');
  return rowToDanhMuc(inserted as DanhMucKeToanRow);
};

export const updateDanhMucKeToan = async (id: string, data: DanhMucKeToanFormValues): Promise<DanhMucKeToan> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('danhMucKeToan.service.notFound'));
  await kiemTraTrung(data, idNum);
  const { data: updated, error } = await db
    .from(TABLE)
    .update({ ...toPayload(data), tg_cap_nhat: new Date().toISOString() })
    .eq('id', idNum)
    .select(COLUMNS)
    .single();
  if (error) throwDbError(error);
  invalidateRefCache('danhMucKeToan');
  return rowToDanhMuc(updated as DanhMucKeToanRow);
};

export const updateDanhMucKeToanStatus = async (
  id: string,
  status: DanhMucKeToan['trang_thai']
): Promise<DanhMucKeToan> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('danhMucKeToan.service.notFound'));
  const { data: updated, error } = await db
    .from(TABLE)
    .update({ trang_thai: status, tg_cap_nhat: new Date().toISOString() })
    .eq('id', idNum)
    .select(COLUMNS)
    .single();
  if (error) throwDbError(error);
  invalidateRefCache('danhMucKeToan');
  return rowToDanhMuc(updated as DanhMucKeToanRow);
};

export const deleteDanhMucKeToan = async (id: string): Promise<void> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('danhMucKeToan.service.notFound'));
  const { error } = await db.from(TABLE).delete().eq('id', idNum);
  if (error) throwDbError(error);
  invalidateRefCache('danhMucKeToan');
};

export const deleteDanhMucKeToanMany = async (ids: string[]): Promise<void> => {
  const idNums = ids.map(Number).filter((n) => !Number.isNaN(n));
  if (idNums.length === 0) return;
  const { error } = await db.from(TABLE).delete().in('id', idNums);
  if (error) throwDbError(error);
  invalidateRefCache('danhMucKeToan');
};

/** Ghi các dòng đã validate ở `planDanhMucKeToanImport`; lỗi DB gắn lại đúng dòng Excel. */
export const importDanhMucKeToan = (
  items: { row: number; values: Record<string, unknown>; data: DanhMucKeToanFormValues }[]
) => writeEachImportRow(items, (data) => createDanhMucKeToan(data));
