/**
 * Nhắc hạn bảo dưỡng tài sản. Hạn tới theo thời gian chứ không theo thao tác nào, nên không có
 * trigger để bám: mỗi giờ gọi `rpc_tb_quet_lich_bao_duong()` (migration 160), RPC ghi outbox rồi
 * worker xử lý như mọi sự kiện khác. RPC tự nhớ mức đã nhắc → khởi động lại không gửi trùng.
 */

import * as db from './db.ts';
import { gioTheoMuiGioCongTy } from './worker.ts';

const MOT_GIO_MS = 60 * 60 * 1000;
const TRE_LAN_DAU_MS = 60 * 1000;
/** Quét ngoài khung này thì push rơi vào giờ yên lặng mặc định (21h–6h) và mất hẳn. */
const GIO_BAT_DAU = 7;
const GIO_KET_THUC = 21;

async function quetMotLan(): Promise<void> {
  const gio = gioTheoMuiGioCongTy(new Date());
  if (gio < GIO_BAT_DAU || gio >= GIO_KET_THUC) return;
  try {
    const so = await db.quetLichBaoDuong();
    if (so > 0) console.log(`[notify/nhac-bao-duong] nhắc ${so} lịch bảo dưỡng tới hạn`);
  } catch (e) {
    console.error('[notify/nhac-bao-duong] lỗi khi quét hạn:', (e as Error).message);
  }
}

/** Hẹn quét định kỳ; trả hàm dừng để tắt service gọn gàng. */
export function khoiDongNhacBaoDuong(): () => void {
  const lanDau = setTimeout(() => void quetMotLan(), TRE_LAN_DAU_MS);
  const hen = setInterval(() => void quetMotLan(), MOT_GIO_MS);
  return () => {
    clearTimeout(lanDau);
    clearInterval(hen);
  };
}
