/**
 * Công thức «NS kỳ vọng SC» của từng nhà sơ chế, theo mốc «áp dụng từ ngày» (bảng `fp_var_khns_cai_dat`,
 * migration 163) — thuần: NS kỳ vọng = Dự thu (buồng) × kg/buồng ÷ kg một người làm trong ngày.
 */

export interface HeSoKyVong {
  kg_moi_buong: number;
  kg_moi_nguoi: number;
}

export interface MocKyVong extends HeSoKyVong {
  id: string;
  id_chi_nhanh: string;
  tu_ngay: string;
}

/** Trần của hai hệ số — khớp CHECK `fp_var_khnscd_so_chk`. */
export const TRAN_HE_SO: HeSoKyVong = { kg_moi_buong: 1000, kg_moi_nguoi: 100_000 };

/** Mốc của nhà gần nhất tính tới `ngay`; null = nhà chưa cài, cột vẫn gõ tay. */
export function mocTheoNgay<T extends Omit<MocKyVong, 'id'>>(
  mocs: readonly T[],
  idChiNhanh: string,
  ngay: string
): T | null {
  return mocs
    .filter((m) => m.id_chi_nhanh === idChiNhanh && m.tu_ngay <= ngay)
    .reduce<T | null>((a, m) => (a == null || m.tu_ngay > a.tu_ngay ? m : a), null);
}

/** Số người kỳ vọng, làm tròn thường (17,5 → 18). Chưa có dự thu → 0, màn hình hiện «—». */
export function tinhNsKyVong(duThu: number | null, h: HeSoKyVong): number {
  if (duThu == null || !(duThu > 0) || !(h.kg_moi_nguoi > 0)) return 0;
  // Cộng epsilon: 17,5 tính bằng số thực có thể ra 17,499999999999996.
  return Math.round((duThu * h.kg_moi_buong) / h.kg_moi_nguoi + 1e-9);
}

/** Hệ số đang gõ trong màn cài đặt, theo id nhà sơ chế; ô trống = 0. */
export type NhapHeSo = Readonly<Record<string, HeSoKyVong>>;

/**
 * Các mốc cần lưu cho ngày `tuNgay`: chỉ nhà có số khác số đang áp dụng tới ngày đó.
 * `thieu` = nhà mới gõ một trong hai số, hoặc xoá trống số đang có (muốn bỏ công thức thì xoá mốc).
 */
export function locMocThayDoi(
  nhap: NhapHeSo,
  mocs: readonly MocKyVong[],
  tuNgay: string
): { rows: Omit<MocKyVong, 'id'>[]; thieu: string[] } {
  const rows: Omit<MocKyVong, 'id'>[] = [];
  const thieu: string[] = [];
  for (const [id, h] of Object.entries(nhap)) {
    const cu = mocTheoNgay(mocs, id, tuNgay);
    if (h.kg_moi_buong === (cu?.kg_moi_buong ?? 0) && h.kg_moi_nguoi === (cu?.kg_moi_nguoi ?? 0)) continue;
    if (h.kg_moi_buong > 0 && h.kg_moi_nguoi > 0) {
      rows.push({ id_chi_nhanh: id, tu_ngay: tuNgay, kg_moi_buong: h.kg_moi_buong, kg_moi_nguoi: h.kg_moi_nguoi });
    } else {
      thieu.push(id);
    }
  }
  return { rows, thieu };
}
