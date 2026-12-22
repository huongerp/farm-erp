import { z } from 'zod';
import i18n from '../../../../lib/i18n';
import { DU_BAO_CAI_DAT_DU_PHONG } from './cai-dat';

const reqMsg = (key: string) => i18n.t(key);

export const duBaoSlDongThungFormSchema = z.object({
  ngay: z.string().min(1, 'required'),
  id_chi_nhanh: z.preprocess(
    (v) => (v == null || v === '' ? '' : String(v).trim()),
    z.string().min(1, reqMsg('duBaoSlDongThung.validation.branchRequired'))
  ),
  ten_chi_nhanh: z.string().optional().nullable(),
  so_buong_can_mau: z.coerce.number().int().min(0).default(0),
  tong_can_nang_mau: z.coerce.number().min(0).default(0),
  tong_buong_nhap_ke_hoach: z.coerce.number().int().min(0).default(0),
  /** Phần trăm 0–100 (UI); lưu DB = /100 */
  ty_le_thu_hoi_ke_hoach_pct: z.coerce.number().min(0).max(100).default(0),
  quy_cach_dong_thung_ke_hoach: z.coerce.number().min(0).default(0),
  tong_buong_nhap_thuc_te: z.coerce.number().int().min(0).default(0),
  /** Dòng 10.1 — chỉ đọc: lấy từ Đánh giá đầu vào, DB trigger ghi đè khi lưu. */
  so_buong_4_5_nai: z.coerce.number().int().min(0).default(0),
  /** Phần trăm 0–100 (UI); lưu DB = /100. Phiếu mới lấy theo Cài đặt. */
  ty_le_quy_doi_4_5_nai_pct: z.coerce.number().min(0).max(100).default(DU_BAO_CAI_DAT_DU_PHONG.ty_le_quy_doi_4_5_nai_pct),
  ty_le_thu_hoi_thuc_te_pct: z.coerce.number().min(0).max(100).default(0),
  quy_cach_dong_thung_thuc_te: z.coerce.number().min(0).default(0),
  ghi_chu: z.string().max(8000).optional().nullable(),
});

export type DuBaoSlDongThungFormValues = z.infer<typeof duBaoSlDongThungFormSchema>;

/** Dịch lúc báo lỗi, không phải lúc nạp file: chuỗi riêng của module có thể nạp sau file này. */
const loiKhiKiem = (key: string) => ({ error: () => reqMsg(key) });

/** Ô số > 0: nhận dấu phẩy thập phân; bỏ trống là lỗi chứ không thành 0. */
const soDuong = (max: number, loi: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : Number(v.trim().replace(',', '.'))) : v),
    z.number(loiKhiKiem(loi)).min(0.01, loiKhiKiem(loi)).max(max, loiKhiKiem(loi))
  );

/** Một mốc cài đặt số mặc định (khớp CHECK của `fp_var_du_bao_cai_dat`, migration 153). */
export const duBaoCaiDatFormSchema = z.object({
  tu_ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, loiKhiKiem('duBaoSlDongThung.caiDat.loiNgay')),
  /** Trống = mốc chung mọi nhà. */
  id_chi_nhanh: z.preprocess((v) => (v == null || v === '' ? null : String(v)), z.string().nullable()),
  ty_le_thu_hoi_pct: soDuong(100, 'duBaoSlDongThung.caiDat.loiPhanTram'),
  quy_cach_dong_thung: soDuong(1000, 'duBaoSlDongThung.caiDat.loiQuyCach'),
  ty_le_quy_doi_4_5_nai_pct: soDuong(100, 'duBaoSlDongThung.caiDat.loiPhanTram'),
});

export type DuBaoCaiDatFormValues = z.output<typeof duBaoCaiDatFormSchema>;
