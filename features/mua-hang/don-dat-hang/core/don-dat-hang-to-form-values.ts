import type { PhieuDeXuatVatTu, PhieuDeXuatVatTuChiTiet } from '../../../kho-van/phieu-de-xuat-vat-tu/core/types';
import type { DeXuatMuaHang } from '../../../quan-ly-nha-so-che/de-xuat-mua-hang/core/types';
import type { DonDatHang } from './types';
import type { DonDatHangChiTietFormItem, DonDatHangFormValues } from './schema';
import { ghepDongChon, type DongDaChon } from '../../../../lib/thuc-hien-tung-phan';

/** Dòng chi tiết đơn đặt hàng từ phiếu đề xuất: Mục đích ← ghi chú dòng phiếu. */
export function mapPhieuDeXuatChiTietToDonDatHangLines(
  chiTiet: PhieuDeXuatVatTuChiTiet[] | undefined
): DonDatHangChiTietFormItem[] {
  return (chiTiet ?? []).map((ct) => ({
    id_hang_hoa: ct.id_hang_hoa,
    phan_loai: null,
    id_danh_muc_ke_toan: null,
    muc_dich_su_dung: ct.ghi_chu?.trim() || null,
    so_luong: ct.so_luong,
    don_gia: undefined,
    ghi_chu: '',
  }));
}

/** Dòng đơn theo lựa chọn đặt từng phần (popup / phần còn lại): SL lần này, mục đích ← ghi chú dòng phiếu. */
export function mapDongChonToDonDatHangLines(
  chiTiet: PhieuDeXuatVatTuChiTiet[] | undefined,
  dongChon: readonly DongDaChon[]
): DonDatHangChiTietFormItem[] {
  return mapPhieuDeXuatChiTietToDonDatHangLines(
    ghepDongChon(chiTiet, dongChon).map(({ dong, so_luong }) => ({ ...dong, so_luong }))
  );
}

/**
 * Điền sẵn đơn đặt hàng mới từ phiếu đề xuất liên kết. `dongChon` (popup chọn hàng): chỉ lấy các
 * hàng đó với SL lần này; bỏ trống → mọi dòng đủ SL.
 */
export function phieuDeXuatToDonDatHangPrefill(
  phieu: PhieuDeXuatVatTu,
  dongChon?: readonly DongDaChon[]
): Partial<DonDatHangFormValues> {
  return {
    id_phieu_de_xuat_vat_tu: phieu.id,
    ngay_giao_dk: phieu.ngay_can,
    ghi_chu: phieu.ghi_chu?.trim() || '',
    chi_tiet: dongChon
      ? mapDongChonToDonDatHangLines(phieu.chi_tiet, dongChon)
      : mapPhieuDeXuatChiTietToDonDatHangLines(phieu.chi_tiet),
  };
}

/**
 * Điền sẵn đơn đặt hàng mới từ Đề xuất mua hàng NSC (đặt từng phần). `hangMuaHang`: id hàng NSC → id
 * hàng danh mục Mua hàng (đã ghép theo mã hoặc người lập chọn). Dòng giữ `id_hang_hoa_nguon` = hàng NSC
 * để đếm đã đặt theo đề xuất. Kho nhận = nơi đề xuất (kho NSC).
 */
export function deXuatNscToDonDatHangPrefill(
  phieu: DeXuatMuaHang,
  dongChon: readonly DongDaChon[],
  hangMuaHang: Readonly<Record<string, string>>
): Partial<DonDatHangFormValues> {
  return {
    id_farm_de_xuat_mua_hang: phieu.id,
    id_kho_nhan: phieu.id_noi_de_xuat || undefined,
    ngay_giao_dk: phieu.ngay_can,
    ghi_chu: phieu.ghi_chu?.trim() || '',
    chi_tiet: ghepDongChon(phieu.chi_tiet, dongChon).map(({ dong, so_luong }) => ({
      id_hang_hoa: hangMuaHang[String(dong.id_hang_hoa)] ?? '',
      id_hang_hoa_nguon: String(dong.id_hang_hoa),
      phan_loai: null,
      id_danh_muc_ke_toan: null,
      muc_dich_su_dung: dong.ghi_chu?.trim() || null,
      so_luong,
      don_gia: undefined,
      ghi_chu: dong.thong_so?.trim() || '',
    })),
  };
}

/** Map đơn đặt hàng → giá trị form (tạo/sửa/phê duyệt). */
export function donDatHangToFormValues(
  p: DonDatHang,
  trangThai: DonDatHang['trang_thai'],
  overrideGhiChu?: string
): DonDatHangFormValues {
  return {
    so_po: p.so_po,
    ngay_dat: p.ngay_dat,
    ngay_giao_dk: p.ngay_giao_dk,
    id_nha_cung_cap: p.id_nha_cung_cap,
    id_kho_nhan: p.id_kho_nhan ?? undefined,
    id_phieu_de_xuat_vat_tu: p.id_phieu_de_xuat_vat_tu ?? undefined,
    id_farm_de_xuat_mua_hang: p.id_farm_de_xuat_mua_hang ?? undefined,
    id_nguoi_dat: p.id_nguoi_dat,
    id_nguoi_duyet: p.id_nguoi_duyet ?? undefined,
    dieu_khoan_thanh_toan: p.dieu_khoan_thanh_toan ?? '',
    ghi_chu: overrideGhiChu !== undefined ? overrideGhiChu : (p.ghi_chu ?? ''),
    trang_thai: trangThai,
    chi_tiet: (p.chi_tiet ?? []).map((ct) => ({
      id_hang_hoa: ct.id_hang_hoa,
      phan_loai: ct.phan_loai ?? null,
      id_danh_muc_ke_toan: ct.id_danh_muc_ke_toan ?? null,
      muc_dich_su_dung: ct.muc_dich_su_dung?.trim() || null,
      so_luong: ct.so_luong,
      don_gia: ct.don_gia,
      ghi_chu: ct.ghi_chu ?? '',
      id_hang_hoa_nguon: ct.id_hang_hoa_nguon ?? null,
    })),
  };
}
