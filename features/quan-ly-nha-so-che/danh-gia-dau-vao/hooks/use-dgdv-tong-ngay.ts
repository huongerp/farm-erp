import { useQuery } from '@tanstack/react-query';
import {
  getBcscSoCheDb,
  getDgdvBuong45NaiNgayDb,
  getDgdvCanMauNgayDb,
  getDgdvCoPhieuNgayDb,
  getDgdvLoiNgayDb,
  getDgdvTenToTruongDb,
  getDgdvThangDayDb,
  getDgdvTongChuyenDb,
  getDgdvTongNgayDayDb,
  getDgdvTongNgayDb,
  idChiNhanhChoRpc,
  type DgdvPhamViTong,
} from '../services/danh-gia-dau-vao-tong-ngay.service';
import { QUERY_KEY_DGDV } from './use-danh-gia-dau-vao';

/** Tab «Bảng đánh giá» của module (mở tab mới từ ô khoá ở Báo cáo sơ chế / Dự báo). */
export const DGDV_BANG_DANH_GIA_URL = '/quan-ly-nha-so-che/danh-gia-dau-vao?tab=bang';

/**
 * Tổng thu + KSC của ngày + chi nhánh theo Đánh giá đầu vào (mọi chuyến) — cho ô khoá ở Báo cáo sơ chế / Dự báo.
 * Chưa chọn ngày hoặc chi nhánh → không gọi, `data` undefined.
 * Key nằm dưới `QUERY_KEY_DGDV` nên lưu phiếu Đánh giá đầu vào (invalidate cả nhánh) là tự tải lại.
 */
export function useDgdvTongNgay(ngay: string | null | undefined, idChiNhanh: string | number | null | undefined) {
  const ngayIso = ngay ? ngay.slice(0, 10) : '';
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'tongNgay', ngayIso, cn],
    queryFn: () => getDgdvTongNgayDb(ngayIso, cn!),
    enabled: !!ngayIso && cn != null,
    staleTime: 1000 * 30,
  });
}

/**
 * Ngày + chi nhánh đã có phiếu Đánh giá đầu vào chưa — `false` → Báo cáo sơ chế mở ô thu hoạch / KSC
 * cho nhập tay (ngày trước khi dùng app ĐGĐV). Chưa chọn ngày / chi nhánh hoặc đang tải → `undefined`.
 */
export function useDgdvCoPhieuNgay(ngay: string | null | undefined, idChiNhanh: string | number | null | undefined) {
  const ngayIso = ngay ? ngay.slice(0, 10) : '';
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'coPhieuNgay', ngayIso, cn],
    queryFn: () => getDgdvCoPhieuNgayDb(ngayIso, cn!),
    enabled: !!ngayIso && cn != null,
    staleTime: 1000 * 30,
  });
}

/**
 * Σ cân mẫu buồng mọi chuyến của ngày + chi nhánh (RPC `fn_dgdv_can_mau_ngay`, migration 091).
 * Dự báo SL đóng thùng dùng để khoá dòng 1–2 khi `ap_dung`. Key dưới `QUERY_KEY_DGDV` → lưu phiếu là tự tải lại.
 */
export function useDgdvCanMauNgay(ngay: string | null | undefined, idChiNhanh: string | number | null | undefined) {
  const ngayIso = ngay ? ngay.slice(0, 10) : '';
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'canMauNgay', ngayIso, cn],
    queryFn: () => getDgdvCanMauNgayDb(ngayIso, cn!),
    enabled: !!ngayIso && cn != null,
    staleTime: 1000 * 30,
  });
}

/**
 * Số buồng 4-5 nải (đã trừ huỷ) của ngày + chi nhánh (RPC `fn_dgdv_buong_4_5_nai_ngay`, migration 128) —
 * Dự báo SL đóng thùng dùng cho dòng 10.1. Key dưới `QUERY_KEY_DGDV` → lưu phiếu ĐGĐV là tự tải lại.
 */
export function useDgdvBuong45NaiNgay(ngay: string | null | undefined, idChiNhanh: string | number | null | undefined) {
  const ngayIso = ngay ? ngay.slice(0, 10) : '';
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'buong45NaiNgay', ngayIso, cn],
    queryFn: () => getDgdvBuong45NaiNgayDb(ngayIso, cn!),
    enabled: !!ngayIso && cn != null,
    staleTime: 1000 * 30,
  });
}

