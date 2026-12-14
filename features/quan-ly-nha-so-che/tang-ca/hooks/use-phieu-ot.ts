import { useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { useAuthStore } from '../../../../store/useStore';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { laNhanVienToanQuyen } from '../../../he-thong/phan-quyen/core/cap-bac-toan-quyen';
import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import {
  createPhieuOt,
  deletePhieuOt,
  getDuBaoThungBuong,
  getPhieuOtById,
  getPhieuOtPage,
  setTrangThaiPhieuOt,
  updatePhieuOt,
  type PhieuOtListQuery,
} from '../services/phieu-ot.service';
import {
  chotThangTangCa,
  getCaiDatTangCa,
  getChotThangTangCa,
  luuCaiDatTangCa,
  moChotThangTangCa,
  xoaCaiDatTangCa,
} from '../services/cai-dat-chot.service';
import type { CaiDatFormValues, PhieuOtFormValues } from '../core/schema';
import type { NgaySuatCom, TrangThaiOt } from '../core/types';
import { MODULE_ID_TANG_CA } from './use-tang-ca-tuan';
import { fetchPhieuNhanCongTangCa, fetchThungThanhPhamNgay } from '../services/tang-ca-tuan.service';
import { caiDatTheoNgay, thucTeOtTuChuyen } from '../core/suat-com';

export const QK_TANG_CA = ['tangCa'] as const;

export function useTangCaViewScope() {
  return useEmployeeBranchModuleScope(MODULE_ID_TANG_CA);
}

/**
 * Quyền module Tăng ca. `duocDuyet` = super admin / cấp bậc 1 (khớp `fn_tang_ca_duoc_duyet`, migration 138).
 * Chốt suất cơm: approve/admin (khớp rpc_tang_ca_chot_thang); mở chốt + cài đặt: admin.
 */
export function useTangCaPermissions() {
  const { canView, canCreate, canUpdate, canDelete, canApprove, canAdmin, isLoading } = useModulePermissionFromContext();
  const user = useAuthStore((s) => s.user);
  return useMemo(() => {
    const duocDuyet = laNhanVienToanQuyen(user);
    return {
      isLoading,
      canView: canView || canAdmin || duocDuyet,
      canCreate: canCreate || canAdmin || duocDuyet,
      canUpdate: canUpdate || canAdmin || duocDuyet,
      canDelete: canDelete || canAdmin || duocDuyet,
      duocDuyet,
      canChotThang: canApprove || canAdmin || duocDuyet,
      canMoChot: canAdmin || duocDuyet,
      canCaiDat: canAdmin || duocDuyet,
    };
  }, [canView, canCreate, canUpdate, canDelete, canApprove, canAdmin, isLoading, user]);
}

export function usePhieuOtPage(query: PhieuOtListQuery, enabled = true) {
  return useQuery({
    queryKey: [...QK_TANG_CA, 'phieu', 'page', query],
    queryFn: () => getPhieuOtPage(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function usePhieuOtById(id: string | null) {
  return useQuery({
    queryKey: [...QK_TANG_CA, 'phieu', 'id', id],
    queryFn: () => getPhieuOtById(id!),
    enabled: !!id,
  });
}

/** Dự báo SL đóng thùng gần nhất ≤ ngày — để tự tính thùng / buồng trên form. */
export function useDuBaoThungBuong(idChiNhanh: string | null, ngay: string | null) {
  return useQuery({
    queryKey: [...QK_TANG_CA, 'duBao', idChiNhanh, ngay],
    queryFn: () => getDuBaoThungBuong(idChiNhanh!, ngay!),
    enabled: !!idChiNhanh && !!ngay,
    staleTime: 1000 * 60 * 5,
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: QK_TANG_CA });
}

export function useLuuPhieuOt(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (args: {
      id: string | null;
      values: PhieuOtFormValues;
      guiDuyet: boolean;
      chiMuc2: boolean;
      trangThaiHienTai?: TrangThaiOt;
    }) => {
      if (!args.id) return createPhieuOt(args.values, args.guiDuyet);
      const guiLai =
        args.guiDuyet && (args.trangThaiHienTai === 'nhap' || args.trangThaiHienTai === 'khong_duyet');
      return updatePhieuOt(args.id, args.values, {
        chiMuc2: args.chiMuc2,
        trangThaiMoi: guiLai ? 'cho_duyet' : undefined,
      });
    },
    onSuccess: (_d, args) => {
      invalidate();
      toast.success(i18n.t(args.guiDuyet ? 'tangCa.phieu.toast.daGui' : 'tangCa.phieu.toast.daLuu'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDoiTrangThaiPhieuOt(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (args: { id: string; trangThai: TrangThaiOt; lyDo?: string | null }) =>
      setTrangThaiPhieuOt(args.id, args.trangThai, args.lyDo),
    onSuccess: (_d, args) => {
      invalidate();
      toast.success(i18n.t(`tangCa.phieu.toast.trangThai.${args.trangThai}`));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaPhieuOt(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => deletePhieuOt(id),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('tangCa.phieu.toast.daXoa'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ─── Cài đặt + chốt tháng ──────────────────────────────────────────────────────────────

export function useCaiDatTangCa(enabled = true) {
  return useQuery({
    queryKey: [...QK_TANG_CA, 'caiDat'],
    queryFn: getCaiDatTangCa,
    enabled,
    staleTime: 1000 * 60 * 5,
  });
}

export function useLuuCaiDatTangCa(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: CaiDatFormValues) => luuCaiDatTangCa(v),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('tangCa.caiDat.daLuu'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaCaiDatTangCa() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => xoaCaiDatTangCa(id),
    onSuccess: () => invalidate(),
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useChotThangTangCa(thang: string, enabled = true) {
  return useQuery({
    queryKey: [...QK_TANG_CA, 'chot', thang],
    queryFn: () => getChotThangTangCa(thang),
    enabled,
  });
}

export function useChotSuatComThang() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (args: { thang: string; farms: { idChiNhanh: string; chiTiet: NgaySuatCom[] }[] }) => {
      for (const f of args.farms) await chotThangTangCa(f.idChiNhanh, args.thang, f.chiTiet);
    },
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('tangCa.suatCom.daChot'));
    },
    onError: (err: Error) => {
      invalidate();
      toast.error(err.message);
    },
  });
}

export function useMoChotSuatComThang() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (args: { thang: string; idChiNhanh: string }) => moChotThangTangCa(args.idChiNhanh, args.thang),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('tangCa.suatCom.daMoChot'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/**
 * Mục 3 của phiếu (chỉ đọc): quân số / giờ OT / suất cơm thực tế từ Báo cáo nhân công cùng ngày + nhà,
 * thùng thành phẩm cả ngày từ Báo cáo sơ chế. `coBcnc = false` khi ngày đó chưa có Báo cáo nhân công.
 */
export function useThucTePhieuOt(idChiNhanh: string | null, ngay: string | null) {
  const scope = useTangCaViewScope();
  const caiDat = useCaiDatTangCa(!!idChiNhanh && !!ngay);
  const q = useQuery({
    queryKey: [...QK_TANG_CA, 'thucTe', idChiNhanh, ngay],
    queryFn: async () => {
      const [phieu, thung] = await Promise.all([
        fetchPhieuNhanCongTangCa({ idChiNhanh: idChiNhanh!, tuNgay: ngay!, denNgay: ngay! }),
        fetchThungThanhPhamNgay(ngay!, { viewAll: true, allowedBranchIds: [] }),
      ]);
      return { phieu, thungCaNgay: thung.get(idChiNhanh!) ?? null };
    },
    enabled: !!idChiNhanh && !!ngay && !scope.isLoading,
    staleTime: 1000 * 60,
  });
  const nguong = caiDatTheoNgay(caiDat.data ?? [], ngay ?? '').nguong_gio_com;
  const thucTe = q.data && q.data.phieu.length > 0 ? thucTeOtTuChuyen(q.data.phieu.flatMap((p) => p.chi_tiet), nguong) : null;
  return {
    isLoading: q.isPending,
    coBcnc: !!thucTe,
    quanSo: thucTe?.quanSo ?? null,
    gioOt: thucTe?.gioOt ?? null,
    suat: thucTe?.suat ?? null,
    nguongGio: nguong,
    donGia: caiDatTheoNgay(caiDat.data ?? [], ngay ?? '').don_gia_suat_com,
    nsChuanMacDinh: caiDatTheoNgay(caiDat.data ?? [], ngay ?? '').ns_chuan,
    thungCaNgay: q.data?.thungCaNgay ?? null,
  };
}
