/** Giờ công mặc định theo mốc «áp dụng từ ngày» (migration 154), chung mọi nhà sơ chế. */
import { db, throwDbError } from '../../../../lib/db';
import { lichGioCongTuDb, type DongGioCongDb, type GioCong, type MocGioCong } from '../core/gio-cong';

const TABLE = 'fp_var_bcnc_gio_cong';

export async function fetchLichGioCong(): Promise<MocGioCong[]> {
  const { data, error } = await db.from(TABLE).select('tu_ngay,gio_ca_ngay,gio_sang,gio_chieu,gio_nua_ngay').order('tu_ngay');
  if (error) throwDbError(error, { resource: TABLE });
  return lichGioCongTuDb((data ?? []) as DongGioCongDb[]);
}

/** Lưu một mốc (tạo mới nếu chưa có ngày đó). */
export async function luuMocGioCong(tuNgay: string, gio: GioCong): Promise<void> {
  const { error } = await db.from(TABLE).upsert(
    { tu_ngay: tuNgay, gio_ca_ngay: gio.CA_NGAY, gio_sang: gio.SANG, gio_chieu: gio.CHIEU, gio_nua_ngay: gio.NUA_NGAY },
    { onConflict: 'tu_ngay' }
  );
  if (error) throwDbError(error, { resource: `${TABLE}.upsert` });
}

/** Xoá một mốc; các ngày của mốc đó quay về mốc trước. */
export async function xoaMocGioCong(tuNgay: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('tu_ngay', tuNgay);
  if (error) throwDbError(error, { resource: `${TABLE}.delete` });
}
