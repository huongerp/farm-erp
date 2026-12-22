import { z } from 'zod';
import i18n from '../../../../lib/i18n';
import { soTuanTrongNamFarm } from './tuan';
import { khoaTen } from './chuan-hoa-ten';
import { coSoMauBuong, dongThieuSoKy, tongTuMauBuong } from './mau-buong';

const reqMsg = (key: string) => i18n.t(key);

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const MA_MAU_RE = /^#[0-9A-F]{6}$/;
/** Giờ cân mẫu nhập từ input type="time" — HH:mm (24 giờ). */
const GIO_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** '' / null / undefined → null; còn lại → chuỗi đã trim. */
const rongThanhNull = (v: unknown) => {
  if (v == null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

/** id bắt buộc (select trả số hoặc chuỗi). */
const idBatBuoc = (msgKey: string) =>
  z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().min(1, reqMsg(msgKey)));

/** id tuỳ chọn — base là pipe nên KHÔNG gọi thêm `.max()` phía sau. */
const idTuyChon = z.preprocess(rongThanhNull, z.string().nullable());

const ghiChuTuyChon = (max: number) => z.string().max(max).optional().nullable();

// ---- Form phiếu -----------------------------------------------------------------

/** Dây nhận TUẦN THU HOẠCH farm (`th_nam`, `th_tuan`); 4 cột ngày chích bắp / thu hoạch do DB tự điền. */
export const dgdvCotFormSchema = z
  .object({
    /** id cột đã lưu (sửa phiếu); bỏ trống = cột mới. */
    id: z.string().optional(),
    th_nam: z.coerce.number().int().min(2000).max(2100),
    th_tuan: z.coerce
      .number({ message: reqMsg('danhGiaDauVao.validation.tuanThuHoachRequired') })
      .int()
      .min(1, reqMsg('danhGiaDauVao.validation.tuanThuHoachRequired'))
      .max(53),
    id_mau_1: idBatBuoc('danhGiaDauVao.validation.mau1Required'),
    id_mau_2: idTuyChon,
    xe_doi: z.boolean().default(false),
    ghi_chu: ghiChuTuyChon(500),
  })
  .superRefine((c, ctx) => {
    if (c.id_mau_2 != null && c.id_mau_2 === c.id_mau_1) {
      ctx.addIssue({ code: 'custom', path: ['id_mau_2'], message: reqMsg('danhGiaDauVao.validation.mau2TrungMau1') });
    }
    if (c.th_tuan > soTuanTrongNamFarm(c.th_nam)) {
      ctx.addIssue({ code: 'custom', path: ['th_tuan'], message: reqMsg('danhGiaDauVao.validation.tuanKhongCoTrongNam') });
    }
  });

/** Chữ gõ tay tuỳ chọn: trim, rỗng → null. */
const chuTuyChon = (max: number) => z.preprocess(rongThanhNull, z.string().max(max).nullable());

export const dgdvLoFormSchema = z.object({
  /** id dòng fp_farm_dgdv_lo đã lưu (sửa phiếu); bỏ trống = lô mới. */
  id: z.string().optional(),
  /** Tên lô: chọn lô có sẵn của chi nhánh hoặc gõ tên mới — lúc lưu, tên chưa có sẽ thành lô mới. */
  ten_lo: z.string().trim().min(1, reqMsg('danhGiaDauVao.validation.loRequired')).max(200),
  /** Tổ trưởng gõ tay. */
  to_truong: chuTuyChon(200),
  ghi_chu: ghiChuTuyChon(2000),
});

/** Số đo của một buồng; '' / null / 0 (ô NumberInput trống) → null. Trần khớp CHECK migration 150. */
const soDoTuyChon = (max: number, nguyen = false) => {
  const so = z.coerce.number({ message: reqMsg('danhGiaDauVao.validation.soKhongAm') }).min(0, reqMsg('danhGiaDauVao.validation.soKhongAm')).max(max);
  return z.preprocess((v) => (v == null || v === '' || Number(v) === 0 ? null : v), (nguyen ? so.int() : so).nullable());
};

/** Một buồng cân mẫu; lô là TÊN như bảng lô của phiếu (tra id lúc lưu). */
export const dgdvMauBuongFormSchema = z.object({
  id: z.string().optional(),
  ten_lo: chuTuyChon(200),
  id_mau_1: idTuyChon,
  id_mau_2: idTuyChon,
  so_ky: soDoTuyChon(200),
  so_nai: soDoTuyChon(30, true),
  size_dau: soDoTuyChon(99.9),
  size_cuoi: soDoTuyChon(99.9),
});

/** Phiếu = 1 chuyến: ngày + chuyến + chi nhánh (năm / tuần farm do DB tự tính từ ngày). */
export const dgdvFormSchema = z
  .object({
    ngay: z.string().regex(YMD_RE, reqMsg('danhGiaDauVao.validation.ngayKhongHopLe')),
    chuyen: z.coerce
      .number({ message: reqMsg('danhGiaDauVao.validation.chuyenKhongHopLe') })
      .int(reqMsg('danhGiaDauVao.validation.chuyenKhongHopLe'))
      .min(1, reqMsg('danhGiaDauVao.validation.chuyenKhongHopLe'))
      .max(99, reqMsg('danhGiaDauVao.validation.chuyenKhongHopLe')),
    id_chi_nhanh: idBatBuoc('danhGiaDauVao.validation.branchRequired'),
    ghi_chu: ghiChuTuyChon(8000),
    /** Quản lý lô — gõ tay. */
    qll: chuTuyChon(200),
    /** Giờ cân mẫu buồng của chuyến; '' → null. Base là pipe → không gọi `.max()` sau. */
    gio_can_mau: z.preprocess(
      rongThanhNull,
      z
        .string()
        .regex(GIO_RE, reqMsg('danhGiaDauVao.validation.gioKhongHopLe'))
        .nullable()
    ),
    /** Số buồng cân mẫu; '' / null → 0. */
    so_buong_can_mau: z.preprocess(
      (v) => (v === '' || v == null ? 0 : v),
      z.coerce.number({ message: reqMsg('danhGiaDauVao.validation.soNguyenKhongAm') }).int(reqMsg('danhGiaDauVao.validation.soNguyenKhongAm')).min(0, reqMsg('danhGiaDauVao.validation.soNguyenKhongAm'))
    ),
    /** Tổng trọng lượng cân mẫu (kg); '' / null → 0. */
    tong_can_nang_mau: z.preprocess(
      (v) => (v === '' || v == null ? 0 : v),
      z.coerce.number({ message: reqMsg('danhGiaDauVao.validation.soKhongAm') }).min(0, reqMsg('danhGiaDauVao.validation.soKhongAm'))
    ),
    /** Thứ tự mảng = stt khi lưu. */
    cot: z.array(dgdvCotFormSchema).default([]),
    lo: z.array(dgdvLoFormSchema).default([]),
    mau_buong: z.array(dgdvMauBuongFormSchema).default([]),
  })
  .superRefine((f, ctx) => {
    const daGap = new Set<string>();
    f.lo.forEach((l, i) => {
      const k = khoaTen(l.ten_lo);
      if (!k) return;
      if (daGap.has(k)) {
        ctx.addIssue({ code: 'custom', path: ['lo', i, 'ten_lo'], message: reqMsg('danhGiaDauVao.validation.loTrung') });
      }
      daGap.add(k);
    });
    for (const i of dongThieuSoKy(f.mau_buong)) {
      ctx.addIssue({ code: 'custom', path: ['mau_buong', i, 'so_ky'], message: reqMsg('danhGiaDauVao.validation.thieuSoKy') });
    }
    // Có kg cân mẫu mà không có buồng → không tính được bình quân; báo ở ô số buồng.
    if (!tongTuMauBuong(f.mau_buong) && f.tong_can_nang_mau > 0 && f.so_buong_can_mau === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['so_buong_can_mau'],
        message: reqMsg('danhGiaDauVao.validation.buongCanMauRequired'),
      });
    }
  })
  // Bỏ dòng mẫu chưa có số; có số ký từng buồng thì tổng của phiếu lấy từ các dòng.
  .transform((f) => {
    const tong = tongTuMauBuong(f.mau_buong);
    return {
      ...f,
      mau_buong: f.mau_buong.filter(coSoMauBuong),
      ...(tong && { so_buong_can_mau: tong.soBuong, tong_can_nang_mau: tong.tongKg }),
    };
  });

