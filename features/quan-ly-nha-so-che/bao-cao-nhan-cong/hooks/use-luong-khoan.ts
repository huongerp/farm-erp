import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { useGioTruCho } from '../../tang-ca/hooks/use-gio-tru-cho';
import { caiDatTaiNgay } from '../core/lich-cai-dat';
import {
  khoanThang,
  TUY_CHON_KHOAN_MAC_DINH,
  type LichDonGiaKhoan,
  type TuyChonKhoan,
  type XepLoaiKhoan,
} from '../core/luong-khoan';
import {
  fetchBcscKhoanThang,
  fetchKhoanCaiDat,
  fetchLichDonGiaKhoan,
  fetchTenPhamCapDaGap,
  fetchXepLoaiKhoanThang,
  luuKhoanCaiDat,
  luuMocDonGiaKhoan,
  luuXepLoaiKhoanThang,
  xoaMocDonGiaKhoan,
  type DongXepLoaiKhoan,
} from '../services/luong-khoan.service';
import { QUERY_KEY_THUONG_VUOT, useLichCaiDatThuongVuot, useNhomLuongViTri, usePhieuThangThuongVuot } from './use-thuong-vuot';

/** Dưới khoá thưởng vượt (→ dưới khoá module): lưu / sửa phiếu hay cài đặt thưởng là bảng khoán tính lại. */
export const QUERY_KEY_LUONG_KHOAN = [...QUERY_KEY_THUONG_VUOT, 'khoan'] as const;

const LICH_RONG: LichDonGiaKhoan = [];
const XEP_LOAI_RONG: ReadonlyMap<string, XepLoaiKhoan> = new Map();
const RE_THANG = /^\d{4}-\d{2}$/;

