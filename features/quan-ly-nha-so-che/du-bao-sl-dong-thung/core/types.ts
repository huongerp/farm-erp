/** `mo` = đang mở, `khoa` = đã khóa (chỉ quản trị sửa/xóa). */
export type TrangThaiDuBaoSlDongThungPhieu = 'mo' | 'khoa';

export const TRANG_THAI_DU_BAO_SL_DONG_THUNG = {
  MO: 'mo' as const,
  KHOA: 'khoa' as const,
} as const;

export interface FarmDuBaoSlDongThung {
  id: string;
  ngay: string;
  id_chi_nhanh: string | null;
  ten_chi_nhanh: string | null;
  so_buong_can_mau: number;
  tong_can_nang_mau: number;
  tong_buong_nhap_ke_hoach: number;
  ty_le_thu_hoi_ke_hoach: number;
  quy_cach_dong_thung_ke_hoach: number;
  /** Dòng 10 = max(0, tồn đầu + Tổng thu ĐGĐV − KSC − tồn cuối) — DB trigger ghi (migration 100). */
  tong_buong_nhap_thuc_te: number;
  /**
   * Dòng 10.1 = buồng 4-5 nải (đã trừ huỷ) trong Đánh giá đầu vào cùng ngày + chi nhánh — DB trigger ghi (migration 128).
   * Ba trường quy đổi 4-5 nải để optional: dòng dựng tay (fixture module khác) thiếu thì coi như 0 / 0,65 / tự tính.
   */
  so_buong_4_5_nai?: number;
  /** % quy đổi buồng 4-5 nải về buồng chuẩn, dạng 0–1 (mặc định 0,65) — người dùng nhập. */
  ty_le_quy_doi_4_5_nai?: number;
  /** GENERATED ALWAYS STORED — dòng 10.2 = (10 − 10.1) + 10.1 × tỷ lệ quy đổi. */
  tong_buong_quy_doi_thuc_te?: number;
  /** Tồn đầu / tồn cuối ngày theo Báo cáo sơ chế cùng ngày + chi nhánh — DB trigger ghi. */
  sl_buong_ton_dau_ngay: number;
  sl_buong_ton_cuoi_ngay: number;
  /** Buồng không sơ chế (ĐGĐV so_luong_huy) cùng ngày — trigger ghi (migration 076) */
  so_buong_ksc: number;
  ty_le_thu_hoi_thuc_te: number;
  quy_cach_dong_thung_thuc_te: number;
  /** GENERATED ALWAYS STORED — null khi so_buong_can_mau = 0 */
  can_nang_binh_quan_buong: number | null;
  /** GENERATED ALWAYS STORED */
  tong_khoi_luong_ke_hoach: number;
  /** GENERATED ALWAYS STORED */
  tong_so_thung_ke_hoach: number;
  /** GENERATED ALWAYS STORED */
  tong_khoi_luong_thuc_te: number;
  /** GENERATED ALWAYS STORED */
  tong_so_thung_thuc_te: number;
  ghi_chu: string | null;
  id_nguoi_tao: string | null;
  ten_nguoi_tao: string | null;
  trang_thai: TrangThaiDuBaoSlDongThungPhieu;
  tg_tao: string;
  tg_cap_nhat: string;
}

/** Tồn đầu / tồn cuối ngày của Báo cáo sơ chế (RPC `fn_du_bao_ton_ngay`); chưa có báo cáo = 0. */
export interface DuBaoTonNgay {
  ton_dau: number;
  ton_cuoi: number;
}
