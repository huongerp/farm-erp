import { z } from 'zod';
import i18n from '../../../../lib/i18n';

const soNguyen = () =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, i18n.t('kpiAudit.validation.soNguyenKhongAm'))
    .transform((s) => Number(s));

const diem = (batBuoc: boolean) =>
  z
    .string()
    .trim()
    .transform((s) => s.replace(',', '.'))
    .refine((s) => (batBuoc ? s !== '' : true), i18n.t('kpiAudit.validation.diemKhongHopLe'))
    .refine((s) => s === '' || (/^\d+(\.\d+)?$/.test(s) && Number(s) <= 100), i18n.t('kpiAudit.validation.diemKhongHopLe'))
    .transform((s) => (s === '' ? null : Number(s)));

/** Form lượt audit: ô nhập là chuỗi (ô trống ≠ 0), schema đổi sang số. */
export const luotAuditFormSchema = z
  .object({
    ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, i18n.t('kpiAudit.validation.ngayBatBuoc')),
    idNhanVien: z.string().min(1, i18n.t('kpiAudit.validation.nhanVienBatBuoc')),
    idChiNhanh: z.string().min(1, i18n.t('kpiAudit.validation.coSoBatBuoc')),
    hinhThuc: z.enum(['dinh_ky', 'dot_xuat']),
    diemAudit: diem(true),
    du20Muc: z.boolean(),
    guiBcDungHan: z.boolean(),
    soLoi: soNguyen(),
    soLoiCoBangChung: soNguyen(),
    soLoiDongDungHan: soNguyen(),
    soLoiLapLai: soNguyen(),
    ghiChu: z.string(),
    diemTaiKiem: diem(false),
    boSotLoiNghiemTrong: z.boolean(),
  })
  .superRefine((d, ctx) => {
    for (const k of ['soLoiCoBangChung', 'soLoiDongDungHan', 'soLoiLapLai'] as const) {
      if (d[k] > d.soLoi) ctx.addIssue({ code: 'custom', path: [k], message: i18n.t('kpiAudit.validation.vuotSoLoi') });
    }
  });

export type LuotAuditFormInput = z.input<typeof luotAuditFormSchema>;
export type LuotAuditFormOutput = z.output<typeof luotAuditFormSchema>;

/** 1 tiêu chí trong checklist của lượt: Không đạt bắt buộc mô tả lỗi (thiếu ảnh chỉ cảnh báo). */
export const checklistItemSchema = z
  .object({
    idTieuChi: z.string(),
    nhom: z.string(),
    ten: z.string(),
    cachKiem: z.string().nullable(),
    trongYeu: z.boolean(),
    ketQua: z.enum(['dat', 'khong_dat', 'na']).nullable(),
    ghiChu: z.string(),
    anh: z.array(z.string()),
  })
  .superRefine((d, ctx) => {
    if (d.ketQua === 'khong_dat' && d.ghiChu.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['ghiChu'], message: i18n.t('kpiAudit.validation.moTaLoiBatBuoc') });
    }
  });

export const checklistFormSchema = z.array(checklistItemSchema);
