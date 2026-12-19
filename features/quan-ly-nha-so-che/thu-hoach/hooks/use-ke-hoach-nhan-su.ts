import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import type { KeHoachNhanSuNhap } from '../core/ke-hoach-nhan-su';
import {
  getBcscSoLieuNgayDb,
  getDuThuNgayDb,
  getKeHoachNhanSuNhapNgayDb,
  luuKeHoachNhanSuNhapDb,
} from '../services/ke-hoach-nhan-su-db.service';
import { QUERY_KEY_THU_HOACH } from './use-thu-hoach';

export const QUERY_KEY_KE_HOACH_NHAN_SU = [...QUERY_KEY_THU_HOACH, 'keHoachNhanSu'] as const;

/** Một ngày: phần nhập tay + nguồn tự động (Thu hoạch tuần, Báo cáo sơ chế). */
export function useKeHoachNhanSuNgay(ngay: string, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY_KE_HOACH_NHAN_SU, 'ngay', ngay],
    queryFn: async () => {
      const [nhap, duThu, bcsc] = await Promise.all([
        getKeHoachNhanSuNhapNgayDb(ngay),
        getDuThuNgayDb(ngay),
        getBcscSoLieuNgayDb(ngay),
      ]);
      return { nhap, duThu, bcsc };
    },
    enabled: enabled && !!ngay,
    staleTime: 1000 * 30,
  });
}

export function useLuuKeHoachNhanSu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ngay, rows }: { ngay: string; rows: KeHoachNhanSuNhap[] }) =>
      luuKeHoachNhanSuNhapDb(ngay, rows),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU });
      toast.success(i18n.t('thuHoach.keHoachNhanSu.luuSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
