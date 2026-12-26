import type { ThongTinDuyet } from './duyet';

/** Trạng thái phiếu: chờ duyệt, đã duyệt, không duyệt, trích quỹ (đã chi từ quỹ — sau duyệt), đã thanh toán (sau duyệt) */
export type TrangThaiPhieu = 'cho_duyet' | 'da_duyet' | 'khong_duyet' | 'trich_quy' | 'da_thanh_toan';

/** Phiếu bảo trì / sửa chữa – yêu cầu bảo trì hoặc sửa chữa tài sản */
export interface PhieuBaoTriSuaChua {
  id: string;
  /** Mã phiếu tự sinh: CPTS-0001, CPTS-0002, ... */
  ma_phieu: string;
  ngay: string;
  id_tai_san: string;
  ma_tai_san?: string;
  ten_tai_san?: string;
  /** Chi nhánh chọn khi lập phiếu (ảnh chụp, không đổi theo tài sản) */
  id_chi_nhanh?: string | null;
  ten_chi_nhanh?: string | null;
  /** ID loại chi phí (fp_ts_loai_chi_phi) hoặc giá trị legacy: bao_tri | sua_chua */
  id_hang_muc: string;
  ten_hang_muc?: string;
  mo_ta: string;
  so_tien: number;
  /** Số lít — chỉ phiếu loại Nhiên liệu (core/nhien-lieu.ts) */
  so_lit?: number | null;
  so_km?: number | null;
  /** Lịch bảo dưỡng định kỳ mà phiếu thực hiện (core/lich-bao-duong.ts) */
  id_lich_bao_duong?: string | null;
  /** Ngày làm xong — có thì lịch tính lại hạn; trống = mới đề xuất / đang làm */
  ngay_bao_duong_xong?: string | null;
  /** Nhà cung cấp / đơn vị sửa chữa (fp_mh_danh_sach_doi_tac) — không bắt buộc */
  id_nha_cung_cap?: string | null;
  ten_nha_cung_cap?: string | null;
  ghi_chu?: string | null;
  trang_thai: TrangThaiPhieu;
  nguoi_duyet?: string | null;
  id_nguoi_duyet?: string | null;
  /** Thời điểm duyệt / từ chối (ISO) */
  tg_duyet?: string | null;
  id_nguoi_tao: string;
  ten_nguoi_tao?: string | null;
  tg_tao: string;
  tg_cap_nhat: string;
}

/** Payload tạo/sửa phiếu */
export interface PhieuBaoTriSuaChuaCreate {
  ngay: string;
  id_tai_san: string;
  id_chi_nhanh?: string | null;
  ten_chi_nhanh?: string | null;
  id_hang_muc: string;
  /** Lưu tắt theo thiết lập loại chi phí khi tạo/cập nhật */
  ten_hang_muc?: string | null;
  mo_ta: string;
  so_tien: number;
  so_lit?: number | null;
  so_km?: number | null;
  /** Lịch bảo dưỡng định kỳ mà phiếu thực hiện (core/lich-bao-duong.ts) */
  id_lich_bao_duong?: string | null;
  /** Ngày làm xong — có thì lịch tính lại hạn; trống = mới đề xuất / đang làm */
  ngay_bao_duong_xong?: string | null;
  id_nha_cung_cap?: string | null;
  ten_nha_cung_cap?: string | null;
  ghi_chu?: string | null;
  /** Chỉ dùng khi cập nhật phiếu */
  trang_thai?: TrangThaiPhieu;
  /** Có khi trạng thái đổi (core/duyet.ts) — không có thì giữ nguyên người duyệt đã lưu. */
  duyet?: ThongTinDuyet | null;
}
