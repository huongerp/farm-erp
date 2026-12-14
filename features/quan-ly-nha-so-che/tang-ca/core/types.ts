/** Phiếu đăng ký & xác nhận OT — bảng `fp_farm_tang_ca_dang_ky` (migration 138). */
export const TRANG_THAI_OT = ['nhap', 'cho_duyet', 'da_duyet', 'khong_duyet'] as const;
export type TrangThaiOt = (typeof TRANG_THAI_OT)[number];

export interface FarmTangCaDangKy {
  id: string;
  ngay: string;
  id_chi_nhanh: string;
  ten_chi_nhanh: string | null;
  trang_thai: TrangThaiOt;
  tp_thung_15h: number;
  buong_ton_nha_cho: number;
  buong_sap_ve: number;
  thung_moi_buong: number;
  /** GENERATED = round((tồn + sắp về) × thùng/buồng) */
  thung_du_kien_them: number;
  ns_chuan: number;
  /** 'HH:MM' hoặc null */
  gio_bat_dau_du_kien: string | null;
  gio_ket_thuc_du_kien: string | null;
  qs_san_xuat: number;
  qs_ngoai_sx: number;
  gio_nghi_8h: string | null;
  anh_nghi_8h_urls: string[];
  gio_vao_ot: string | null;
  anh_vao_ot_urls: string[];
  giam_sat_xac_nhan: boolean;
  ghi_chu: string | null;
  tg_gui_duyet: string | null;
  id_nguoi_duyet: string | null;
  ten_nguoi_duyet?: string | null;
  tg_duyet: string | null;
  ly_do_khong_duyet: string | null;
  id_nguoi_tao: string | null;
  ten_nguoi_tao?: string | null;
  tg_tao: string;
  tg_cap_nhat: string;
}

/** Cài đặt theo mốc «áp dụng từ ngày» — `fp_var_tang_ca_cai_dat`. */
export interface TangCaCaiDat {
  id: string;
  tu_ngay: string;
  nguong_gio_com: number;
  don_gia_suat_com: number;
  ns_chuan: number;
}

export const CAI_DAT_MAC_DINH: Omit<TangCaCaiDat, 'id' | 'tu_ngay'> = {
  nguong_gio_com: 3,
  don_gia_suat_com: 0,
  ns_chuan: 3.3,
};

/** Một ngày trong ảnh chụp chốt suất cơm (jsonb `chi_tiet_ngay`). */
export interface NgaySuatCom {
  ngay: string;
  /** Suất được tính (phiếu OT đã duyệt). */
  suat: number;
  /** Suất đủ giờ nhưng phiếu OT chưa duyệt / chưa có phiếu — không tính tiền. */
  suatChuaDuyet: number;
  /** Giờ OT thực tế (giờ đồng hồ, lớn nhất các chuyền sản xuất). */
  gioOt: number;
  donGia: number;
  tien: number;
}

export interface TangCaChotThang {
  id: string;
  id_chi_nhanh: string;
  thang: string;
  so_suat: number;
  tong_tien: number;
  chi_tiet_ngay: NgaySuatCom[];
  nguoi_chot: string | null;
  tg_chot: string;
}
