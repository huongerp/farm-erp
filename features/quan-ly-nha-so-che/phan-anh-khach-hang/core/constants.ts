import type { LoaiDonVi, TrangThaiPakh } from './types';

export const MODULE_ID = 'quan-ly-nha-so-che/phan-anh-khach-hang';

export const BANG_VU_VIEC = 'fp_farm_phan_anh_kh';
export const BANG_DONG_LOI = 'fp_farm_phan_anh_kh_ct';
export const BANG_DANH_MUC = 'fp_farm_phan_anh_kh_danh_muc';
export const BANG_CAI_DAT = 'fp_farm_phan_anh_kh_cai_dat';
export const BANG_LICH_SU = 'fp_farm_phan_anh_kh_lich_su';
export const VIEW_LIST = 'v_fp_farm_phan_anh_kh_list';
export const VIEW_DONG_LOI = 'v_fp_farm_phan_anh_kh_ct';

/** Thứ tự trạng thái — khớp c_thu_tu trong fn_pakh_kiem_sua (migration 114). */
export const THU_TU_TRANG_THAI: readonly TrangThaiPakh[] = [
  'moi_tiep_nhan',
  'dang_dieu_tra',
  'da_chot_boi_thuong',
  'hoan_tat',
];

/** Khoá i18n nhãn + màu badge theo trạng thái. */
export const TRANG_THAI_META: Record<TrangThaiPakh, { labelKey: string; badge: string }> = {
  moi_tiep_nhan: {
    labelKey: 'phanAnhKhachHang.trangThai.moi_tiep_nhan',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  },
  dang_dieu_tra: {
    labelKey: 'phanAnhKhachHang.trangThai.dang_dieu_tra',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  },
  da_chot_boi_thuong: {
    labelKey: 'phanAnhKhachHang.trangThai.da_chot_boi_thuong',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200',
  },
  hoan_tat: {
    labelKey: 'phanAnhKhachHang.trangThai.hoan_tat',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  },
};

export const LOAI_DON_VI: readonly LoaiDonVi[] = ['farm', 'van_tai_cang', 'khach_quan'];

export const LOAI_DON_VI_LABEL_KEY: Record<LoaiDonVi, string> = {
  farm: 'phanAnhKhachHang.donVi.farm',
  van_tai_cang: 'phanAnhKhachHang.donVi.van_tai_cang',
  khach_quan: 'phanAnhKhachHang.donVi.khach_quan',
};

export const NGUONG_CANH_BAO_MAC_DINH = 5;
