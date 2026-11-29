import { z } from 'zod';
import i18n from '../../../../lib/i18n';

export const danhMucKeToanSchema = z.object({
  ma_dm: z.string().trim().max(50, i18n.t('danhMucKeToan.validation.codeMax')).optional(),
  ten: z
    .string()
    .trim()
    .min(1, i18n.t('danhMucKeToan.validation.nameRequired'))
    .max(255, i18n.t('danhMucKeToan.validation.nameMax')),
  phan_loai: z.string().trim().max(100, i18n.t('danhMucKeToan.validation.phanLoaiMax')).optional(),
  mo_ta: z.string().optional(),
  trang_thai: z.enum(['Đang hoạt động', 'Ngừng hoạt động'], {
    message: i18n.t('danhMucKeToan.validation.statusInvalid'),
  }),
  thu_tu: z.coerce.number().int(i18n.t('danhMucKeToan.validation.sortOrderInt')).min(0, i18n.t('danhMucKeToan.validation.sortOrderMin')),
});

export type DanhMucKeToanFormValues = z.infer<typeof danhMucKeToanSchema>;
