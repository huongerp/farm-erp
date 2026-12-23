import type { KeHoachNhanSuTruongSo } from '../../core/ke-hoach-nhan-su';

export const WIDTHS_TABLE_KEY = 'thu-hoach.ke-hoach-nhan-su.v2';

type CotNguon = 'ton_dau_ngay' | 'du_thu' | 'sl_thu_thuc_te' | 'chenh_lech_th' | 'ns_thuc_te' | 'nang_suat_sc';

export type CotKeHoach = { labelKey: string; rong: number; min: number; max: number; toMau?: boolean } & (
  | { id: 'nha_so_che' | 'trang_thai' | 'ghi_chu'; loai: 'rieng' }
  | { id: CotNguon; loai: 'nguon' }
  | { id: KeHoachNhanSuTruongSo; loai: 'nhap' }
);

const L = 'thuHoach.keHoachNhanSu.col.';

/** Thứ tự + bề rộng mặc định / sàn / trần các cột; bảng, thẻ điện thoại và chép dòng dùng chung. */
export const COT_KE_HOACH: CotKeHoach[] = [
  { id: 'nha_so_che', loai: 'rieng', labelKey: `${L}nhaSoChe`, rong: 120, min: 100, max: 260 },
  { id: 'trang_thai', loai: 'rieng', labelKey: `${L}trangThai`, rong: 124, min: 110, max: 240 },
  { id: 'tong_nhan_su', loai: 'nhap', labelKey: `${L}tongNhanSu`, rong: 96, min: 76, max: 180 },
  { id: 'ton_dau_ngay', loai: 'nguon', labelKey: `${L}tonDauNgay`, rong: 84, min: 72, max: 160 },
  { id: 'du_thu', loai: 'nguon', labelKey: `${L}duThu`, rong: 84, min: 72, max: 160 },
  { id: 'sl_thu_thuc_te', loai: 'nguon', labelKey: `${L}slThuThucTe`, rong: 92, min: 76, max: 160 },
  { id: 'chenh_lech_th', loai: 'nguon', labelKey: `${L}chenhLechTh`, rong: 92, min: 76, max: 160 },
  { id: 'ns_thuc_te', loai: 'nguon', labelKey: `${L}nsThucTe`, rong: 96, min: 76, max: 180 },
  { id: 'ns_dk_lam_viec', loai: 'nhap', labelKey: `${L}nsDkLamViec`, rong: 96, min: 76, max: 180 },
  { id: 'ns_ky_vong_sc', loai: 'nhap', labelKey: `${L}nsKyVongSc`, rong: 104, min: 84, max: 220, toMau: true },
  { id: 'ns_dam_bao_so_che', loai: 'nhap', labelKey: `${L}nsDamBaoSoChe`, rong: 108, min: 84, max: 220 },
  { id: 'ns_kho', loai: 'nhap', labelKey: `${L}nsKho`, rong: 84, min: 72, max: 180 },
  { id: 'ns_can_bo_sung', loai: 'nhap', labelKey: `${L}nsCanBoSung`, rong: 96, min: 76, max: 180 },
  { id: 'ns_du', loai: 'nhap', labelKey: `${L}nsDu`, rong: 84, min: 72, max: 180 },
  { id: 'tang_cuong_nsc', loai: 'nhap', labelKey: `${L}tangCuongNsc`, rong: 96, min: 76, max: 180 },
  { id: 'tang_cuong_lo', loai: 'nhap', labelKey: `${L}tangCuongLo`, rong: 96, min: 76, max: 180 },
  { id: 'nang_suat_sc', loai: 'nguon', labelKey: `${L}nangSuatSc`, rong: 88, min: 76, max: 180 },
  { id: 'ghi_chu', loai: 'rieng', labelKey: `${L}ghiChu`, rong: 224, min: 160, max: 600 },
];
