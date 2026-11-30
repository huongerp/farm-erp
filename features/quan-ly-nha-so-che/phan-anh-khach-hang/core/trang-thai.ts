/**
 * Máy trạng thái vụ phản ánh — PHẢI khớp trigger fn_pakh_kiem_sua (migration 114):
 *  - Tiến: được nhảy bước; đích ≥ «Đã chốt bồi thường» cần quyền Duyệt.
 *  - Lùi: đúng 1 bước; từ «Đã chốt» cần Duyệt, từ «Hoàn tất» cần Quản trị.
 *  - Từ «Đã chốt» trở đi: dòng lỗi + thông tin vụ khoá (chỉ quản trị sửa), phần khắc phục vẫn sửa được.
 */
import { THU_TU_TRANG_THAI } from './constants';
import type { TrangThaiPakh } from './types';

export type QuyenCan = 'update' | 'approve' | 'admin';

export interface QuyenNguoiDung {
  canUpdate: boolean;
  canApprove: boolean;
  canAdmin: boolean;
}

const viTri = (tt: TrangThaiPakh) => THU_TU_TRANG_THAI.indexOf(tt);

/** Quyền tối thiểu để chuyển `tu → den`; null = không được chuyển (trùng hoặc lùi quá 1 bước). */
export function quyenCanDeChuyen(tu: TrangThaiPakh, den: TrangThaiPakh): QuyenCan | null {
  const a = viTri(tu);
  const b = viTri(den);
  if (a < 0 || b < 0 || a === b) return null;
  if (b > a) return b >= viTri('da_chot_boi_thuong') ? 'approve' : 'update';
  if (a - b !== 1) return null;
  if (tu === 'hoan_tat') return 'admin';
  if (tu === 'da_chot_boi_thuong') return 'approve';
  return 'update';
}

function co(quyen: QuyenNguoiDung, can: QuyenCan): boolean {
  if (quyen.canAdmin) return true;
  if (can === 'admin') return false;
  if (can === 'approve') return quyen.canApprove;
  return quyen.canUpdate || quyen.canApprove;
}

export function duocChuyen(tu: TrangThaiPakh, den: TrangThaiPakh, quyen: QuyenNguoiDung): boolean {
  const can = quyenCanDeChuyen(tu, den);
  return can !== null && co(quyen, can);
}

/** Trạng thái đích người dùng được chọn từ `tu` (theo thứ tự quy trình). */
export function cacTrangThaiDich(tu: TrangThaiPakh, quyen: QuyenNguoiDung): TrangThaiPakh[] {
  return THU_TU_TRANG_THAI.filter((den) => duocChuyen(tu, den, quyen));
}

/** Vụ đã chốt bồi thường trở đi — dòng lỗi và thông tin vụ bị khoá. */
export function daKhoa(tt: TrangThaiPakh): boolean {
  return viTri(tt) >= viTri('da_chot_boi_thuong');
}

/** Sửa được dòng lỗi / thông tin vụ không. */
export function suaDuocNoiDung(tt: TrangThaiPakh, quyen: QuyenNguoiDung): boolean {
  if (quyen.canAdmin) return true;
  return !daKhoa(tt) && (quyen.canUpdate || quyen.canApprove);
}

/** Xoá được vụ: còn «Mới tiếp nhận» (có quyền xoá) hoặc quản trị. */
export function xoaDuoc(tt: TrangThaiPakh, canDelete: boolean, canAdmin: boolean): boolean {
  return canAdmin || (canDelete && tt === 'moi_tiep_nhan');
}
