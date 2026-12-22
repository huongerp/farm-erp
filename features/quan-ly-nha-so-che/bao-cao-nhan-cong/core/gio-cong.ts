/**
 * Giờ công mặc định theo mã chấm công (Cài đặt «Giờ công», migration 154) — chung mọi nhà sơ chế, theo mốc
 * «áp dụng từ ngày». Tra mốc của một ngày: `gioCongTaiNgay` ở `lich-cai-dat.ts`.
 * File này không import `lich-cai-dat` / `thuong-vuot-thung` (hai file đó dùng `GIO_CONG_GOC` lúc nạp module).
 */
import type { ChamCong } from './types';

/** Giờ điền sẵn cho từng mã chấm công; `CA_NGAY` đồng thời là giờ chuẩn của 1 công. */
export type GioCong = Readonly<Record<ChamCong, number>>;

/** Đúng số gieo ở mốc 2000-01-01 — chỉ dùng khi chưa có mốc nào ≤ ngày. */
export const GIO_CONG_GOC: GioCong = { CA_NGAY: 7.5, SANG: 3.75, CHIEU: 3.75, NUA_NGAY: 4, NGHI: 0 };

/** Các mã nhập được ở Cài đặt (nghỉ luôn 0). */
export const MA_GIO_CONG_NHAP = ['CA_NGAY', 'SANG', 'CHIEU', 'NUA_NGAY'] as const satisfies readonly ChamCong[];
export type MaGioCongNhap = (typeof MA_GIO_CONG_NHAP)[number];

export interface MocGioCong {
  /** yyyy-mm-dd */
  tuNgay: string;
  gio: GioCong;
}

export interface DongGioCongDb {
  tu_ngay: string;
  gio_ca_ngay: number | string;
  gio_sang: number | string;
  gio_chieu: number | string;
  gio_nua_ngay: number | string;
}

/** Số giờ gõ tay / đọc DB: "7,5" | 7.5 → số > 0 và ≤ 24, tối đa 2 số lẻ (khớp numeric(4,2)); trống / sai → null. */
export function docGioCong(v: unknown): number | null {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 24 ? n : null;
}

/** Bốn ô nhập → giờ công; còn ô trống / sai → null. */
export function gioCongTuNhap(nhap: Readonly<Record<MaGioCongNhap, unknown>>): GioCong | null {
  const [CA_NGAY, SANG, CHIEU, NUA_NGAY] = MA_GIO_CONG_NHAP.map((ma) => docGioCong(nhap[ma]));
  if (CA_NGAY == null || SANG == null || CHIEU == null || NUA_NGAY == null) return null;
  return { CA_NGAY, SANG, CHIEU, NUA_NGAY, NGHI: 0 };
}

/** Bảng `fp_var_bcnc_gio_cong` → lịch mốc tăng dần theo ngày. */
export function lichGioCongTuDb(rows: readonly DongGioCongDb[]): MocGioCong[] {
  return rows
    .flatMap((r) => {
      const gio = gioCongTuNhap({ CA_NGAY: r.gio_ca_ngay, SANG: r.gio_sang, CHIEU: r.gio_chieu, NUA_NGAY: r.gio_nua_ngay });
      return gio ? [{ tuNgay: String(r.tu_ngay).slice(0, 10), gio }] : [];
    })
    .sort((a, b) => a.tuNgay.localeCompare(b.tuNgay));
}