export type DgdvCotFormValues = z.infer<typeof dgdvCotFormSchema>;
export type DgdvLoFormValues = z.infer<typeof dgdvLoFormSchema>;
export type DgdvMauBuongFormValues = z.infer<typeof dgdvMauBuongFormSchema>;
export type DgdvFormValues = z.infer<typeof dgdvFormSchema>;

// ---- Danh mục (dialog Cài đặt) --------------------------------------------------

export const mauDayFormSchema = z.object({
  ten: z.string().trim().min(1, reqMsg('danhGiaDauVao.validation.tenRequired')).max(100),
  /** Chuẩn hoá chữ hoa trước khi kiểm (#rrggbb → #RRGGBB), khớp CHECK ở DB. */
  ma_mau: z.string().trim().toUpperCase().regex(MA_MAU_RE, reqMsg('danhGiaDauVao.validation.maMauKhongHopLe')),
  thu_tu: z.coerce.number().int().min(0).default(0),
  dang_dung: z.boolean().default(true),
});

export const loThuHoachFormSchema = z.object({
  ten_lo: z.string().trim().min(1, reqMsg('danhGiaDauVao.validation.tenRequired')).max(200),
  id_chi_nhanh: idBatBuoc('danhGiaDauVao.validation.branchRequired'),
  to_truong: chuTuyChon(200),
  ghi_chu: ghiChuTuyChon(2000),
  thu_tu: z.coerce.number().int().min(0).default(0),
  dang_dung: z.boolean().default(true),
});

