/**
 * Ghép hàng NSC (fp_farm_danh_sach_hang_hoa) sang hàng danh mục Mua hàng (fp_mh_danh_sach_hang_hoa)
 * khi lập đơn đặt hàng từ Đề xuất mua hàng NSC: khớp theo MÃ HÀNG (trim, không phân biệt hoa thường).
 * Mã trống hoặc mã trùng nhiều hàng bên Mua hàng → không tự ghép, người lập chọn tay.
 */

export interface HangMuaHangCoMa {
  id: string;
  ma_hang?: string | null;
  ma_hang_hoa?: string | null;
}

export const chuanHoaMaHang = (ma: string | null | undefined): string => (ma ?? '').trim().toLocaleLowerCase('vi');

/** Bảng mã → id hàng Mua hàng; mã trùng nhiều hàng → null (không ghép được chắc chắn). */
export function taoBangMaHangMuaHang(list: readonly HangMuaHangCoMa[]): Map<string, string | null> {
  const bang = new Map<string, string | null>();
  for (const h of list) {
    const ma = chuanHoaMaHang(h.ma_hang_hoa || h.ma_hang);
    if (!ma) continue;
    bang.set(ma, bang.has(ma) && bang.get(ma) !== h.id ? null : h.id);
  }
  return bang;
}

/** Id hàng Mua hàng khớp mã của hàng NSC, hoặc null nếu không khớp / mã trùng. */
export function ghepHangNsc(maHangNsc: string | null | undefined, bang: ReadonlyMap<string, string | null>): string | null {
  const ma = chuanHoaMaHang(maHangNsc);
  return ma ? (bang.get(ma) ?? null) : null;
}
