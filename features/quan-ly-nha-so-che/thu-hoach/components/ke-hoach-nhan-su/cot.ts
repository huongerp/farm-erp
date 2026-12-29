import type { KeHoachNhanSuTruongSo } from '../../core/ke-hoach-nhan-su';

export const WIDTHS_TABLE_KEY = 'thu-hoach.ke-hoach-nhan-su.v2';

type CotNguon = 'ton_dau_ngay' | 'du_thu' | 'sl_thu_thuc_te' | 'chenh_lech_th' | 'ns_thuc_te' | 'nang_suat_sc';

export type MauCot = 'xanh' | 'cam';

/** Cột tô nền nguyên cột: `o` = ô dữ liệu, `dam` = dòng tổng, `dau` = tiêu đề, `nhan` = nhãn trên thẻ điện thoại. */
export const MAU_COT: Record<MauCot, { o: string; dam: string; dau: string; nhan: string }> = {
  xanh: {
    o: 'bg-sky-50 dark:bg-sky-950/30',
    dam: 'bg-sky-100 dark:bg-sky-900/40',
    dau: 'bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-100',
    nhan: 'text-sky-800 dark:text-sky-200',
  },
  cam: {
    o: 'bg-orange-100 dark:bg-orange-950/40',
    dam: 'bg-orange-200 dark:bg-orange-900/50',
    dau: 'bg-orange-200 dark:bg-orange-900/60 text-orange-900 dark:text-orange-100',
    nhan: 'text-orange-800 dark:text-orange-200',
  },
};

export type CotKeHoach = { labelKey: string; rong: number; min: number; max: number; mau?: MauCot } & (
  | { id: 'nha_so_che' | 'trang_thai' | 'ghi_chu'; loai: 'rieng' }
  | { id: CotNguon; loai: 'nguon' }
  | { id: KeHoachNhanSuTruongSo; loai: 'nhap' }
);

const L = 'thuHoach.keHoachNhanSu.col.';

/**
 * Thứ tự + bề rộng mặc định / sàn / trần các cột; bảng, thẻ điện thoại và chép dòng dùng chung.
 * `tang_cuong_nsc`, `tang_cuong_lo` bỏ khỏi màn hình từ 24/12/2026 (khách yêu cầu); DB và luồng lưu vẫn giữ số đã nhập.
 * `ns_du` giữ loại `nhap` để đi cùng bảng/thẻ/tổng/chép dòng nhưng tự tính trong OSo, không gõ tay.
 */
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
  { id: 'ns_ky_vong_sc', loai: 'nhap', labelKey: `${L}nsKyVongSc`, rong: 104, min: 84, max: 220, mau: 'xanh' },
  { id: 'ns_dam_bao_so_che', loai: 'nhap', labelKey: `${L}nsDamBaoSoChe`, rong: 108, min: 84, max: 220 },
  { id: 'ns_kho', loai: 'nhap', labelKey: `${L}nsKho`, rong: 84, min: 72, max: 180 },
  { id: 'ns_can_bo_sung', loai: 'nhap', labelKey: `${L}nsCanBoSung`, rong: 96, min: 76, max: 180 },
  { id: 'ns_du', loai: 'nhap', labelKey: `${L}nsDu`, rong: 84, min: 72, max: 180 },
  { id: 'nang_suat_sc', loai: 'nguon', labelKey: `${L}nangSuatSc`, rong: 88, min: 76, max: 180, mau: 'cam' },
  { id: 'ghi_chu', loai: 'rieng', labelKey: `${L}ghiChu`, rong: 224, min: 160, max: 600 },
];
