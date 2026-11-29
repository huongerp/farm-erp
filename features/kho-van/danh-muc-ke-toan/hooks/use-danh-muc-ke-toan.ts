import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getDanhMucKeToanList,
  getDanhMucKeToanById,
  getDanhMucKeToanRef,
  createDanhMucKeToan,
  updateDanhMucKeToan,
  updateDanhMucKeToanStatus,
  deleteDanhMucKeToan,
  deleteDanhMucKeToanMany,
  importDanhMucKeToan,
} from '../services/danh-muc-ke-toan-service';
import type { DanhMucKeToanFormValues } from '../core/schema';
import type { DanhMucKeToan } from '../core/types';
import i18n from '../../../../lib/i18n';
import { invalidateRefCache } from '../../../../lib/ref-cache';

const QUERY_KEY = ['danh-muc-ke-toan'] as const;
const REF_QUERY_KEY = ['danh-muc-ke-toan-ref'] as const;

export const useDanhMucKeToanList = () =>
  useQuery({
    queryKey: QUERY_KEY,
    queryFn: getDanhMucKeToanList,
    staleTime: 1000 * 60 * 15,
  });

/** Danh sách DM KT gọn cho dropdown ở module khác (hàng hoá, đơn đặt hàng…). */
export const useDanhMucKeToanRef = () =>
  useQuery({
    queryKey: REF_QUERY_KEY,
    queryFn: getDanhMucKeToanRef,
    staleTime: 1000 * 60 * 15,
  });

export const useDanhMucKeToanById = (id: string | undefined) =>
  useQuery({
    queryKey: [...QUERY_KEY, id],
    queryFn: () => getDanhMucKeToanById(id!),
    enabled: !!id,
  });

function useRefreshAfterWrite() {
  const qc = useQueryClient();
  return () => {
    invalidateRefCache('danhMucKeToan');
    qc.invalidateQueries({ queryKey: QUERY_KEY });
    qc.invalidateQueries({ queryKey: REF_QUERY_KEY });
  };
}

export const useCreateDanhMucKeToan = (onSuccess?: () => void) => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: createDanhMucKeToan,
    onSuccess: () => {
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.createSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateDanhMucKeToan = (onSuccess?: () => void) => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: DanhMucKeToanFormValues }) => updateDanhMucKeToan(id, data),
    onSuccess: () => {
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.updateSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateDanhMucKeToanStatus = () => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: DanhMucKeToan['trang_thai'] }) =>
      updateDanhMucKeToanStatus(id, status),
    onSuccess: () => {
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.updateSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteDanhMucKeToan = () => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: deleteDanhMucKeToan,
    onSuccess: () => {
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteDanhMucKeToanMany = () => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: deleteDanhMucKeToanMany,
    onSuccess: () => {
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

/** Import Excel: lỗi từng dòng trả về trong `errors` để ImportDialog hiển thị. */
export const useImportDanhMucKeToan = () => {
  const refresh = useRefreshAfterWrite();
  return useMutation({
    mutationFn: importDanhMucKeToan,
    onSuccess: (result) => {
      if (result.created === 0) return;
      refresh();
      toast.success(i18n.t('danhMucKeToan.toast.importSuccess', { count: result.created }));
    },
  });
};
