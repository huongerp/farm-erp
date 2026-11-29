import type { TrangThaiHoatDong } from '../../../../lib/constants';

export interface DanhMucKeToan {
  id: string;
  ma_dm?: string | null;
  ten: string;
  phan_loai?: string | null;
  thu_tu: number;
  trang_thai: TrangThaiHoatDong;
  mo_ta?: string | null;
  tg_tao: string;
  tg_cap_nhat: string;
  /** Số hàng hoá đang gắn DM KT này (đếm client-side; rỗng khi chưa chạy migration 106). */
  so_hang_hoa?: number;
}