const khoaPhamVi =(pv: DgdvPhamViTong) => [pv.idChiNhanh, pv.viewAll, [...pv.allowedBranchIds].sort().join(',')];

/**
 * Tổng ngày × lô × dây (cộng mọi chuyến) trong khoảng ngày — view `v_fp_farm_dgdv_tong_ngay_day`.
 * `toTruong` (tên gốc) → chỉ lô của các tổ trưởng đó. Mặc định cần đủ hai đầu khoảng (view nhiều dòng);
 * `choKhoangMo` cho phép đầu rỗng — chỉ dùng khi đã lọc tổ trưởng.
 */
export function useDgdvTongNgayDay(
  tu: string,
  den: string,
  pv: DgdvPhamViTong,
  enabled = true,
  toTruong?: readonly string[],
  choKhoangMo = false
) {
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'tongNgayDay', tu, den, ...khoaPhamVi(pv), toTruong ? [...toTruong].sort().join('|') : null],
    queryFn: () => getDgdvTongNgayDayDb(tu, den, pv, toTruong),
    enabled: enabled && (choKhoangMo || (!!tu && !!den)),
    staleTime: 1000 * 30,
  });
}

/** Tổng từng chuyến trong khoảng ngày (đầu rỗng = không giới hạn) — view `v_fp_farm_dgdv_tong_chuyen`. */
export function useDgdvTongChuyen(tu: string, den: string, pv: DgdvPhamViTong, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'tongChuyen', tu, den, ...khoaPhamVi(pv)],
    queryFn: () => getDgdvTongChuyenDb(tu, den, pv),
    enabled,
    staleTime: 1000 * 30,
  });
}

/**
 * Tháng × chi nhánh × dây (tháng của tuần thu hoạch) — view `v_fp_farm_dgdv_thang_day`.
 * `tu` / `den` dạng 'YYYY-MM', rỗng = không giới hạn (kỳ «Tất cả» truyền rỗng cả hai đầu).
 */
export function useDgdvThangDay(tu: string, den: string, pv: DgdvPhamViTong, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'thangDay', tu, den, ...khoaPhamVi(pv)],
    queryFn: () => getDgdvThangDayDb(tu, den, pv),
    enabled,
    staleTime: 1000 * 30,
  });
}

/**
 * Chữ lỗi theo (ngày, chi nhánh, lô, ô) trong khoảng ngày — view `v_fp_farm_dgdv_loi_ngay` (migration 094).
 * Dùng cho tab «Tỷ lệ lỗi»; gom nhóm / tách chuỗi ghép làm ở `core/nhom-loi`.
 */
export function useDgdvLoiNgay(tu: string, den: string, pv: DgdvPhamViTong, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'loiNgay', tu, den, ...khoaPhamVi(pv)],
    queryFn: () => getDgdvLoiNgayDb(tu, den, pv),
    enabled: enabled && (!!tu && !!den),
    staleTime: 1000 * 30,
  });
}

/**
 * Tổng buồng sơ chế theo Báo cáo sơ chế (`ngay|id_chi_nhanh` → số) cho cột «% BC cuối ngày».
 * Key nằm ngoài nhánh DGDV: số này đổi khi lưu Báo cáo sơ chế, không phải khi lưu phiếu.
 */
export function useBcscSoChe(tu: string, den: string, pv: DgdvPhamViTong, enabled = true) {
  return useQuery({
    queryKey: ['bcscSoCheTheoNgay', tu, den, ...khoaPhamVi(pv)],
    queryFn: () => getBcscSoCheDb(tu, den, pv),
    enabled,
    staleTime: 1000 * 30,
  });
}

/** Tên tổ trưởng (gốc) đã nhập ở lô của mọi phiếu — tuỳ chọn chip Tổ trưởng. */
export function useDgdvTenToTruong(enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_DGDV, 'tenToTruong'],
    queryFn: getDgdvTenToTruongDb,
    enabled,
    staleTime: 1000 * 60,
  });
}
