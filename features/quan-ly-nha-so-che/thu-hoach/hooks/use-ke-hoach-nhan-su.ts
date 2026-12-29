import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import type { KeHoachNhanSuNhap } from '../core/ke-hoach-nhan-su';
import {
  chotKeHoachNhanSuDb,
  getBcscSoLieuNgayDb,
  getDuThuNgayDb,
  getKeHoachNhanSuNhapNgayDb,
  getNsThucTeNgayDb,
  luuKeHoachNhanSuNhapDb,
  moChotKeHoachNhanSuDb,
  type DongChot,
} from '../services/ke-hoach-nhan-su-db.service';
import { getMocKyVongDb, luuMocKyVongDb, xoaMocKyVongDb } from '../services/ke-hoach-nhan-su-cai-dat.service';
import { useModulePermission } from '../../../he-thong/phan-quyen/hooks/use-module-permission';
import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { QUERY_KEY_THU_HOACH } from './use-thu-hoach';

/** Quyền riêng của tab, tách khỏi Thu hoạch (migration 158): Duyệt = chốt / mở chốt. */
export const MODULE_ID_KE_HOACH_NHAN_SU = 'quan-ly-nha-so-che/ke-hoach-nhan-su';

export function useKeHoachNhanSuQuyen() {
  const q = useModulePermission(MODULE_ID_KE_HOACH_NHAN_SU);
  return useMemo(
    () => ({
      isLoading: q.isLoading,
      canView: q.canView || q.canAdmin,
      canNhap: q.canCreate || q.canUpdate || q.canAdmin,
      canChot: q.canApprove || q.canAdmin,
      canQuanLyFarm: q.canAdmin,
      canCaiCongThuc: q.canAdmin,
    }),
    [q]
  );
}

export function useKeHoachNhanSuViewScope() {
  return useEmployeeBranchModuleScope(MODULE_ID_KE_HOACH_NHAN_SU);
}

export const QUERY_KEY_KE_HOACH_NHAN_SU = [...QUERY_KEY_THU_HOACH, 'keHoachNhanSu'] as const;

/** Một ngày: phần nhập tay + nguồn tự động (Thu hoạch tuần, Báo cáo sơ chế, Báo cáo nhân công) + công thức NS kỳ vọng. */
export function useKeHoachNhanSuNgay(ngay: string, idChiNhanh: readonly string[] = [], enabled = true) {
  const ids = useMemo(() => [...idChiNhanh].map(String).sort(), [idChiNhanh]);
  return useQuery({
    queryKey: [...QUERY_KEY_KE_HOACH_NHAN_SU, 'ngay', ngay, ids],
    queryFn: async () => {
      const [nhap, duThu, bcsc, nsThucTe, mocKyVong] = await Promise.all([
        getKeHoachNhanSuNhapNgayDb(ngay),
        getDuThuNgayDb(ngay),
        getBcscSoLieuNgayDb(ngay, ids),
        getNsThucTeNgayDb(ngay),
        getMocKyVongDb(),
      ]);
      return { nhap, duThu, bcsc, nsThucTe, mocKyVong };
    },
    enabled: enabled && !!ngay,
    staleTime: 1000 * 30,
    // Nhiều farm nhập cùng lúc: người chốt thấy số mới mà không phải tải lại trang.
    refetchInterval: 1000 * 60,
  });
}

interface DuLieuNgay {
  nhap: KeHoachNhanSuNhap[];
}

export function useLuuKeHoachNhanSu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ngay, rows }: { ngay: string; rows: KeHoachNhanSuNhap[] }) =>
      luuKeHoachNhanSuNhapDb(ngay, rows),
    onSuccess: async (daLuu, { ngay }) => {
      const key = [...QUERY_KEY_KE_HOACH_NHAN_SU, 'ngay', ngay];
      // Lượt tải đang chạy dở mang số trước khi lưu — huỷ để không đè lên kết quả vừa lưu.
      await qc.cancelQueries({ queryKey: key });
      const ids = new Set(daLuu.map((r) => r.id_chi_nhanh));
      qc.setQueryData<DuLieuNgay>(key, (cu) =>
        cu ? { ...cu, nhap: [...cu.nhap.filter((r) => !ids.has(r.id_chi_nhanh)), ...daLuu] } : cu
      );
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU });
      toast.success(i18n.t('thuHoach.keHoachNhanSu.luuSuccess'));
    },
    onError: (err: Error) => {
      // Farm có thể vừa bị chốt ở máy khác: tải lại để ô hiện đúng trạng thái.
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU });
      toast.error(err.message);
    },
  });
}

export function useChotKeHoachNhanSu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ngay, rows }: { ngay: string; rows: DongChot[] }) =>
      chotKeHoachNhanSuDb(ngay, rows),
    onSuccess: (_d, { rows }) => toast.success(i18n.t('thuHoach.keHoachNhanSu.chot.success', { count: rows.length })),
    onError: (err: Error) => toast.error(err.message),
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU }),
  });
}

export function useMoChotKeHoachNhanSu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ngay, idChiNhanh }: { ngay: string; idChiNhanh: string }) => moChotKeHoachNhanSuDb(ngay, idChiNhanh),
    onSuccess: () => toast.success(i18n.t('thuHoach.keHoachNhanSu.chot.moSuccess')),
    onError: (err: Error) => toast.error(err.message),
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU }),
  });
}

/** Mọi mốc công thức NS kỳ vọng SC — màn cài đặt. */
export function useMocKyVong() {
  return useQuery({
    queryKey: [...QUERY_KEY_KE_HOACH_NHAN_SU, 'mocKyVong'],
    queryFn: getMocKyVongDb,
    staleTime: 1000 * 30,
  });
}

export function useLuuMocKyVong(onSuccess: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: luuMocKyVongDb,
    onSuccess: async () => {
      // Chờ tải lại rồi mới bỏ số đang gõ, ô không nháy về số cũ.
      await qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU });
      toast.success(i18n.t('thuHoach.keHoachNhanSu.congThuc.daLuu'));
      onSuccess();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaMocKyVong() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: xoaMocKyVongDb,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY_KE_HOACH_NHAN_SU }),
    onError: (err: Error) => toast.error(err.message),
  });
}
