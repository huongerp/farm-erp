/**
 * Cài đặt số mặc định của phiếu dự báo MỚI, theo mốc «áp dụng từ ngày» × nhà (bảng `fp_var_du_bao_cai_dat`) — thuần.
 * Thứ tự tra phải khớp DB trigger `fn_du_bao_trg_mac_dinh_tt` (migration 153).
 */
import type { DuBaoSlDongThungFormValues } from './schema';

export interface DuBaoSoMacDinh {
  /** % 0–100, dùng cho cả kế hoạch và thực tế. */
  ty_le_thu_hoi_pct: number;
  /** kg/thùng, dùng cho cả kế hoạch và thực tế. */
  quy_cach_dong_thung: number;
  /** % 0–100 quy đổi buồng 4-5 nải về buồng chuẩn (dòng 10.2). */
  ty_le_quy_doi_4_5_nai_pct: number;
}

export interface DuBaoCaiDat extends DuBaoSoMacDinh {
  id: string;
  tu_ngay: string;
  /** null = mốc chung mọi nhà. */
  id_chi_nhanh: string | null;
}

/** Dự phòng khi không có mốc nào ≤ ngày phiếu — bằng mốc gieo 2000-01-01 và COALESCE trong trigger. */
export const DU_BAO_CAI_DAT_DU_PHONG: DuBaoSoMacDinh = {
  ty_le_thu_hoi_pct: 95,
  quy_cach_dong_thung: 13,
  ty_le_quy_doi_4_5_nai_pct: 65,
};

type Moc = Omit<DuBaoCaiDat, 'id'>;

/** Mốc riêng của nhà gần nhất ≤ ngày phiếu; không có thì mốc chung gần nhất ≤ ngày phiếu. */
export function caiDatDuBaoTheoNgay(
  mocs: Moc[],
  ngay: string,
  idChiNhanh: string | null | undefined
): DuBaoSoMacDinh {
  const d = ngay.slice(0, 10);
  const ganNhat = (nha: string | null) =>
    mocs
      .filter((m) => m.id_chi_nhanh === nha && m.tu_ngay <= d)
      .reduce<Moc | null>((a, m) => (a == null || m.tu_ngay > a.tu_ngay ? m : a), null);
  const chon = (idChiNhanh ? ganNhat(String(idChiNhanh)) : null) ?? ganNhat(null) ?? DU_BAO_CAI_DAT_DU_PHONG;
  return {
    ty_le_thu_hoi_pct: chon.ty_le_thu_hoi_pct,
    quy_cach_dong_thung: chon.quy_cach_dong_thung,
    ty_le_quy_doi_4_5_nai_pct: chon.ty_le_quy_doi_4_5_nai_pct,
  };
}

/** Các ô của form lấy số mặc định từ cài đặt. */
export type OTheoCaiDat =
  | 'ty_le_thu_hoi_ke_hoach_pct'
  | 'quy_cach_dong_thung_ke_hoach'
  | 'ty_le_quy_doi_4_5_nai_pct'
  | 'ty_le_thu_hoi_thuc_te_pct'
  | 'quy_cach_dong_thung_thuc_te';

/** Đè số cài đặt vào form, trừ ô người dùng đã sửa. `caiDat` null (sửa phiếu cũ / chưa tải) → giữ nguyên. */
export function apCaiDatVaoDuBaoForm(
  values: DuBaoSlDongThungFormValues,
  caiDat: DuBaoSoMacDinh | null | undefined,
  daSua: ReadonlySet<OTheoCaiDat>
): DuBaoSlDongThungFormValues {
  if (!caiDat) return values;
  const theoCaiDat: Record<OTheoCaiDat, number> = {
    ty_le_thu_hoi_ke_hoach_pct: caiDat.ty_le_thu_hoi_pct,
    quy_cach_dong_thung_ke_hoach: caiDat.quy_cach_dong_thung,
    ty_le_quy_doi_4_5_nai_pct: caiDat.ty_le_quy_doi_4_5_nai_pct,
    ty_le_thu_hoi_thuc_te_pct: caiDat.ty_le_thu_hoi_pct,
    quy_cach_dong_thung_thuc_te: caiDat.quy_cach_dong_thung,
  };
  const kq = { ...values };
  for (const o of Object.keys(theoCaiDat) as OTheoCaiDat[]) {
    if (!daSua.has(o)) kq[o] = theoCaiDat[o];
  }
  return kq;
}
