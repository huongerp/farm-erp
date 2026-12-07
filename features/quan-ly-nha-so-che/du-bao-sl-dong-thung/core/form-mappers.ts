import type { DuBaoTonNgay, FarmDuBaoSlDongThung } from './types';
import type { DuBaoSlDongThungFormValues } from './schema';
import type { DgdvCanMauNgay } from '../../danh-gia-dau-vao/services/danh-gia-dau-vao-tong-ngay.service';
import { computeDuBaoSlDongThungKpi, type DuBaoSlDongThungKpiInput } from './kpi';
import { getTodayISO } from '../../../../lib/utils';

/** Mặc định phiếu mới (khách chốt 29/11/2026): tỷ lệ thu hồi 95%, quy cách 13 kg/thùng — cả KH và TT.
 *  TT chỉ quản trị sửa được; DB trigger `fn_du_bao_trg_mac_dinh_tt` (migration 109) cũng điền khi gửi 0. */
export const TY_LE_THU_HOI_MAC_DINH_PCT = 95;
export const QUY_CACH_DONG_THUNG_MAC_DINH = 13;
/** % quy đổi buồng 4-5 nải về buồng chuẩn (dòng 10.2); khớp DEFAULT 0.65 của cột DB (migration 128). */
export const TY_LE_QUY_DOI_4_5_NAI_MAC_DINH_PCT = 65;

export function defaultFormValues(): DuBaoSlDongThungFormValues {
  const today = getTodayISO();
  return {
    ngay: today,
    id_chi_nhanh: '',
    ten_chi_nhanh: null,
    so_buong_can_mau: 0,
    tong_can_nang_mau: 0,
    tong_buong_nhap_ke_hoach: 0,
    ty_le_thu_hoi_ke_hoach_pct: TY_LE_THU_HOI_MAC_DINH_PCT,
    quy_cach_dong_thung_ke_hoach: QUY_CACH_DONG_THUNG_MAC_DINH,
    tong_buong_nhap_thuc_te: 0,
    so_buong_4_5_nai: 0,
    ty_le_quy_doi_4_5_nai_pct: TY_LE_QUY_DOI_4_5_NAI_MAC_DINH_PCT,
    ty_le_thu_hoi_thuc_te_pct: TY_LE_THU_HOI_MAC_DINH_PCT,
    quy_cach_dong_thung_thuc_te: QUY_CACH_DONG_THUNG_MAC_DINH,
    ghi_chu: null,
  };
}

export function farmDuBaoSlDongThungToForm(row: FarmDuBaoSlDongThung): DuBaoSlDongThungFormValues {
  const pct = (r: number) => Math.round((Number(r) || 0) * 10000) / 100;
  return {
    ngay: row.ngay,
    id_chi_nhanh: row.id_chi_nhanh != null && String(row.id_chi_nhanh).trim() !== '' ? String(row.id_chi_nhanh) : '',
    ten_chi_nhanh: row.ten_chi_nhanh,
    so_buong_can_mau: Number(row.so_buong_can_mau) || 0,
    tong_can_nang_mau: Number(row.tong_can_nang_mau) || 0,
    tong_buong_nhap_ke_hoach: Number(row.tong_buong_nhap_ke_hoach) || 0,
    ty_le_thu_hoi_ke_hoach_pct: pct(row.ty_le_thu_hoi_ke_hoach),
    quy_cach_dong_thung_ke_hoach: Number(row.quy_cach_dong_thung_ke_hoach) || 0,
    tong_buong_nhap_thuc_te: Number(row.tong_buong_nhap_thuc_te) || 0,
    so_buong_4_5_nai: Number(row.so_buong_4_5_nai) || 0,
    ty_le_quy_doi_4_5_nai_pct: pct(row.ty_le_quy_doi_4_5_nai ?? TY_LE_QUY_DOI_4_5_NAI_MAC_DINH_PCT / 100),
    ty_le_thu_hoi_thuc_te_pct: pct(row.ty_le_thu_hoi_thuc_te),
    quy_cach_dong_thung_thuc_te: Number(row.quy_cach_dong_thung_thuc_te) || 0,
    ghi_chu: row.ghi_chu,
  };
}

/**
 * Dòng 10 «Tổng số buồng nhập (thực tế)» = tồn đầu + Tổng thu Đánh giá đầu vào − buồng không sơ chế (KSC) − tồn cuối
 * (tồn theo Báo cáo sơ chế cùng ngày + chi nhánh; KSC = ĐGĐV so_luong_huy cùng ngày, không sơ chế nên trừ ra;
 * khớp trigger `fn_dgdv_trg_du_bao_khoa_so`, migration 100).
 * Âm → 0. Thiếu một trong hai số (chưa chọn ngày/chi nhánh, đang tải, lỗi) → giữ số đã lưu; DB trigger vẫn ghi đè khi lưu.
 */
