import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { HangHoaListServerQuery } from '../services/hang-hoa-list-query';
import { toast } from 'sonner';
import {
  getAllHangHoa,
  getHangHoaPage,
  getHangHoaTomTat,
  getHangHoaById,
  createHangHoa,
  updateHangHoa,
  updateHangHoaStatus,
  deleteHangHoa,
  deleteHangHoaMany,
  importHangHoa,
  ganDmKeToanHangLoat,
} from '../services/hang-hoa-service';
import type { HangHoaFormValues } from '../core/schema';
import i18n from '../../../../lib/i18n';
import { HANG_HOA_REF_QUERY_KEY } from '../../../../lib/hooks/use-ref-queries';
import { invalidateRefCache } from '../../../../lib/ref-cache';
import type { ImportMode } from '../../../../lib/import-types';
import type { HangHoaRefColumn } from '../services/hang-hoa-service';

/** Query key thống nhất cho danh sách hàng hóa đầy đủ (tránh trùng hangHoaList / hangHoaListThemDong). */
export const HANG_HOA_QUERY_KEY = ['hangHoa'] as const;

/** Một trang danh sách — lọc / sắp xếp / phân trang chạy ở PostgREST. */
export function useHangHoaPage(query: HangHoaListServerQuery, enabled = true) {
  return useQuery({
    queryKey: [...HANG_HOA_QUERY_KEY, 'page', query],
    queryFn: () => getHangHoaPage(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
  });
}

/** Tóm tắt toàn bộ hàng hoá (id / thứ tự / đvt) — cho số thứ tự kế tiếp và gợi ý ĐVT. */
export function useHangHoaTomTat() {
  return useQuery({
    queryKey: [...HANG_HOA_QUERY_KEY, 'tomTat'],
    queryFn: getHangHoaTomTat,
    staleTime: 1000 * 60 * 10,
  });
}

export const useHangHoaList = () => {
  return useQuery({
    queryKey: HANG_HOA_QUERY_KEY,
    queryFn: getAllHangHoa,
    staleTime: 1000 * 60 * 15,
  });
};

export const useHangHoaById = (id: string | undefined) => {
  return useQuery({
    queryKey: [...HANG_HOA_QUERY_KEY, id],
    queryFn: () => getHangHoaById(id!),
    enabled: !!id,
  });
};

export const useCreateHangHoa = (onSuccess?: () => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createHangHoa,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.toast.createSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateHangHoa = (onSuccess?: () => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, boQuaDonGia }: { id: string; data: HangHoaFormValues; boQuaDonGia?: boolean }) =>
      updateHangHoa(id, data, boQuaDonGia),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.toast.updateSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateHangHoaStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: import('../core/types').HangHoa['trang_thai'] }) =>
      updateHangHoaStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.toast.updateSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteHangHoa = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteHangHoa,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteHangHoaMany = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteHangHoaMany,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useImportHangHoa = (onSuccess?: () => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      rows,
      mode,
      refColumn,
    }: {
      rows: Record<string, unknown>[];
      mode: ImportMode;
      refColumn: HangHoaRefColumn;
    }) => importHangHoa(rows, { mode, refColumn }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      const msgs: string[] = [];
      if (result.created > 0) msgs.push(i18n.t('hangHoa.toast.importCreated', { count: result.created }));
      if (result.updated > 0) msgs.push(i18n.t('hangHoa.toast.importUpdated', { count: result.updated }));
      if (msgs.length > 0) toast.success(msgs.join('. '));
      if (result.errors.length > 0) {
        toast.warning(i18n.t('hangHoa.toast.importErrors', { count: result.errors.length }));
      }
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

/** Gán / bỏ gán DM kế toán cho nhiều hàng một lượt. */
export function useGanDmKeToanHangLoat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, idDmKt }: { ids: string[]; idDmKt: string | null }) => ganDmKeToanHangLoat(ids, idDmKt),
    onSuccess: (soDong) => {
      qc.invalidateQueries({ queryKey: HANG_HOA_QUERY_KEY });
      qc.invalidateQueries({ queryKey: HANG_HOA_REF_QUERY_KEY });
      invalidateRefCache('hangHoa');
      toast.success(i18n.t('hangHoa.ganDmKeToan.success', { count: soDong }));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
