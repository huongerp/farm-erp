import { z } from 'zod';
import i18n from '../../../../lib/i18n';
import { hinhAnhUrlsSchema } from '../../shared/hinh-anh-url-schema';
import { KHAU_CHO, LY_DO_CHO } from './cho-chuoi';

const msg = (k: string) => i18n.t(k);

/** Ô số: chuỗi rỗng → 0, nhận dấu phẩy thập phân. `.max()` đặt trong pipe (bẫy zod v4). */
const soKhongAm = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? 0 : Number(v.replace(',', '.'))) : (v ?? 0)),
    z.number({ error: msg('tangCa.phieu.loi.so') }).min(0, msg('tangCa.phieu.loi.so')).max(max)
  );

const soNguyen = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? 0 : Number(v)) : (v ?? 0)),
    z.number({ error: msg('tangCa.phieu.loi.so') }).int(msg('tangCa.phieu.loi.soNguyen')).min(0).max(max)
  );

const gioHhMm = z
  .string()
  .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, { message: msg('tangCa.phieu.loi.gio') })
  .default('');

export const phieuOtFormSchema = z.object({
  ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: msg('tangCa.phieu.loi.ngay') }),
  id_chi_nhanh: z.string().min(1, msg('tangCa.phieu.loi.farm')),
  ten_chi_nhanh: z.string().max(200).nullable().default(null),
  tp_thung_15h: soKhongAm(100000),
  buong_ton_nha_cho: soNguyen(100000),
  buong_sap_ve: soNguyen(100000),
  thung_moi_buong: soKhongAm(100),
  ns_chuan: soKhongAm(100),
  gio_bat_dau_du_kien: gioHhMm,
  gio_ket_thuc_du_kien: gioHhMm,
  qs_san_xuat: soNguyen(1000),
  qs_ngoai_sx: soNguyen(1000),
  gio_nghi_8h: gioHhMm,
  anh_nghi_8h_urls: hinhAnhUrlsSchema,
  gio_vao_ot: gioHhMm,
  anh_vao_ot_urls: hinhAnhUrlsSchema,
  giam_sat_xac_nhan: z.boolean().default(false),
  ghi_chu: z.string().max(2000).nullable().default(null),
});

export type PhieuOtFormValues = z.output<typeof phieuOtFormSchema>;
export type PhieuOtFormInput = z.input<typeof phieuOtFormSchema>;

export const caiDatFormSchema = z.object({
  tu_ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: msg('tangCa.phieu.loi.ngay') }),
  nguong_gio_com: soKhongAm(24),
  don_gia_suat_com: soKhongAm(10_000_000),
  ns_chuan: soKhongAm(100),
});
export type CaiDatFormValues = z.output<typeof caiDatFormSchema>;

/** Phiếu giờ chờ chuối (migration 162). Ô tỷ lệ trừ trống là LỖI, không coi là 0%. */
export const choChuoiFormSchema = z
  .object({
    ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: msg('tangCa.phieu.loi.ngay') }),
    id_chi_nhanh: z.string().min(1, msg('tangCa.phieu.loi.farm')),
    ten_chi_nhanh: z.string().max(200).nullable().default(null),
    khau: z.enum(KHAU_CHO, { error: msg('tangCa.choChuoi.loi.khau') }),
    so_nguoi: soNguyen(1000).refine((v) => v >= 1, { message: msg('tangCa.choChuoi.loi.soNguoi') }),
    gio_bat_dau: gioHhMm.refine((v) => v !== '', { message: msg('tangCa.phieu.loi.gio') }),
    gio_ket_thuc: gioHhMm.refine((v) => v !== '', { message: msg('tangCa.phieu.loi.gio') }),
    ly_do: z.enum(LY_DO_CHO, { error: msg('tangCa.choChuoi.loi.lyDo') }),
    ty_le_tru: z.preprocess(
      (v) => (typeof v === 'string' ? (v.trim() === '' ? NaN : Number(v.replace(',', '.'))) : v),
      z
        .number({ error: msg('tangCa.choChuoi.loi.tyLe') })
        .min(0, msg('tangCa.choChuoi.loi.tyLe'))
        .max(100, msg('tangCa.choChuoi.loi.tyLe'))
    ),
    anh_bat_dau_urls: hinhAnhUrlsSchema,
    anh_ket_thuc_urls: hinhAnhUrlsSchema,
    ghi_chu: z.string().max(2000).nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (v.gio_bat_dau && v.gio_ket_thuc && v.gio_ket_thuc <= v.gio_bat_dau) {
      ctx.addIssue({ code: 'custom', path: ['gio_ket_thuc'], message: msg('tangCa.choChuoi.loi.gioKetThuc') });
    }
    if (v.ly_do === 'khac' && !v.ghi_chu?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['ghi_chu'], message: msg('tangCa.choChuoi.loi.ghiChuKhac') });
    }
  });
export type ChoChuoiFormValues = z.output<typeof choChuoiFormSchema>;
export type ChoChuoiFormInput = z.input<typeof choChuoiFormSchema>;