export const dgdvLyDoFormSchema = z.object({
  ten: z.string().trim().min(1, reqMsg('danhGiaDauVao.validation.tenRequired')).max(200),
  loai: z.enum(['danh_gia', 'loi']),
  thu_tu: z.coerce.number().int().min(0).default(0),
  /** Checkbox «Lỗi» — chỉ nhóm đánh giá; optional để form cũ thiếu field không vỡ. */
  la_loi: z.boolean().optional().default(false),
  /** Khoảng ngày quy đổi buồng nhỏ (migration 151); bỏ trống = không đổi khi lưu. */
  quy_doi_tu_ngay: z.string().nullable().optional(),
  quy_doi_den_ngay: z.string().nullable().optional(),
});

/** Nhóm nguyên nhân lỗi (migration 094) — tên + màu như màu dây. */
export const nhomLoiFormSchema = mauDayFormSchema;

export type MauDayFormValues = z.infer<typeof mauDayFormSchema>;
export type LoThuHoachFormValues = z.infer<typeof loThuHoachFormSchema>;
export type DgdvLyDoFormValues = z.infer<typeof dgdvLyDoFormSchema>;
export type NhomLoiFormValues = z.infer<typeof nhomLoiFormSchema>;

// ---- Dòng chi tiết đánh giá (Detail phiếu) ----------------------------------------

/** Giá trị ô «Dây» khi chọn «Đứt dây» (không phải id cột). */
export const DONG_DUT_DAY = 'dut_day';

const soNguyenKhongAm = (msgKey: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? 0 : v),
    z.coerce.number({ message: reqMsg(msgKey) }).int(reqMsg(msgKey)).min(0, reqMsg(msgKey))
  );

export const dgdvDongFormSchema = z
  .object({
    ngay: z.string().regex(YMD_RE, reqMsg('danhGiaDauVao.validation.ngayKhongHopLe')),
    id_phieu_lo: idBatBuoc('danhGiaDauVao.validation.loRequired'),
    /** id cột dây hoặc `DONG_DUT_DAY`. */
    id_cot: idBatBuoc('danhGiaDauVao.validation.dayRequired'),
    so_luong: soNguyenKhongAm('danhGiaDauVao.validation.soNguyenKhongAm'),
    danh_gia: z.preprocess(rongThanhNull, z.string().max(200).nullable()),
    so_luong_huy: soNguyenKhongAm('danhGiaDauVao.validation.soNguyenKhongAm'),
    ly_do_huy: z.preprocess(rongThanhNull, z.string().max(200).nullable()),
  })
  .superRefine((d, ctx) => {
    // Dòng dây: `so_luong` của form là SL ĐẠT, lưu ghi đạt + huỷ → chỉ cần một trong hai > 0.
    const dutDay = d.id_cot === DONG_DUT_DAY;
    if (dutDay ? d.so_luong <= 0 : d.so_luong + d.so_luong_huy <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['so_luong'],
        message: reqMsg(dutDay ? 'danhGiaDauVao.validation.soLuongRequired' : 'danhGiaDauVao.validation.datHoacHuyRequired'),
      });
    }
  });

export type DgdvDongFormValues = z.infer<typeof dgdvDongFormSchema>;
