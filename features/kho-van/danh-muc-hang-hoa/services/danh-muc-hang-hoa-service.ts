import { db, fetchAllRows } from '../../../../lib/db';
import type { DanhMucHangHoa } from '../core/types';
import type { DanhMucHangHoaFormValues } from '../core/schema';
import i18n from '../../../../lib/i18n';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { throwDbError } from '../../../../lib/db-errors';

const TABLE = 'fp_mh_danh_muc_hang_hoa';

const DM_HH_COLUMNS =
  'id,ma_danh_muc,ten_danh_muc,danh_muc_cha_id,thu_tu,mo_ta,id_danh_muc_ke_toan,trang_thai,tg_tao,tg_cap_nhat';

/** Row từ DB fp_mh_danh_muc_hang_hoa */
interface DanhMucHangHoaRow {
  id: number;
  ma_danh_muc: string | null;
  ten_danh_muc: string | null;
  danh_muc_cha_id: number | null;
  thu_tu: number | null;
  mo_ta: string | null;
  id_danh_muc_ke_toan?: number | null;
  trang_thai: string | null;
  tg_tao: string | null;
  tg_cap_nhat: string | null;
}

function rowToDanhMuc(row: DanhMucHangHoaRow): DanhMucHangHoa {
  return {
    id: String(row.id),
    ma_danh_muc: row.ma_danh_muc ?? '',
    ten_danh_muc: row.ten_danh_muc ?? '',
    id_cha: row.danh_muc_cha_id != null ? String(row.danh_muc_cha_id) : null,
    thu_tu: row.thu_tu != null ? Math.max(1, row.thu_tu) : 1,
    mo_ta: row.mo_ta ?? undefined,
    id_danh_muc_ke_toan: row.id_danh_muc_ke_toan != null ? String(row.id_danh_muc_ke_toan) : null,
    trang_thai: (row.trang_thai as DanhMucHangHoa['trang_thai']) ?? TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
    tg_tao: row.tg_tao ?? new Date().toISOString(),
    tg_cap_nhat: row.tg_cap_nhat ?? new Date().toISOString(),
  };
}

const DM_HH_REF_COLUMNS = 'id, ten_danh_muc, danh_muc_cha_id, id_danh_muc_ke_toan';

/** Chỉ cột cần cho buildTenDanhMuc trong ref hàng hóa — nhẹ hơn getAllDanhMucHangHoa. */
export async function getDanhMucHangHoaRefRows(): Promise<
  { id: string; ten_danh_muc: string; id_cha: string | null; id_danh_muc_ke_toan: string | null }[]
> {
  const data = await fetchAllRows<
    Pick<DanhMucHangHoaRow, 'id' | 'ten_danh_muc' | 'danh_muc_cha_id'> & { id_danh_muc_ke_toan?: number | null }
  >(
    (from, to) =>
      db
        .from(TABLE)
        .select(DM_HH_REF_COLUMNS)
        .order('thu_tu', { ascending: true })
        .order('ma_danh_muc', { ascending: true })
        .range(from, to)
  );
  return data.map((row) => ({
    id: String(row.id),
    ten_danh_muc: row.ten_danh_muc ?? '',
    id_cha: row.danh_muc_cha_id != null ? String(row.danh_muc_cha_id) : null,
    id_danh_muc_ke_toan: row.id_danh_muc_ke_toan != null ? String(row.id_danh_muc_ke_toan) : null,
  }));
}

export const getAllDanhMucHangHoa = async (): Promise<DanhMucHangHoa[]> => {
  const data = await fetchAllRows<DanhMucHangHoaRow>((from, to) =>
    db
      .from(TABLE)
      .select(DM_HH_COLUMNS)
      .order('thu_tu', { ascending: true })
      .order('ma_danh_muc', { ascending: true })
      .range(from, to)
  );
  return data.map(rowToDanhMuc);
};

/** Danh mục cấp 2 (có danh_muc_cha_id), kèm tên danh mục cha để hiển thị "Cấp 1 / Cấp 2". */
export interface DanhMucCap2WithParent {
  id: string;
  ten_danh_muc: string;
  id_cha: string | null;
  ten_danh_muc_cha: string;
}

/** Chỉ lấy các danh mục cấp 2 (dùng cho form Danh sách hàng hóa – chọn danh mục cấp 2, tự suy ra cấp 1). */
export const getDanhMucCap2WithParent = async (): Promise<DanhMucCap2WithParent[]> => {
  const all = await getAllDanhMucHangHoa();
  const byId: Record<string, string> = {};
  all.forEach((d) => {
    byId[d.id] = d.ten_danh_muc;
  });
  return all
    .filter((d) => d.id_cha != null && d.id_cha.trim() !== '')
    .map((d) => ({
      id: d.id,
      ten_danh_muc: d.ten_danh_muc,
      id_cha: d.id_cha,
      ten_danh_muc_cha: (d.id_cha && byId[d.id_cha]) ?? '',
    }));
};

export const getDanhMucHangHoaById = async (id: string): Promise<DanhMucHangHoa | null> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;
  const { data: row, error } = await db
    .from(TABLE)
    .select(DM_HH_COLUMNS)
    .eq('id', idNum)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;
  return rowToDanhMuc(row as DanhMucHangHoaRow);
};

