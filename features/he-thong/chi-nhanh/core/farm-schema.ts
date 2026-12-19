import { z } from 'zod';
import i18n from '../../../../lib/i18n';
import { TRANG_THAI } from '../../../../lib/constants';

/** Form nhanh quản lý farm trong tab Kế hoạch nhân sự (chỉ các cột cơ bản, không đụng địa chỉ/bản đồ). */
export const farmSchema = z.object({
  ma_chi_nhanh: z
    .string()
    .trim()
    .min(2, i18n.t('branch.validation.codeMin'))
    .max(50, i18n.t('branch.validation.codeMax'))
    .regex(/^[A-Z0-9_]+$/, i18n.t('branch.validation.codeFormat')),
  ten_chi_nhanh: z
    .string()
    .trim()
    .min(2, i18n.t('thuHoach.keHoachNhanSu.farm.tenMin'))
    .max(255, i18n.t('thuHoach.keHoachNhanSu.farm.tenMax')),
  co_so_che: z.boolean(),
  trang_thai: z.enum([TRANG_THAI.DANG_DUNG, TRANG_THAI.NGUNG]),
});

export type FarmFormValues = z.infer<typeof farmSchema>;
