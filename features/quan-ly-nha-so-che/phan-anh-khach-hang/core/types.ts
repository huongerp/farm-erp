/** Theo dõi phản ánh khách hàng — bảng fp_farm_phan_anh_kh* (migration 114). Id dạng string như các module khác. */

export type TrangThaiPakh = 'moi_tiep_nhan' | 'dang_dieu_tra' | 'da_chot_boi_thuong' | 'hoan_tat';

/** Đơn vị chịu trách nhiệm của một dòng lỗi. `farm` thì có id_chi_nhanh. */
export type LoaiDonVi = 'farm' | 'van_tai_cang' | 'khach_quan';

export type LoaiDanhMuc = 'nhom_nguyen_nhan' | 'loai_loi';

/** Dòng của view v_fp_farm_phan_anh_kh_list (tab Vụ việc). */
export interface VuViecPakh {
  id: string;
  ma_vu_viec: string;
  ngay_nhan: string;
  so_cont: string;
  so_xe: string | null;
  khach_hang: string | null;
  ngay_xuat_cont: string | null;
  tuan: number | null;
  nam_tuan: number | null;
  pham_cap: string | null;
  port: string | null;
  so_ngay_neo: number | null;
  farm_dong: string | null;
  mo_ta: string | null;
  hinh_anh_urls: string[];
  trang_thai: TrangThaiPakh;
  nguyen_nhan_goc: string | null;
  bien_phap_khac_phuc: string | null;
  han_khac_phuc: string | null;
  id_nguoi_phu_trach: string | null;
  ten_nguoi_phu_trach: string | null;
  ngay_hoan_tat: string | null;
  id_nguoi_tao: string | null;
  ten_nguoi_tao: string | null;
  tg_tao: string;
  tg_cap_nhat: string;
  so_dong: number;
  tong_thung_xuat: number;
  tong_thung_loi: number;
  ty_le_loi: number | null;
  tong_boi_thuong_usd: number;
  chi_nhanh_ids: string[];
  loai_loi_ids: string[];
  don_vi_chiu_tn: string | null;
  loai_loi: string | null;
}

/** Dòng của view v_fp_farm_phan_anh_kh_ct (tab Chi tiết lỗi, KPI, Thống kê). */
export interface DongLoiPakh {
  id: string;
  id_vu_viec: string;
  thu_tu: number;
  loai_don_vi: LoaiDonVi;
  id_chi_nhanh: string | null;
  ten_chi_nhanh: string | null;
  id_nhom_nguyen_nhan: string | null;
  ten_nhom_nguyen_nhan: string | null;
  id_loai_loi: string | null;
  ten_loai_loi: string | null;
  sl_thung_xuat: number;
  sl_thung_loi: number;
  ty_le_loi: number | null;
  boi_thuong_usd: number;
  ghi_chu: string | null;
  ma_vu_viec: string;
  ngay_nhan: string;
  so_cont: string;
  so_xe: string | null;
  khach_hang: string | null;
  ngay_xuat_cont: string | null;
  tuan: number | null;
  nam_tuan: number | null;
  pham_cap: string | null;
  port: string | null;
  so_ngay_neo: number | null;
  farm_dong: string | null;
  mo_ta: string | null;
  trang_thai: TrangThaiPakh;
}

export interface DanhMucPakh {
  id: string;
  loai: LoaiDanhMuc;
  ten: string;
  thu_tu: number;
  dang_dung: boolean;
}

export interface CaiDatPakh {
  nguong_canh_bao_pct: number;
}

export interface LichSuTrangThaiPakh {
  id: string;
  id_vu_viec: string;
  tu_trang_thai: TrangThaiPakh | null;
  den_trang_thai: TrangThaiPakh;
  ghi_chu: string | null;
  id_nguoi: string | null;
  ten_nguoi: string | null;
  tg: string;
}

/** Kết quả rpc_pakh_tra_cont — gộp mọi phiếu Đăng ký nhận hàng cùng số cont (null = không tìm thấy). */
export interface TraContKetQua {
  so_cont: string;
  so_phieu: number;
  so_xe: string | null;
  khach_hang: string | null;
  ngay_dang_ky: string | null;
  ngay_xuat: string | null;
  farm_dong: string | null;
  chi_nhanh_ids: number[];
}
