import type { TrangThaiHoatDong } from '../../../../lib/constants';

/** Danh mục hàng hóa: 2 cấp (cha id_cha null, con id_cha = id cha). */
export interface DanhMucHangHoa {
  id: string;
  ma_danh_muc: string;
  ten_danh_muc: string;
  id_cha: string | null;
  thu_tu: number;
  mo_ta?: string;
  /** DM kế toán mặc định — hàng hoá thuộc nhóm mà chưa gắn DM KT riêng sẽ dùng giá trị này. */
  id_danh_muc_ke_toan?: string | null;
  trang_thai: TrangThaiHoatDong;
  tg_tao: string;
  tg_cap_nhat: string;
}
