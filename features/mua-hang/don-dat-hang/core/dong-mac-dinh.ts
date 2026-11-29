/**
 * Mặc định DM kế toán + Phân loại cho MỘT dòng đơn đặt hàng (ghép luật ở
 * `kho-van/danh-muc-ke-toan/core/mac-dinh.ts` với dữ liệu ref hàng hoá / DM kế toán).
 */
import { phanLoaiMacDinh, thayTheoMacDinh } from '../../../kho-van/danh-muc-ke-toan/core/mac-dinh';

export interface HangChoMacDinh {
  id_danh_muc_ke_toan_mac_dinh?: string | null;
  ten_danh_muc_cap1?: string;
  ten_danh_muc_cap2?: string;
}

export type DmKeToanTheoId = Record<string, { phan_loai?: string | null } | undefined>;

export interface DongCoMacDinh {
  phan_loai?: string | null;
  id_danh_muc_ke_toan?: string | null;
}

/** Phân loại tự điền khi dòng mang DM kế toán `idDm` (null → theo danh mục hàng hoá). */
export function phanLoaiChoDong(
  hang: HangChoMacDinh | null | undefined,
  idDm: string | null | undefined,
  dmTheoId: DmKeToanTheoId
): string | null {
  return phanLoaiMacDinh(idDm ? dmTheoId[idDm] : null, hang?.ten_danh_muc_cap1, hang?.ten_danh_muc_cap2);
}

/** Điền chỗ trống của dòng theo mặc định (dòng điền sẵn từ phiếu đề xuất, dòng PO cũ). */
export function dienMacDinhDong<T extends DongCoMacDinh>(
  dong: T,
  hang: HangChoMacDinh | null | undefined,
  dmTheoId: DmKeToanTheoId
): T {
  const id_danh_muc_ke_toan = dong.id_danh_muc_ke_toan || hang?.id_danh_muc_ke_toan_mac_dinh || null;
  const phan_loai = dong.phan_loai?.trim() || phanLoaiChoDong(hang, id_danh_muc_ke_toan, dmTheoId);
  return { ...dong, id_danh_muc_ke_toan, phan_loai };
}

/** Đổi hàng hoá trên dòng: DM KT + Phân loại theo hàng mới, trừ ô người dùng đã tự chọn. */
export function doiHangTrenDong<T extends DongCoMacDinh>(
  dong: T,
  hangCu: HangChoMacDinh | null | undefined,
  hangMoi: HangChoMacDinh | null | undefined,
  dmTheoId: DmKeToanTheoId
): T {
  const idDm = thayTheoMacDinh(
    dong.id_danh_muc_ke_toan,
    hangCu?.id_danh_muc_ke_toan_mac_dinh,
    hangMoi?.id_danh_muc_ke_toan_mac_dinh
  );
  const phan_loai = thayTheoMacDinh(
    dong.phan_loai,
    phanLoaiChoDong(hangCu, dong.id_danh_muc_ke_toan, dmTheoId),
    phanLoaiChoDong(hangMoi, idDm, dmTheoId)
  );
  return { ...dong, id_danh_muc_ke_toan: idDm, phan_loai };
}

/** Đổi DM kế toán trên dòng: Phân loại đi theo nếu đang là giá trị tự điền. */
export function doiDmKeToanTrenDong<T extends DongCoMacDinh>(
  dong: T,
  idDmMoi: string | null,
  hang: HangChoMacDinh | null | undefined,
  dmTheoId: DmKeToanTheoId
): T {
  const phan_loai = thayTheoMacDinh(
    dong.phan_loai,
    phanLoaiChoDong(hang, dong.id_danh_muc_ke_toan, dmTheoId),
    phanLoaiChoDong(hang, idDmMoi, dmTheoId)
  );
  return { ...dong, id_danh_muc_ke_toan: idDmMoi, phan_loai };
}
