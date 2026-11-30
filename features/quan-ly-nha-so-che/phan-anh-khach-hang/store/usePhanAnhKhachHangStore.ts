import { createGenericStore, type ColumnConfig } from '../../../../store/createGenericStore';
import i18n from '../../../../lib/i18n';
import type { DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';

/** Bộ lọc chung của tab Vụ việc và tab Chi tiết lỗi. */
export interface PakhFilters {
  status: string[];
  farmIds: string[];
  loaiLoiIds: string[];
  datePreset: DateRangePresetId;
  customDateFrom: string;
  customDateEnd: string;
}

const initialFilters: PakhFilters = {
  status: [],
  farmIds: [],
  loaiLoiIds: [],
  datePreset: 'all',
  customDateFrom: '',
  customDateEnd: '',
};

const t = (k: string) => i18n.t(`phanAnhKhachHang.col.${k}`);

export const VU_VIEC_COLUMNS: ColumnConfig[] = [
  { id: 'ma_vu_viec', label: t('maVuViec'), visible: true, minWidth: 120, maxWidth: 160, order: 0 },
  { id: 'ngay_nhan', label: t('ngayNhan'), visible: true, minWidth: 100, maxWidth: 130, order: 1 },
  { id: 'so_cont', label: t('soCont'), visible: true, minWidth: 130, maxWidth: 180, order: 2 },
  { id: 'khach_hang', label: t('khachHang'), visible: true, minWidth: 150, maxWidth: 260, order: 3 },
  { id: 'tuan', label: t('tuan'), visible: true, minWidth: 70, maxWidth: 100, order: 4 },
  { id: 'farm_dong', label: t('farmDong'), visible: true, minWidth: 130, maxWidth: 220, order: 5 },
  { id: 'don_vi_chiu_tn', label: t('donViChiuTn'), visible: true, minWidth: 150, maxWidth: 260, order: 6 },
  { id: 'loai_loi', label: t('loaiLoi'), visible: true, minWidth: 150, maxWidth: 260, order: 7 },
  { id: 'tong_thung_loi', label: t('tongThungLoi'), visible: true, minWidth: 100, maxWidth: 140, order: 8 },
  { id: 'ty_le_loi', label: t('tyLeLoi'), visible: true, minWidth: 100, maxWidth: 130, order: 9 },
  { id: 'tong_boi_thuong_usd', label: t('tongBoiThuong'), visible: true, minWidth: 120, maxWidth: 160, order: 10 },
  { id: 'trang_thai', label: t('trangThai'), visible: true, minWidth: 140, maxWidth: 200, order: 11 },
  { id: 'actions', label: '', visible: true, minWidth: 80, maxWidth: 80, order: 12 },
];

export const CHI_TIET_COLUMNS: ColumnConfig[] = [
  { id: 'ma_vu_viec', label: t('maVuViec'), visible: true, minWidth: 120, maxWidth: 160, order: 0 },
  { id: 'so_xe', label: t('soXe'), visible: true, minWidth: 110, maxWidth: 150, order: 1 },
  { id: 'so_cont', label: t('soCont'), visible: true, minWidth: 130, maxWidth: 180, order: 2 },
  { id: 'tuan', label: t('tuan'), visible: true, minWidth: 70, maxWidth: 100, order: 3 },
  { id: 'ngay_xuat_cont', label: t('ngayXuatCont'), visible: true, minWidth: 110, maxWidth: 140, order: 4 },
  { id: 'khach_hang', label: t('khachHang'), visible: true, minWidth: 150, maxWidth: 240, order: 5 },
  { id: 'pham_cap', label: t('phamCap'), visible: true, minWidth: 90, maxWidth: 130, order: 6 },
  { id: 'ngay_nhan', label: t('ngayNhan'), visible: true, minWidth: 100, maxWidth: 130, order: 7 },
  { id: 'ten_nhom_nguyen_nhan', label: t('nhomNguyenNhan'), visible: true, minWidth: 170, maxWidth: 260, order: 8 },
  { id: 'ten_loai_loi', label: t('loaiLoi'), visible: true, minWidth: 130, maxWidth: 200, order: 9 },
  { id: 'mo_ta', label: t('moTa'), visible: true, minWidth: 180, maxWidth: 320, order: 10 },
  { id: 'farm_dong', label: t('farmDong'), visible: true, minWidth: 130, maxWidth: 220, order: 11 },
  { id: 'don_vi_chiu_tn', label: t('donViChiuTn'), visible: true, minWidth: 150, maxWidth: 240, order: 12 },
  { id: 'sl_thung_xuat', label: t('thungXuat'), visible: true, minWidth: 90, maxWidth: 130, order: 13 },
  { id: 'sl_thung_loi', label: t('thungLoi'), visible: true, minWidth: 90, maxWidth: 130, order: 14 },
  { id: 'ty_le_loi', label: t('tyLeLoi'), visible: true, minWidth: 100, maxWidth: 130, order: 15 },
  { id: 'boi_thuong_usd', label: t('boiThuongUsd'), visible: true, minWidth: 110, maxWidth: 150, order: 16 },
  { id: 'trang_thai', label: t('trangThai'), visible: true, minWidth: 140, maxWidth: 200, order: 17 },
];

export const usePhanAnhKhachHangStore = createGenericStore<PakhFilters>(
  initialFilters,
  VU_VIEC_COLUMNS,
  'table-phan-anh-khach-hang'
);

export const usePhanAnhChiTietStore = createGenericStore<PakhFilters>(
  initialFilters,
  CHI_TIET_COLUMNS,
  'table-phan-anh-khach-hang-chi-tiet'
);
