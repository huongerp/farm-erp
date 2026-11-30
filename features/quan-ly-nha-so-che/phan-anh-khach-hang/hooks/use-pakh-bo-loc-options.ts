import { useMemo } from 'react';
import { TRANG_THAI } from '../../../../lib/constants';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import { usePakhDanhMuc } from './use-phan-anh-khach-hang';

/** Danh sách chọn cho chip lọc: farm (chi nhánh đang dùng) + loại lỗi (mọi loại, kể cả đã tắt để lọc dữ liệu cũ). */
export function usePakhBoLocOptions() {
  const { data: branches = [] } = useBranches();
  const { data: danhMuc = [] } = usePakhDanhMuc();
  const farmOptions = useMemo(
    () =>
      branches
        .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG)
        .map((b) => ({ value: b.id, label: b.ten_chi_nhanh })),
    [branches]
  );
  const loaiLoiOptions = useMemo(
    () => danhMuc.filter((d) => d.loai === 'loai_loi').map((d) => ({ value: d.id, label: d.ten })),
    [danhMuc]
  );
  return { farmOptions, loaiLoiOptions, branches, danhMuc };
}
