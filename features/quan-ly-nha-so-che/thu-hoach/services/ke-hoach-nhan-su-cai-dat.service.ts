/** Công thức NS kỳ vọng SC theo mốc ngày × nhà sơ chế — DB fp_var_khns_cai_dat (migration 163). */
import { db, throwDbError } from '../../../../lib/db';
import type { MocKyVong } from '../core/ke-hoach-nhan-su-cai-dat';

const TABLE = 'fp_var_khns_cai_dat';

export async function getMocKyVongDb(): Promise<MocKyVong[]> {
  const { data, error } = await db
    .from(TABLE)
    .select('id,tu_ngay,id_chi_nhanh,kg_moi_buong,kg_moi_nguoi')
    .order('tu_ngay', { ascending: false })
    .order('id_chi_nhanh', { ascending: true });
  if (error) throwDbError(error, { resource: `${TABLE}.list` });
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    tu_ngay: String(r.tu_ngay).slice(0, 10),
    id_chi_nhanh: String(r.id_chi_nhanh),
    kg_moi_buong: Number(r.kg_moi_buong),
    kg_moi_nguoi: Number(r.kg_moi_nguoi),
  }));
}

/** Lưu các mốc; nhà đã có mốc đúng ngày đó thì sửa mốc ấy. */
export async function luuMocKyVongDb(rows: readonly Omit<MocKyVong, 'id'>[]): Promise<void> {
  const { error } = await db.from(TABLE).upsert(
    rows.map((r) => ({ ...r, id_chi_nhanh: Number(r.id_chi_nhanh) })),
    { onConflict: 'id_chi_nhanh,tu_ngay' }
  );
  if (error) throwDbError(error, { resource: `${TABLE}.save` });
}

export async function xoaMocKyVongDb(id: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('id', Number(id));
  if (error) throwDbError(error, { resource: `${TABLE}.delete` });
}