/** Ngày cuối tháng "yyyy-mm" → "yyyy-mm-dd". */
const ngayCuoiThang = (thang: string) => {
  const [y, m] = thang.split('-').map(Number);
  return `${thang}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};

/** Lịch đơn giá khoán (các mốc «áp dụng từ ngày») của một nhà sơ chế; chưa chọn nhà → rỗng. */
export function useLichDonGiaKhoan(idChiNhanh: string | null | undefined) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  const q = useQuery({
    queryKey: [...QUERY_KEY_LUONG_KHOAN, 'lich', id],
    queryFn: () => fetchLichDonGiaKhoan(id),
    enabled: id !== '',
    staleTime: 1000 * 60 * 5,
  });
  return { ...q, lich: q.data ?? LICH_RONG };
}

/** Tên phẩm cấp đã gặp ở Báo cáo sơ chế 90 ngày gần đây (gợi ý dòng ở Cài đặt đơn giá). */
export function useTenPhamCapDaGap(idChiNhanh: string | null | undefined) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  return useQuery({
    queryKey: [...QUERY_KEY_LUONG_KHOAN, 'tenDaGap', id],
    queryFn: () => fetchTenPhamCapDaGap(id),
    enabled: id !== '',
    staleTime: 1000 * 60 * 10,
  });
}

export function useLuuMocDonGiaKhoan(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, tuNgay, donGia }: { idChiNhanh: string; tuNgay: string; donGia: Record<string, number> }) =>
      luuMocDonGiaKhoan(idChiNhanh, tuNgay, donGia),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_LUONG_KHOAN });
      toast.success(i18n.t('baoCaoNhanCong.khoan.daLuuDonGia'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaMocDonGiaKhoan(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, tuNgay }: { idChiNhanh: string; tuNgay: string }) => xoaMocDonGiaKhoan(idChiNhanh, tuNgay),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_LUONG_KHOAN });
      toast.success(i18n.t('baoCaoNhanCong.khoan.daXoaMoc'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Tuỳ chọn lương khoán của một nhà sơ chế; chưa có dòng → mặc định (bỏ QL, bật thưởng A/B, 20k/13k). */
export function useKhoanCaiDat(idChiNhanh: string | null | undefined) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  const q = useQuery({
    queryKey: [...QUERY_KEY_LUONG_KHOAN, 'caiDat', id],
    queryFn: () => fetchKhoanCaiDat(id),
    enabled: id !== '',
    staleTime: 1000 * 60 * 5,
  });
  return { ...q, tuyChon: q.data ?? TUY_CHON_KHOAN_MAC_DINH };
}

export function useLuuKhoanCaiDat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, tuyChon }: { idChiNhanh: string; tuyChon: TuyChonKhoan }) =>
      luuKhoanCaiDat(idChiNhanh, tuyChon),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_LUONG_KHOAN });
      toast.success(i18n.t('baoCaoNhanCong.khoan.tuyChon.daLuu'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Xếp loại A/B/C tháng "yyyy-mm" theo khoá người; chưa xếp → map rỗng. */
export function useXepLoaiKhoanThang(idChiNhanh: string | null | undefined, thang: string) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  const hopLe = RE_THANG.test(thang);
  const q = useQuery({
    queryKey: [...QUERY_KEY_LUONG_KHOAN, 'xepLoai', id, thang],
    queryFn: () => fetchXepLoaiKhoanThang(id, thang),
    enabled: id !== '' && hopLe,
    staleTime: 1000 * 60,
  });
  return { ...q, xepLoai: (q.data ?? XEP_LOAI_RONG) as ReadonlyMap<string, XepLoaiKhoan> };
}

export function useLuuXepLoaiKhoanThang(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { idChiNhanh: string; thang: string; dong: DongXepLoaiKhoan[] }) => luuXepLoaiKhoanThang(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_LUONG_KHOAN });
      toast.success(i18n.t('baoCaoNhanCong.khoan.xepLoai.daLuu'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Phẩm cấp + SL sơ chế của Báo cáo sơ chế trong tháng "yyyy-mm" hoặc của riêng ngày đã chọn. */
export function useBcscKhoanThang(idChiNhanh: string, thang: string, enabled: boolean, ngay?: string) {
  const hopLe = RE_THANG.test(thang);
  return useQuery({
    queryKey: [...QUERY_KEY_LUONG_KHOAN, 'bcsc', idChiNhanh, ngay ?? thang],
    queryFn: () => fetchBcscKhoanThang(idChiNhanh, ngay ?? `${thang}-01`, ngay ?? ngayCuoiThang(thang)),
    enabled: enabled && idChiNhanh !== '' && hopLe,
    staleTime: 1000 * 60,
  });
}

/**
 * Bảng lương khoán tháng (chỉ để so sánh): phiếu nhân công × Báo cáo sơ chế × đơn giá khoán theo mốc; hệ số
 * chuyền / nhóm và mức lương giờ lấy theo mốc cài đặt thưởng vượt của từng ngày.
 */
export function useBangLuongKhoan(
  idChiNhanh: string,
  thang: string,
  scope: { viewAll: boolean; allowedBranchIds: string[]; isLoading: boolean },
  ngay?: string
) {
  const sanSang = !scope.isLoading;
  const phieuQ = usePhieuThangThuongVuot(idChiNhanh, thang, scope, sanSang, ngay);
  const bcscQ = useBcscKhoanThang(idChiNhanh, thang, sanSang, ngay);
  const donGiaQ = useLichDonGiaKhoan(idChiNhanh);
  const caiDatQ = useLichCaiDatThuongVuot(idChiNhanh);
  const tuyChonQ = useKhoanCaiDat(idChiNhanh);
  const xepLoaiQ = useXepLoaiKhoanThang(idChiNhanh, thang);
  // Giờ chờ chuối đã duyệt (module Tăng ca, migration 162) — trừ khỏi giờ tính Đ/giờ.
  const gioChoQ = useGioTruCho(
    idChiNhanh || null,
    ngay ?? `${thang}-01`,
    ngay ?? (RE_THANG.test(thang) ? ngayCuoiThang(thang) : ''),
    sanSang && idChiNhanh !== '' && RE_THANG.test(thang)
  );
  const nhomLuong = useNhomLuongViTri();
  const lichCaiDat = caiDatQ.lich;
  const lichDonGia = donGiaQ.lich;
  const tuyChon = tuyChonQ.tuyChon;
  const xepLoaiTheoKhoa = xepLoaiQ.xepLoai;

  const gioChoTheoNgay = useMemo(
    () => new Map([...(gioChoQ.data ?? [])].map(([khoa, gio]) => [khoa.slice(0, 10), gio])),
    [gioChoQ.data]
  );
  const kq = useMemo(
    () =>
      khoanThang({
        phieus: phieuQ.data ?? [],
        bcscTheoNgay: bcscQ.data ?? new Map(),
        lichDonGia,
        caiDatNgay: (ngay) => caiDatTaiNgay(lichCaiDat, ngay),
        nhomLuong,
        tuyChon,
        xepLoaiTheoKhoa,
        gioChoTheoNgay,
        chiNgay: ngay,
      }),
    [phieuQ.data, bcscQ.data, lichDonGia, lichCaiDat, nhomLuong, tuyChon, xepLoaiTheoKhoa, gioChoTheoNgay, ngay]
  );
  const coNha = idChiNhanh !== '';
  return {
    kq,
    lichDonGia,
    tuyChon,
    xepLoaiTheoKhoa,
    isLoading:
      coNha &&
      (phieuQ.isPending || bcscQ.isPending || donGiaQ.isPending || caiDatQ.isPending || tuyChonQ.isPending || xepLoaiQ.isPending || gioChoQ.isPending),
    isError:
      phieuQ.isError || bcscQ.isError || donGiaQ.isError || caiDatQ.isError || tuyChonQ.isError || xepLoaiQ.isError || gioChoQ.isError,
    isFetching: phieuQ.isFetching || bcscQ.isFetching || donGiaQ.isFetching || tuyChonQ.isFetching || xepLoaiQ.isFetching || gioChoQ.isFetching,
    refetch: () => {
      void phieuQ.refetch();
      void bcscQ.refetch();
      void donGiaQ.refetch();
      void caiDatQ.refetch();
      void tuyChonQ.refetch();
      void xepLoaiQ.refetch();
      void gioChoQ.refetch();
    },
  };
}
