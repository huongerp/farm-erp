/** Ghi DM kế toán làm mặc định cho hàng hoá (chọn trong hộp hỏi lúc lưu đơn đặt hàng). */
import { db, throwDbError } from '../../../../lib/db';
import { invalidateRefCache } from '../../../../lib/ref-cache';
import type { HangCanGhiDmKt } from '../../../kho-van/danh-muc-ke-toan/core/mac-dinh';

export async function ghiDmKeToanMacDinhHangHoa(ds: readonly HangCanGhiDmKt[]): Promise<void> {
  if (ds.length === 0) return;
  const theoDm = new Map<string, number[]>();
  for (const h of ds) {
    const ids = theoDm.get(h.id_dm_moi) ?? [];
    ids.push(Number(h.id_hang_hoa));
    theoDm.set(h.id_dm_moi, ids);
  }
  for (const [idDm, ids] of theoDm) {
    const { error } = await db
      .from('fp_mh_danh_sach_hang_hoa')
      .update({ id_danh_muc_ke_toan: Number(idDm) })
      .in('id', ids);
    if (error) throwDbError(error);
  }
  invalidateRefCache('hangHoa');
}
