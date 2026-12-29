export const MODULE_ID = 'quan-ly-nha-so-che/dinh-bien-vat-tu';

export const NGUON_SAN_LUONG = ['bcsc_thung', 'bcsc_buong_thu_hoach', 'nhap_tay'] as const;
export type NguonSanLuong = (typeof NGUON_SAN_LUONG)[number];

/** Loại sản lượng làm gốc tính định mức (bảng `fp_var_dinh_bien_san_luong`). */
export interface LoaiSanLuong {
  id: string;
  ten: string;
  dvt: string;
  nguon: NguonSanLuong;
  phamCap: string[];
  /** 18 = thùng 18kg, 13 = các thùng còn lại, null = mọi cỡ. */
  coThung: 13 | 18 | null;
  thuTu: number;
  dangDung: boolean;
}

/** Phẩm cấp gợi ý khi khai loại sản lượng — các tên đang dùng ở Báo cáo sơ chế. */
export const PHAM_CAP_GOI_Y = ['Nải', 'CP', 'CP lớn', 'CP nhỏ', 'CP 18kg', '18KG', 'CL', 'Nội địa', 'Nội địa 8kg'] as const;

export type NguonHang = 'mh' | 'sc';

export interface MaHangGan {
  id: string;
  nguon: NguonHang;
  idHangHoa: string;
  ma: string;
  ten: string;
  dvt: string;
  /** 1 đơn vị của mã = bao nhiêu ĐVT kho của vật tư. */
  heSo: number;
}

export interface DinhMucDong {
  /** 'YYYY-MM-01' */
  hieuLucTu: string;
  idSanLuong: string;
  dinhMuc: number;
}

export interface VatTu {
  id: string;
  ten: string;
  dvtKho: string;
  dvtSuDung: string;
  /** 1 ĐVT kho = bao nhiêu ĐVT sử dụng. */
  heSoQuyDoi: number;
  nguongPct: number;
  ghiChu: string;
  thuTu: number;
  dangDung: boolean;
  dinhMuc: DinhMucDong[];
  hangHoa: MaHangGan[];
}

/** Biến động kho trong tháng của 1 mã hàng ở 1 chi nhánh, theo ĐVT kho của vật tư (rpc_dinh_bien_kho_thang). */
export interface DongKho {
  idChiNhanh: string;
  idMaHangGan: string;
  idVatTu: string;
  tonDau: number;
  nhap: number;
  chuyenDen: number;
  chuyenDi: number;
  xuat: number;
  /** Phiếu điều chỉnh kiểm kê, tăng − giảm. */
  dieuChinh: number;
  tonCuoi: number;
}

export interface SoSanLuong {
  idChiNhanh: string;
  idSanLuong: string;
  /** 'YYYY-MM' — bỏ trống thì coi là tháng của kỳ đang xem. */
  thang?: string;
  soLuong: number;
}

export interface TonDem {
  /** 'YYYY-MM-01' */
  thang: string;
  idChiNhanh: string;
  idVatTu: string;
  tonDem: number | null;
  ghiChu: string;
}

/** Dữ liệu ghi 1 vật tư: định mức là TRỌN BỘ của mốc `hieuLucTu`. */
export interface VatTuInput {
  id: string | null;
  ten: string;
  dvtKho: string;
  dvtSuDung: string;
  heSoQuyDoi: number;
  nguongPct: number;
  ghiChu: string;
  thuTu: number;
  dangDung: boolean;
  hieuLucTu: string;
  dinhMuc: { idSanLuong: string; dinhMuc: number }[];
  hangHoa: { nguon: NguonHang; idHangHoa: string; heSo: number }[];
}

export type LoaiSanLuongInput = Omit<LoaiSanLuong, 'id'> & { id: string | null };
