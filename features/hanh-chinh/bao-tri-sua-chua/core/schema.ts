import { z } from 'zod';
import i18n from '../../../../lib/i18n';

const trangThaiEnum = z.enum(['cho_duyet', 'da_duyet', 'khong_duyet', 'trich_quy', 'da_thanh_toan']);

export const phieuBaoTriSuaChuaSchema = z.object({
  ngay: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.ngayRequired') }),
  id_chi_nhanh: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.chiNhanhRequired') }),
  id_tai_san: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.assetRequired') }),
  id_hang_muc: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.hangMucRequired') }),
  mo_ta: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.moTaRequired') }),
  so_tien: z.coerce.number().min(0, { message: i18n.t('baoTriSuaChua.validation.soTienMin') }),
  so_lit: z.coerce.number().min(0, { message: i18n.t('baoTriSuaChua.validation.soLitMin') }).optional(),
  so_km: z.coerce.number().min(0, { message: i18n.t('baoTriSuaChua.validation.soKmMin') }).optional(),
  id_lich_bao_duong: z.string().optional().nullable(),
  ngay_bao_duong_xong: z.string().optional().nullable(),
  id_nha_cung_cap: z.string().optional().nullable(),
  ghi_chu: z.string().optional().nullable(),
  trang_thai: trangThaiEnum.optional(),
});

export type PhieuBaoTriSuaChuaFormValues = z.infer<typeof phieuBaoTriSuaChuaSchema>;
