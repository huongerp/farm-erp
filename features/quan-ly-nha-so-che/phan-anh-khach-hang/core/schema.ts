import { z } from 'zod';
import i18n from '../../../../lib/i18n';
import { LOAI_DON_VI } from './constants';

const soKhongAm = z.coerce.number().min(0, i18n.t('phanAnhKhachHang.validation.soKhongAm'));

/** Một dòng lỗi trên form (id có = dòng đang lưu trong DB). */
export const dongLoiFormSchema = z
  .object({
    id: z.string().optional().nullable(),
    loai_don_vi: z.enum(LOAI_DON_VI as unknown as ['farm', 'van_tai_cang', 'khach_quan']),
    id_chi_nhanh: z.string().optional().nullable(),
    id_nhom_nguyen_nhan: z.string().min(1, i18n.t('phanAnhKhachHang.validation.nhomNguyenNhanRequired')),
    id_loai_loi: z.string().min(1, i18n.t('phanAnhKhachHang.validation.loaiLoiRequired')),
    sl_thung_xuat: soKhongAm,
    sl_thung_loi: soKhongAm,
    boi_thuong_usd: soKhongAm,
    ghi_chu: z.string().optional().nullable(),
  })
  .superRefine((d, ctx) => {
    if (d.loai_don_vi === 'farm' && !d.id_chi_nhanh) {
      ctx.addIssue({
        code: 'custom',
        path: ['id_chi_nhanh'],
        message: i18n.t('phanAnhKhachHang.validation.farmRequired'),
      });
    }
    if (d.sl_thung_loi > d.sl_thung_xuat) {
      ctx.addIssue({
        code: 'custom',
        path: ['sl_thung_loi'],
        message: i18n.t('phanAnhKhachHang.validation.loiVuotXuat'),
      });
    }
  });

export const vuViecFormSchema = z.object({
  ngay_nhan: z.string().min(1, i18n.t('phanAnhKhachHang.validation.ngayNhanRequired')),
  so_cont: z
    .string()
    .trim()
    .min(1, i18n.t('phanAnhKhachHang.validation.soContRequired'))
    .max(30, i18n.t('phanAnhKhachHang.validation.soContMax')),
  so_xe: z.string().optional().nullable(),
  khach_hang: z.string().optional().nullable(),
  ngay_xuat_cont: z.string().optional().nullable(),
  pham_cap: z.string().optional().nullable(),
  port: z.string().optional().nullable(),
  so_ngay_neo: z.union([z.literal(''), z.coerce.number().int().min(0)]).optional().nullable(),
  farm_dong: z.string().optional().nullable(),
  mo_ta: z.string().optional().nullable(),
  hinh_anh_urls: z.array(z.string()).default([]),
  nguyen_nhan_goc: z.string().optional().nullable(),
  bien_phap_khac_phuc: z.string().optional().nullable(),
  han_khac_phuc: z.string().optional().nullable(),
  id_nguoi_phu_trach: z.string().optional().nullable(),
  dong_loi: z.array(dongLoiFormSchema).default([]),
});

export type DongLoiFormValues = z.infer<typeof dongLoiFormSchema>;
export type VuViecFormValues = z.infer<typeof vuViecFormSchema>;
/** Kiểu giá trị ĐẦU VÀO của form (số dùng z.coerce nên input là unknown) — dùng cho `useForm<Input, unknown, Values>`. */
export type VuViecFormInput = z.input<typeof vuViecFormSchema>;

/** Dòng trống khi bấm «Thêm dòng lỗi». */
export function dongLoiTrong(): DongLoiFormValues {
  return {
    id: null,
    loai_don_vi: 'farm',
    id_chi_nhanh: null,
    id_nhom_nguyen_nhan: '',
    id_loai_loi: '',
    sl_thung_xuat: 0,
    sl_thung_loi: 0,
    boi_thuong_usd: 0,
    ghi_chu: null,
  };
}

/** Chuẩn hoá chuỗi rỗng → null trước khi gửi PostgREST (cột date/bigint không nhận ''). */
export function rongThanhNull<T extends Record<string, unknown>>(o: T): T {
  const kq: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) kq[k] = typeof v === 'string' && v.trim() === '' ? null : v;
  return kq as T;
}
