/**
 * Dọn thông báo cũ mỗi ngày một lần: gọi `fn_don_thong_bao_cu()` (migration 126) — xoá thông báo
 * đã đọc và sự kiện outbox đã xử lý cũ hơn 90 ngày. Lỗi chỉ ghi log, không làm dừng worker.
 */

import * as db from './db.ts';

const MOT_NGAY_MS = 24 * 60 * 60 * 1000;
/** Chạy lần đầu sau khi khởi động một lúc, tránh tranh tài nguyên với lượt quét outbox đầu tiên. */
const TRE_LAN_DAU_MS = 5 * 60 * 1000;

async function donMotLan(): Promise<void> {
  try {
    const kq = await db.donThongBaoCu();
    if (kq.thong_bao > 0 || kq.su_kien > 0) {
      console.log(`[notify/don-dep] đã xoá ${kq.thong_bao} thông báo, ${kq.su_kien} sự kiện outbox cũ`);
    }
  } catch (e) {
    console.error('[notify/don-dep] lỗi khi dọn thông báo cũ:', (e as Error).message);
  }
}

/** Hẹn dọn định kỳ; trả hàm dừng để tắt service gọn gàng. */
export function khoiDongDonDep(): () => void {
  const lanDau = setTimeout(() => void donMotLan(), TRE_LAN_DAU_MS);
  const hen = setInterval(() => void donMotLan(), MOT_NGAY_MS);
  return () => {
    clearTimeout(lanDau);
    clearInterval(hen);
  };
}
