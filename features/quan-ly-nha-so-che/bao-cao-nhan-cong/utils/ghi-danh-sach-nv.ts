import type { UseFormSetValue } from 'react-hook-form';
import type { BaoCaoNhanCongFormValues } from '../core/schema';
import { syncChiTietTotalsFromSub } from '../core/ct-sub';
import { nvKhongTinhGio, subTuDanhSachNv, type NvFormRow } from '../core/danh-sach-nv';

/** Ghi danh sách tên của một chuyền vào form + đếm lại số công của chuyền (Ngoại lệ không có giờ). */
export function ghiDanhSachNv(
  setValue: UseFormSetValue<BaoCaoNhanCongFormValues>,
  chiTietIndex: number,
  next: NvFormRow[],
  ngoaiLe: boolean
): void {
  const opts = { shouldDirty: true } as const;
  setValue(`chi_tiet.${chiTietIndex}.nhan_vien`, ngoaiLe ? nvKhongTinhGio(next) : next, opts);
  if (ngoaiLe) return;
  const sub = subTuDanhSachNv(next);
  const totals = syncChiTietTotalsFromSub(sub);
  setValue(`chi_tiet.${chiTietIndex}.sub`, sub, opts);
  setValue(`chi_tiet.${chiTietIndex}.sl_cong_ngay`, totals.sl_cong_ngay, opts);
  setValue(`chi_tiet.${chiTietIndex}.sl_cong_nua`, totals.sl_cong_nua, opts);
  setValue(`chi_tiet.${chiTietIndex}.sl_tang_ca`, totals.sl_tang_ca, opts);
  setValue(`chi_tiet.${chiTietIndex}.so_gio_tc`, totals.so_gio_tc, opts);
}
