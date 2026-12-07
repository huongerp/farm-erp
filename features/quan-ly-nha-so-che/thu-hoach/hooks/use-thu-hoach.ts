import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ThuHoachListServerQuery } from '../services/thu-hoach-list-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { useAuthStore } from '../../../../store/useStore';
import {
  getAllThuHoach,
  getThuHoachById,
  createThuHoach,
  updateThuHoachKeHoach,
  updateThuHoachThucTe,
  deleteThuHoach,
  deleteThuHoachMany,
  appendThuHoachTraoDoi,
  getThuHoachPage,
  getThuHoachTomTat,
} from '../services/thu-hoach-service';
import type { ThuHoachKeHoachFormValues, ThuHoachThucTeFormValues } from '../core/schema';
import {
  getDuThuThangDb,
  getThuHoachDgdvTuanDb,
  listDuThuThangDb,
  upsertDuThuThangDb,
} from '../services/thu-hoach-db.service';
import { idChiNhanhChoRpc } from '../../danh-gia-dau-vao/services/danh-gia-dau-vao-tong-ngay.service';

export const QUERY_KEY_THU_HOACH = ['thuHoach'] as const;

/** Gốc key «Dự thu tháng» — nằm dưới `QUERY_KEY_THU_HOACH` nên lưu phiếu tuần cũng làm tải lại. */
export const QUERY_KEY_DU_THU_THANG = [...QUERY_KEY_THU_HOACH, 'duThuThang'] as const;

/** Dự thu tháng của một farm trong (năm, tháng); data = null khi chưa nhập. */
export function useDuThuThang(
  nam: number | null | undefined,
  thang: number | null | undefined,
  idChiNhanh: string | number | null | undefined
) {
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_DU_THU_THANG, 'one', nam, thang, cn],
    queryFn: () => getDuThuThangDb(nam!, thang!, cn!),
    enabled: !!nam && !!thang && cn != null,
    staleTime: 1000 * 30,
  });
}

/** Dự thu tháng của các năm (tab Thống kê). */
export function useDuThuThangList(namList: number[]) {
  const nams = [...new Set(namList)].sort((a, b) => a - b);
  return useQuery({
    queryKey: [...QUERY_KEY_DU_THU_THANG, 'list', nams.join(',')],
    queryFn: () => listDuThuThangDb(nams),
    enabled: nams.length > 0,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Tổng thu Đánh giá đầu vào theo 7 ngày của tuần (migration 109) — ngày có ĐGĐV thì ô thực tế khoá.
 * Dưới `QUERY_KEY_THU_HOACH` nên lưu ĐGĐV (invalidate key này) là tải lại.
 */
export function useThuHoachDgdvTuan(
  nam: number | null | undefined,
  tuan: number | null | undefined,
  idChiNhanh: string | number | null | undefined
) {
  const cn = idChiNhanhChoRpc(idChiNhanh);
  return useQuery({
    queryKey: [...QUERY_KEY_THU_HOACH, 'dgdvTuan', nam, tuan, cn],
    queryFn: () => getThuHoachDgdvTuanDb(nam!, tuan!, cn!),
    enabled: !!nam && !!tuan && cn != null,
    staleTime: 1000 * 30,
  });
}

/**
 * Ghi dự thu tháng (upsert theo năm + tháng + chi nhánh). Callback nằm ở hook nên vẫn chạy khi
 * form đã đóng trước lúc ghi xong (form gọi sau khi lưu phiếu tuần).
 */
export function useUpsertDuThuThang() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: upsertDuThuThangDb,
    onSuccess: (_row, v) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_DU_THU_THANG });
      toast.success(i18n.t('thuHoach.toast.duThuThangSuccess', { thang: v.thang, nam: v.nam }));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Một trang danh sách — lọc / sắp xếp / phân trang chạy ở PostgREST. */
export function useThuHoachPage(query: ThuHoachListServerQuery, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_THU_HOACH, 'page', query],
    queryFn: () => getThuHoachPage(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
  });
}

/** Tóm tắt toàn bộ phiếu: chip lọc + gợi ý chi nhánh. */
export function useThuHoachTomTat(viewAll: boolean, allowedBranchIds: string[], enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_THU_HOACH, 'tomTat', viewAll, [...allowedBranchIds].sort().join(',')],
    queryFn: () => getThuHoachTomTat(viewAll, allowedBranchIds),
    enabled,
    staleTime: 1000 * 60 * 5,
  });
}

export function useThuHoachList() {
  return useQuery({
    queryKey: QUERY_KEY_THU_HOACH,
    queryFn: getAllThuHoach,
    staleTime: 1000 * 60 * 2,
  });
}

export function useThuHoachById(id: string | undefined) {
  return useQuery({
    queryKey: [...QUERY_KEY_THU_HOACH, id],
    queryFn: () => getThuHoachById(id!),
    enabled: !!id,
  });
}

export function useCreateThuHoach(onSuccess?: () => void) {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  return useMutation({
    mutationFn: (data: ThuHoachKeHoachFormValues) => createThuHoach(data, user?.id ?? null),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      toast.success(i18n.t('thuHoach.toast.createSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateThuHoachKeHoach(onSuccess?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ThuHoachKeHoachFormValues }) =>
      updateThuHoachKeHoach(id, data),
    onSuccess: (_row, { id }) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      qc.invalidateQueries({ queryKey: [...QUERY_KEY_THU_HOACH, id] });
      toast.success(i18n.t('thuHoach.toast.updateSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateThuHoachThucTe(onSuccess?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ThuHoachThucTeFormValues }) =>
      updateThuHoachThucTe(id, data),
    onSuccess: (_row, { id }) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      qc.invalidateQueries({ queryKey: [...QUERY_KEY_THU_HOACH, id] });
      toast.success(i18n.t('thuHoach.toast.thucTeSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteThuHoach() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteThuHoach,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      toast.success(i18n.t('thuHoach.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useAppendThuHoachTraoDoi(onSuccess?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      noiDung,
      tenNguoiGhi,
    }: {
      id: string;
      noiDung: string;
      tenNguoiGhi: string;
    }) => appendThuHoachTraoDoi(id, noiDung, tenNguoiGhi),
    onSuccess: (_row, { id }) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      qc.invalidateQueries({ queryKey: [...QUERY_KEY_THU_HOACH, id] });
      toast.success(i18n.t('thuHoach.toast.traoDoiSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteThuHoachMany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteThuHoachMany,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THU_HOACH });
      toast.success(i18n.t('thuHoach.toast.deleteManySuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
