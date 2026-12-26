import { createGenericStore, type ColumnConfig } from '../../../../store/createGenericStore';
import i18n from '../../../../lib/i18n';

const cot = (id: string, minWidth: number, order: number): ColumnConfig => ({
  id,
  label: i18n.t(`baoTriSuaChua.lich.col.${id}`),
  visible: true,
  minWidth,
  order,
});

/** Sắp cố định theo độ gấp (soSanhLich), không cho đổi cột sắp xếp. */
export const LICH_BAO_DUONG_COLUMNS: ColumnConfig[] = [
  cot('tai_san', 210, 0),
  cot('noi_dung', 190, 1),
  cot('tinh_trang', 150, 2),
  cot('han', 130, 3),
  cot('chu_ky', 130, 4),
  cot('lan_gan_nhat', 130, 5),
  cot('nguoi_nhac', 150, 6),
  { id: 'actions', label: '', visible: true, order: 7 },
];

/** Ít dòng, lọc ở client. */
export const useLichBaoDuongStore = createGenericStore<Record<string, never>>(
  {},
  LICH_BAO_DUONG_COLUMNS,
  'table-lich-bao-duong-tai-san'
);
