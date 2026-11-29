/**
 * VAT của đơn đặt hàng: một mức % cho cả đơn (NULL = không VAT), tính trên tổng tiền hàng (trước thuế).
 * Công thức khớp view v_don_dat_hang_summary (migration 108): tien_vat = round(tong_tien * vat / 100).
 */
import type { ChiTietDonDatHangFlat } from './types';

/** Các mức VAT gợi ý trong ô nhập (vẫn gõ được số khác). */
export const MUC_VAT_GOI_Y = [0, 5, 8, 10] as const;

/** Đơn vị tính của dòng VAT trong file xuất (giống file kế toán). */
export const DVT_DONG_VAT = 'Đợt';

function soHuuHan(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function tinhVatDon(
  tongTien: number | null | undefined,
  vatPhanTram: number | string | null | undefined
): { tienVat: number; tongSauVat: number } {
  const tong = soHuuHan(tongTien) ?? 0;
  const vat = soHuuHan(vatPhanTram) ?? 0;
  const tienVat = Math.round((tong * vat) / 100);
  return { tienVat, tongSauVat: tong + tienVat };
}

/** Đơn có khai VAT (kể cả 0%) — để hiện dòng VAT trên phiếu / file xuất. */
export function coVat(vatPhanTram: number | string | null | undefined): boolean {
  return soHuuHan(vatPhanTram) != null;
}

/** «8» / «8,5» — số % hiển thị gọn. */
export function nhanPhanTramVat(vatPhanTram: number | string | null | undefined): string {
  const n = soHuuHan(vatPhanTram) ?? 0;
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

/**
 * File xuất tab Chi tiết: sau dòng cuối của mỗi đơn có VAT chèn một dòng
 * «VAT x% <số PĐX hoặc số PO>», SL 1, ĐVT Đợt, đơn giá = thành tiền = tiền VAT của cả đơn
 * (lấy từ view nên đúng cả khi bộ lọc chỉ giữ một phần dòng của đơn). Dòng của một đơn có thể
 * nằm rải rác (sắp xếp theo cột khác) — dòng VAT đặt sau lần xuất hiện cuối cùng của đơn.
 */
export function chenDongVatXuat(rows: readonly ChiTietDonDatHangFlat[]): ChiTietDonDatHangFlat[] {
  const viTriCuoi = new Map<string, number>();
  rows.forEach((r, i) => {
    if (coVat(r.vat_phan_tram)) viTriCuoi.set(r.id_don_dat_hang, i);
  });
  if (viTriCuoi.size === 0) return [...rows];

  const out: ChiTietDonDatHangFlat[] = [];
  rows.forEach((r, i) => {
    out.push(r);
    if (viTriCuoi.get(r.id_don_dat_hang) !== i) return;
    const tienVat = soHuuHan(r.tien_vat) ?? 0;
    const thamChieu = (r.so_phieu_de_xuat ?? '').trim() || (r.so_po ?? '').trim();
    out.push({
      ...r,
      id: `vat-${r.id_don_dat_hang}`,
      id_hang_hoa: '',
      ma_hang: '',
      ten_hang: `VAT ${nhanPhanTramVat(r.vat_phan_tram)}% ${thamChieu}`.trim(),
      ten_danh_muc_cap1: '',
      ten_danh_muc_cap2: '',
      phan_loai: null,
      id_danh_muc_ke_toan: null,
      ten_danh_muc_ke_toan: null,
      so_luong: 1,
      don_vi_tinh: DVT_DONG_VAT,
      don_gia: tienVat,
      thanh_tien: tienVat,
      ghi_chu: '',
    });
  });
  return out;
}
