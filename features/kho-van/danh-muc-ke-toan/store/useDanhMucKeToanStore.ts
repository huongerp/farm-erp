import { createGenericStore, ColumnConfig } from '../../../../store/createGenericStore';
import i18n from '../../../../lib/i18n';

export interface DanhMucKeToanFilters {
  status: string[];
  phan_loai: string[];
}

export const DEFAULT_COLUMNS: ColumnConfig[] = [
  { id: 'ma_dm', label: i18n.t('danhMucKeToan.store.codeCol'), visible: true, minWidth: 100, maxWidth: 160, order: 0 },
  { id: 'ten', label: i18n.t('danhMucKeToan.store.nameCol'), visible: true, minWidth: 180, maxWidth: 320, order: 1 },
  { id: 'phan_loai', label: i18n.t('danhMucKeToan.store.phanLoaiCol'), visible: true, minWidth: 140, maxWidth: 220, order: 2 },
  { id: 'so_hang_hoa', label: i18n.t('danhMucKeToan.store.soHangHoaCol'), visible: true, minWidth: 110, maxWidth: 160, order: 3 },
  { id: 'thu_tu', label: i18n.t('danhMucKeToan.store.orderCol'), visible: true, minWidth: 80, maxWidth: 100, order: 4 },
  { id: 'trang_thai', label: i18n.t('danhMucKeToan.store.statusCol'), visible: true, minWidth: 100, maxWidth: 140, order: 5 },
  { id: 'mo_ta', label: i18n.t('danhMucKeToan.store.descCol'), visible: true, minWidth: 140, maxWidth: 260, order: 6 },
];

const initialFilters: DanhMucKeToanFilters = {
  status: [],
  phan_loai: [],
};

export const useDanhMucKeToanStore = createGenericStore<DanhMucKeToanFilters>(
  initialFilters,
  DEFAULT_COLUMNS,
  'table-danh-muc-ke-toan'
);
