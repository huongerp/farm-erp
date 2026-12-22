import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { fetchMucThuongCaiDat } from '../services/kpi-tinh-lai.service';
import { luuMucThuong, type LuuMucThuongInput } from '../services/muc-thuong.service';
import { QUERY_KEY_BAO_CAO_SO_CHE } from './use-bao-cao-so-che';

/** Nằm dưới khoá `baoCaoSoChe` → lưu cài đặt invalidate cả danh sách / chi tiết phiếu. */
export const QUERY_KEY_MUC_THUONG = [...QUERY_KEY_BAO_CAO_SO_CHE, 'mucThuong'] as const;

/** Mức thưởng KPI theo mốc ngày, chung mọi nhà sơ chế (super admin cài). */
export function useMucThuongCaiDat(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEY_MUC_THUONG,
    queryFn: fetchMucThuongCaiDat,
    enabled,
    staleTime: 1000 * 60 * 5,
  });
}

export function useLuuMucThuong() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LuuMucThuongInput) => luuMucThuong(input),
    onSuccess: (soPhieu) => toast.success(i18n.t('baoCaoSoChe.caiDatThuong.daLuu', { soPhieu })),
    onError: (err: Error) => toast.error(err.message),
    // Cả khi lỗi: mốc có thể đã lưu, phiếu mới tính lại một phần → tải lại đúng số trong DB.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_BAO_CAO_SO_CHE });
      qc.invalidateQueries({ queryKey: ['thongKeSanXuat'] });
    },
  });
}
