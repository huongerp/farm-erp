/** Tham số truy vấn danh sách Hàng hoá — lọc / sắp xếp / cắt trang ở PostgREST. */

export interface HangHoaListServerQuery {
  page: number;
  pageSize: number;
  searchTerm: string;
  /** 'Active' / 'Inactive' theo chip trạng thái. */
  status: string[];
  idDanhMucCha: string[];
  idDanhMuc: string[];
  dvt: string[];
  /** id DM kế toán; có thể kèm HANG_HOA_CHUA_GAN_DM_KT để lấy cả hàng chưa gắn. */
  idDanhMucKeToan: string[];
  sortColumn: string | null;
  sortDirection: 'asc' | 'desc' | null;
  /** Người không được xem giá nhập: ô tìm kiếm không quét `don_gia`, không sắp xếp theo giá. */
  anGia?: boolean;
}

/** Giá trị đặc biệt của chip lọc DM kế toán: hàng chưa gắn DM kế toán. */
export const HANG_HOA_CHUA_GAN_DM_KT = '__chua_gan__';

export const HANG_HOA_SORTABLE_DB_COLUMNS = new Set([
  'ma_hang_hoa',
  'ten_hang_hoa',
  'dvt',
  'pham_cap',
  'don_gia',
  'thu_tu',
  'trang_thai',
  'tg_tao',
  'tg_cap_nhat',
]);

/** Giữ đúng thứ tự cũ của danh sách: thu_tu rồi mã hàng. */
export const HANG_HOA_SORT_MAC_DINH = { column: 'thu_tu', ascending: true } as const;
