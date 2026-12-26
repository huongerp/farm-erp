import { z } from 'zod';
import i18n from '../../../../lib/i18n';

const soNguyen = z.coerce.number().int().min(0);

/** Form lịch bảo dưỡng. Ô số trống của NumberInput là 0 → chu kỳ 0 nghĩa là không theo mốc đó. */
export const lichBaoDuongSchema = z
  .object({
    id_tai_san: z.string().min(1, { message: i18n.t('baoTriSuaChua.validation.assetRequired') }),
    noi_dung: z.string().trim().min(1, { message: i18n.t('baoTriSuaChua.lich.validation.noiDung') }).max(300),
    chu_ky_ngay: soNguyen.max(3650),
    chu_ky_km: soNguyen.max(1_000_000),
    moc_ngay: z.string().min(1, { message: i18n.t('baoTriSuaChua.lich.validation.mocNgay') }),
    moc_km: soNguyen,
    nhac_truoc_ngay: soNguyen,
    nhac_truoc_km: soNguyen,
    id_nguoi_phu_trach: z.string().nullable().optional(),
    ghi_chu: z.string().max(1000).optional(),
    dang_dung: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.chu_ky_ngay === 0 && v.chu_ky_km === 0) {
      ctx.addIssue({ code: 'custom', path: ['chu_ky_ngay'], message: i18n.t('baoTriSuaChua.lich.validation.chuKy') });
    }
    if (v.chu_ky_km > 0 && v.moc_km === 0) {
      ctx.addIssue({ code: 'custom', path: ['moc_km'], message: i18n.t('baoTriSuaChua.lich.validation.mocKm') });
    }
  });

export type LichBaoDuongFormValues = z.infer<typeof lichBaoDuongSchema>;
