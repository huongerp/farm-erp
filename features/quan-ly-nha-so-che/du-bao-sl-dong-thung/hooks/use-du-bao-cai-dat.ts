import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { getDuBaoCaiDat, luuDuBaoCaiDat, xoaDuBaoCaiDat } from '../services/du-bao-cai-dat.service';
import type { DuBaoCaiDatFormValues } from '../core/schema';

const QUERY_KEY_DU_BAO_CAI_DAT = ['duBaoSlDongThungCaiDat'] as const;

/** Mọi mốc cài đặt. `staleTime` ngắn: phiếu mới phải theo mốc vừa đổi ở máy khác. */
export function useDuBaoCaiDat(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEY_DU_BAO_CAI_DAT,
    queryFn: getDuBaoCaiDat,
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useLuuDuBaoCaiDat(onSuccess?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string | null; data: DuBaoCaiDatFormValues }) => luuDuBaoCaiDat(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_DU_BAO_CAI_DAT });
      toast.success(i18n.t('duBaoSlDongThung.caiDat.daLuu'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaDuBaoCaiDat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: xoaDuBaoCaiDat,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY_DU_BAO_CAI_DAT }),
    onError: (err: Error) => toast.error(err.message),
  });
}
