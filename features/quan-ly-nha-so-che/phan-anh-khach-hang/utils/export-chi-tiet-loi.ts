/** Xuất tab Chi tiết lỗi (ExportDialog) — đủ cột như file Excel theo dõi phản ánh. */
import type { TFunction } from 'i18next';
import type { ExportColumn } from '../../../../components/shared/LazyExportDialog';
import { formatYmdToDisplay } from '../../../../lib/utils';
import { LOAI_DON_VI_LABEL_KEY, TRANG_THAI_META } from '../core/constants';
import type { DongLoiPakh } from '../core/types';

export const CHI_TIET_LOI_EXPORT_KEYS = [
  'ma_vu_viec',
  'so_xe',
  'so_cont',
  'tuan',
  'ngay_xuat_cont',
  'khach_hang',
  'pham_cap',
  'ngay_nhan',
  'ten_nhom_nguyen_nhan',
  'ten_loai_loi',
  'mo_ta',
  'farm_dong',
  'don_vi_chiu_tn',
  'sl_thung_xuat',
  'sl_thung_loi',
  'ty_le_loi',
  'boi_thuong_usd',
  'trang_thai',
] as const;

/** Khoá cột → khoá nhãn (một số cột dùng nhãn khác tên khoá). */
const NHAN: Record<(typeof CHI_TIET_LOI_EXPORT_KEYS)[number], string> = {
  ma_vu_viec: 'maVuViec',
  so_xe: 'soXe',
  so_cont: 'soCont',
  tuan: 'tuan',
  ngay_xuat_cont: 'ngayXuatCont',
  khach_hang: 'khachHang',
  pham_cap: 'phamCap',
  ngay_nhan: 'ngayNhan',
  ten_nhom_nguyen_nhan: 'nhomNguyenNhan',
  ten_loai_loi: 'loaiLoi',
  mo_ta: 'moTa',
  farm_dong: 'farmDong',
  don_vi_chiu_tn: 'donViChiuTn',
  sl_thung_xuat: 'thungXuat',
  sl_thung_loi: 'thungLoi',
  ty_le_loi: 'tyLeLoi',
  boi_thuong_usd: 'boiThuongUsd',
  trang_thai: 'trangThai',
};

export function tenDonViChiuTn(d: Pick<DongLoiPakh, 'loai_don_vi' | 'ten_chi_nhanh'>, t: TFunction): string {
  return d.loai_don_vi === 'farm' ? (d.ten_chi_nhanh ?? '') : t(LOAI_DON_VI_LABEL_KEY[d.loai_don_vi]);
}

export function getChiTietLoiExportColumns(t: TFunction): ExportColumn[] {
  return CHI_TIET_LOI_EXPORT_KEYS.map((key) => ({ key, label: t(`phanAnhKhachHang.col.${NHAN[key]}`) }));
}

export function mapChiTietLoiRowToExport(d: DongLoiPakh, t: TFunction): Record<string, unknown> {
  return {
    ma_vu_viec: d.ma_vu_viec,
    so_xe: d.so_xe ?? '',
    so_cont: d.so_cont,
    tuan: d.tuan ?? '',
    ngay_xuat_cont: d.ngay_xuat_cont ? formatYmdToDisplay(d.ngay_xuat_cont) : '',
    khach_hang: d.khach_hang ?? '',
    pham_cap: d.pham_cap ?? '',
    ngay_nhan: formatYmdToDisplay(d.ngay_nhan),
    ten_nhom_nguyen_nhan: d.ten_nhom_nguyen_nhan ?? '',
    ten_loai_loi: d.ten_loai_loi ?? '',
    mo_ta: d.mo_ta ?? '',
    farm_dong: d.farm_dong ?? '',
    don_vi_chiu_tn: tenDonViChiuTn(d, t),
    sl_thung_xuat: d.sl_thung_xuat,
    sl_thung_loi: d.sl_thung_loi,
    ty_le_loi: d.ty_le_loi == null ? '' : Math.round(d.ty_le_loi * 10000) / 100,
    boi_thuong_usd: d.boi_thuong_usd,
    trang_thai: t(TRANG_THAI_META[d.trang_thai]?.labelKey ?? '') || d.trang_thai,
  };
}

export const CHI_TIET_LOI_EXPORT_FILE = 'Chi_tiet_loi_phan_anh_khach_hang';
export const CHI_TIET_LOI_EXPORT_SHEET = 'Chi_tiet_loi';
