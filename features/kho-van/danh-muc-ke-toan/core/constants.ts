/**
 * Phân loại chi phí chuẩn (theo file Excel của kế toán). DM kế toán mang sẵn một giá trị trong
 * danh sách này để dòng đơn đặt hàng tự điền «Phân loại»; vẫn cho gõ thêm giá trị khác.
 */
export const PHAN_LOAI_CHUAN = [
  'Chi phí vận hành',
  'Hạ tầng',
  'Nhiên liệu',
  'Cây giống',
  'Công tác',
  'Chi phí khác',
  'Phân thuốc',
] as const;

export type PhanLoaiChuan = (typeof PHAN_LOAI_CHUAN)[number];

/** Giá trị trạng thái lưu DB (khớp TRANG_THAI_HOAT_DONG ở lib/constants.ts). */
export const DMKT_STATUS_OPTIONS = [
  { value: 1, labelKey: 'common.activeStatus' },
  { value: 0, labelKey: 'common.inactiveStatus' },
] as const;

export const DMKT_MODULE_ID = 'kho-van/danh-muc-ke-toan';