export const createDanhMucHangHoa = async (
  data: DanhMucHangHoaFormValues
): Promise<DanhMucHangHoa> => {
  const payload = {
    ma_danh_muc: data.ma_danh_muc.trim().toUpperCase(),
    ten_danh_muc: data.ten_danh_muc.trim(),
    danh_muc_cha_id: data.id_cha && data.id_cha.trim() ? Number(data.id_cha) : null,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
    mo_ta: data.mo_ta?.trim() || null,
    id_danh_muc_ke_toan: data.id_danh_muc_ke_toan ? Number(data.id_danh_muc_ke_toan) : null,
    trang_thai: data.trang_thai,
  };

  const { data: inserted, error } = await db.from(TABLE).insert(payload).select(DM_HH_COLUMNS).single();
  if (error) throwDbError(error);
  return rowToDanhMuc(inserted as DanhMucHangHoaRow);
};

export const updateDanhMucHangHoa = async (
  id: string,
  data: DanhMucHangHoaFormValues
): Promise<DanhMucHangHoa> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('danhMucHangHoa.service.notFound'));

  const payload = {
    ma_danh_muc: data.ma_danh_muc.trim().toUpperCase(),
    ten_danh_muc: data.ten_danh_muc.trim(),
    danh_muc_cha_id: data.id_cha && data.id_cha.trim() ? Number(data.id_cha) : null,
    thu_tu: Math.max(1, data.thu_tu ?? 1),
    mo_ta: data.mo_ta?.trim() || null,
    id_danh_muc_ke_toan: data.id_danh_muc_ke_toan ? Number(data.id_danh_muc_ke_toan) : null,
    trang_thai: data.trang_thai,
    tg_cap_nhat: new Date().toISOString(),
  };

  const { data: updated, error } = await db
    .from(TABLE)
    .update(payload)
    .eq('id', idNum)
    .select(DM_HH_COLUMNS)
    .single();
  if (error) throwDbError(error);
  return rowToDanhMuc(updated as DanhMucHangHoaRow);
};

export const deleteDanhMucHangHoa = async (id: string): Promise<void> => {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('danhMucHangHoa.service.notFound'));

  const { data: children, error: errSelect } = await db
    .from(TABLE)
    .select('id')
    .eq('danh_muc_cha_id', idNum)
    .limit(1);
  if (errSelect) throwDbError(errSelect);
  if (children && children.length > 0) throw new Error(i18n.t('danhMucHangHoa.service.hasChildren'));

  const { error } = await db.from(TABLE).delete().eq('id', idNum);
  if (error) throwDbError(error);
};

export const deleteDanhMucHangHoaMany = async (ids: string[]): Promise<void> => {
  if (ids.length === 0) return;
  const idNums = ids.map(Number).filter((n) => !Number.isNaN(n));
  if (idNums.length === 0) return;

  const { data: children } = await db
    .from(TABLE)
    .select('id, danh_muc_cha_id')
    .in('danh_muc_cha_id', idNums)
    .limit(1);
  if (children && children.length > 0) throw new Error(i18n.t('danhMucHangHoa.service.hasChildren'));

  const { error } = await db.from(TABLE).delete().in('id', idNums);
  if (error) throwDbError(error);
};

/** Kích hoạt / ngừng nhiều danh mục — một lệnh UPDATE chỉ chạm cột trạng thái. */
export const updateDanhMucHangHoaStatusMany = async (
  ids: string[],
  status: DanhMucHangHoa['trang_thai']
): Promise<void> => {
  const idNums = ids.map(Number).filter((n) => !Number.isNaN(n));
  if (idNums.length === 0) return;
  const { error } = await db
    .from(TABLE)
    .update({ trang_thai: status, tg_cap_nhat: new Date().toISOString() })
    .in('id', idNums);
  if (error) throwDbError(error);
};

const HANG_HOA_TABLE = 'fp_mh_danh_sach_hang_hoa';

/** Điều kiện «hàng hoá thuộc danh mục này» — gắn trực tiếp cấp 2 hoặc qua cấp 1. */
const dieuKienThuocDanhMuc = (idNum: number) => `danh_muc_id.eq.${idNum},danh_muc_cha_id.eq.${idNum}`;

/** Số hàng hoá thuộc danh mục (cấp 1 hoặc 2) đang chưa gắn DM kế toán. */
export const demHangHoaChuaGanDmKt = async (idDanhMuc: string): Promise<number> => {
  const idNum = Number(idDanhMuc);
  if (Number.isNaN(idNum)) return 0;
  const { count, error } = await db
    .from(HANG_HOA_TABLE)
    .select('id', { count: 'exact', head: true })
    .is('id_danh_muc_ke_toan', null)
    .or(dieuKienThuocDanhMuc(idNum));
  if (error) throwDbError(error);
  return count ?? 0;
};

/** Điền DM kế toán cho hàng hoá thuộc danh mục mà chưa gắn — một lệnh UPDATE; trả số dòng đã điền. */
export const dienDmKtChoHangHoaChuaGan = async (idDanhMuc: string, idDmKt: string): Promise<number> => {
  const idNum = Number(idDanhMuc);
  const idKt = Number(idDmKt);
  if (Number.isNaN(idNum) || Number.isNaN(idKt)) return 0;
  const { data, error } = await db
    .from(HANG_HOA_TABLE)
    .update({ id_danh_muc_ke_toan: idKt })
    .is('id_danh_muc_ke_toan', null)
    .or(dieuKienThuocDanhMuc(idNum))
    .select('id');
  if (error) throwDbError(error);
  return data?.length ?? 0;
};