export function tinhBuongNhapThucTe(tongThu: number, ton: DuBaoTonNgay, ksc = 0): number {
  return Math.max(0, Math.floor(ton.ton_dau + tongThu - (Number(ksc) || 0) - ton.ton_cuoi));
}

/**
 * Dòng 1–2 «Số buồng cân mẫu» / «Tổng cân nặng mẫu» theo Đánh giá đầu vào (Σ mọi chuyến trong ngày).
 * `ap_dung` (ngày >= mốc, RPC `fn_dgdv_can_mau_ngay`) → đè bằng số cộng dồn — DB trigger cũng ghi đè.
 * Chưa tới mốc / chưa tải được → giữ nguyên số nhập tay.
 */
export function apCanMauDgdvVaoDuBaoForm(
  values: DuBaoSlDongThungFormValues,
  canMau: DgdvCanMauNgay | undefined
): DuBaoSlDongThungFormValues {
  if (!canMau?.ap_dung) return values;
  return { ...values, so_buong_can_mau: canMau.so_buong, tong_can_nang_mau: canMau.tong_kg };
}

export function apTongThuDgdvVaoDuBaoForm(
  values: DuBaoSlDongThungFormValues,
  tongThu: number | null | undefined,
  ton: DuBaoTonNgay | null | undefined,
  ksc: number | null | undefined = 0
): DuBaoSlDongThungFormValues {
  if (tongThu == null || !Number.isFinite(tongThu) || !ton) return values;
  return { ...values, tong_buong_nhap_thuc_te: tinhBuongNhapThucTe(tongThu, ton, ksc ?? 0) };
}

/**
 * Dòng 10.1 «Trong đó: buồng 4-5 nải» theo Đánh giá đầu vào cùng ngày + chi nhánh (RPC `fn_dgdv_buong_4_5_nai_ngay`);
 * DB trigger cũng ghi đè khi lưu. Chưa tải được (null/undefined/NaN) → giữ số đã lưu.
 */
export function apBuong45DgdvVaoDuBaoForm(
  values: DuBaoSlDongThungFormValues,
  buong45: number | null | undefined
): DuBaoSlDongThungFormValues {
  if (buong45 == null || !Number.isFinite(buong45)) return values;
  return { ...values, so_buong_4_5_nai: Math.max(0, Math.floor(buong45)) };
}

export function formValuesToKpiInput(values: DuBaoSlDongThungFormValues): DuBaoSlDongThungKpiInput {
  const r = (pct: number) => Math.min(1, Math.max(0, (Number(pct) || 0) / 100));
  return {
    so_buong_can_mau: values.so_buong_can_mau,
    tong_can_nang_mau: values.tong_can_nang_mau,
    tong_buong_nhap_ke_hoach: values.tong_buong_nhap_ke_hoach,
    ty_le_thu_hoi_ke_hoach: r(values.ty_le_thu_hoi_ke_hoach_pct),
    quy_cach_dong_thung_ke_hoach: values.quy_cach_dong_thung_ke_hoach,
    tong_buong_nhap_thuc_te: values.tong_buong_nhap_thuc_te,
    so_buong_4_5_nai: values.so_buong_4_5_nai,
    ty_le_quy_doi_4_5_nai: r(values.ty_le_quy_doi_4_5_nai_pct),
    ty_le_thu_hoi_thuc_te: r(values.ty_le_thu_hoi_thuc_te_pct),
    quy_cach_dong_thung_thuc_te: values.quy_cach_dong_thung_thuc_te,
  };
}

export function computeKpiFromForm(values: DuBaoSlDongThungFormValues) {
  return computeDuBaoSlDongThungKpi(formValuesToKpiInput(values));
}

/** Chỉ cần bốn trường này để đoán chi nhánh người dùng hay nhập. */
export type PhieuTomTatChiNhanh = Pick<
  FarmDuBaoSlDongThung,
  'id_nguoi_tao' | 'id_chi_nhanh' | 'ten_chi_nhanh'
> & { tg_tao: string | null };

export function getPreferredBranchFromUserLastRecords(
  items: PhieuTomTatChiNhanh[],
  userId: string | number | undefined
): { id_chi_nhanh: string; ten_chi_nhanh: string } | null {
  if (userId == null || userId === '') return null;
  const uid = String(userId);
  const mine = items
    .filter((r) => r.id_nguoi_tao === uid && r.id_chi_nhanh && r.ten_chi_nhanh)
    .sort((a, b) => new Date(b.tg_tao ?? 0).getTime() - new Date(a.tg_tao ?? 0).getTime());
  const first = mine[0];
  if (!first?.id_chi_nhanh || !first.ten_chi_nhanh) return null;
  return { id_chi_nhanh: first.id_chi_nhanh, ten_chi_nhanh: first.ten_chi_nhanh };
}
