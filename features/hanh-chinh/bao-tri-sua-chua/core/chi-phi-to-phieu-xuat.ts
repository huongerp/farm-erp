/**
 * Điền sẵn phiếu XUẤT kho (Kho vận) từ phiếu chi phí tài sản — xuất vật tư để sửa chữa tài sản.
 * Thuần, không phụ thuộc React. Vật tư chọn trong PhieuKhoForm nên `chi_tiet` để trống.
 */
import type { PhieuKhoFormValues } from '../../../kho-van/phieu-kho/core/schema';
import type { PhieuBaoTriSuaChua } from './types';

export interface KhoChon {
  id: string;
  id_chi_nhanh?: string | null;
  trang_thai?: string;
  thu_tu?: number;
}

/** Kho mặc định: kho đang hoạt động cùng chi nhánh với phiếu (nhiều kho → `thu_tu` nhỏ nhất); không có → ''. */
export function khoMacDinhTheoChiNhanh(
  idChiNhanh: string | null | undefined,
  khoList: readonly KhoChon[],
  trangThaiHoatDong: string
): string {
  if (!idChiNhanh) return '';
  const cungChiNhanh = khoList
    .filter((k) => k.id_chi_nhanh != null && String(k.id_chi_nhanh) === String(idChiNhanh))
    .filter((k) => !k.trang_thai || k.trang_thai === trangThaiHoatDong)
    .sort((a, b) => (a.thu_tu ?? 0) - (b.thu_tu ?? 0) || Number(a.id) - Number(b.id));
  return cungChiNhanh[0]?.id ?? '';
}

/** Mô tả phiếu xuất: «Sửa chữa TS02-CHICHBAP05 – Bình chích bắp (CPTS-0021)». */
export function moTaPhieuXuatSuaChua(
  phieu: Pick<PhieuBaoTriSuaChua, 'ma_phieu' | 'ma_tai_san' | 'ten_tai_san'>,
  tienTo: string
): string {
  const taiSan = [phieu.ma_tai_san, phieu.ten_tai_san].map((s) => s?.trim()).filter(Boolean).join(' – ');
  const ma = phieu.ma_phieu?.trim();
  return [tienTo, taiSan, ma ? `(${ma})` : ''].filter(Boolean).join(' ');
}

export function chiPhiTaiSanToPhieuXuatPrefill(
  phieu: Pick<PhieuBaoTriSuaChua, 'id' | 'ma_phieu' | 'ma_tai_san' | 'ten_tai_san' | 'id_chi_nhanh'>,
  opts: {
    khoList: readonly KhoChon[];
    trangThaiHoatDong: string;
    /** Chi nhánh dự phòng khi phiếu cũ chưa lưu chi nhánh (suy từ tài sản). */
    idChiNhanhDuPhong?: string | null;
    tienToMoTa: string;
    ngay: string;
  }
): Partial<PhieuKhoFormValues> {
  return {
    id_chi_phi_tai_san: phieu.id,
    ngay: opts.ngay,
    kho_id: khoMacDinhTheoChiNhanh(phieu.id_chi_nhanh || opts.idChiNhanhDuPhong, opts.khoList, opts.trangThaiHoatDong),
    mo_ta: moTaPhieuXuatSuaChua(phieu, opts.tienToMoTa),
    trang_thai: 'Chờ duyệt',
    chi_tiet: [],
  };
}
