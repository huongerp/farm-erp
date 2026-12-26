import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import type { LichBaoDuongInput } from '../core/lich-bao-duong';
import {
  createLichBaoDuong,
  deleteLichBaoDuong,
  getLichBaoDuongList,
  updateLichBaoDuong,
} from '../services/lich-bao-duong-db.service';
import { getPhieuTheoLichDb } from '../services/chi-phi-tai-san-db.service';

/** Phiếu chi phí đổi cũng làm lịch đổi hạn → hook phiếu invalidate khoá này. */
export const LICH_BAO_DUONG_QUERY_KEY = ['lichBaoDuongTaiSan'] as const;

export function useLichBaoDuongList() {
  return useQuery({
    queryKey: [...LICH_BAO_DUONG_QUERY_KEY, 'list'],
    queryFn: getLichBaoDuongList,
    staleTime: 1000 * 60,
  });
}

/** Phiếu đã gắn với một lịch, mới nhất trước. */
export function usePhieuTheoLich(idLich: string) {
  return useQuery({
    queryKey: [...LICH_BAO_DUONG_QUERY_KEY, 'phieu', idLich],
    queryFn: () => getPhieuTheoLichDb(idLich),
  });
}

function useGhiLich<T>(mutationFn: (v: T) => Promise<void>, khoaToast: string, onSuccess?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LICH_BAO_DUONG_QUERY_KEY });
      toast.success(i18n.t(khoaToast));
      onSuccess?.();
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  });
}

export const useLuuLichBaoDuong = (onSuccess?: () => void) =>
  useGhiLich(
    ({ id, data }: { id: string | null; data: LichBaoDuongInput }) =>
      id ? updateLichBaoDuong(id, data) : createLichBaoDuong(data),
    'baoTriSuaChua.lich.toast.daLuu',
    onSuccess
  );

export const useDeleteLichBaoDuong = (onSuccess?: () => void) =>
  useGhiLich((id: string) => deleteLichBaoDuong(id), 'baoTriSuaChua.lich.toast.daXoa', onSuccess);
