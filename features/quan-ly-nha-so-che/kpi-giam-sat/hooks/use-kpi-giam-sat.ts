import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { getTodayISODate } from '../../../../lib/utils';
import { useAuthStore } from '../../../../store/useStore';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { TRANG_THAI, TRANG_THAI_NV } from '../../../../lib/constants';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import { useEmployees } from '../../../he-thong/nhan-vien/hooks/use-nhan-vien';
import { chuanHoaCauHinh, KPI_GS_CAU_HINH_MAC_DINH, tinhKpiGiamSat, type KetQuaKpiGs, type KpiGsCauHinh, type SoLieuFarm } from '../core/kpi-giam-sat';
import { locSapNhaSoChe, nhomTheoGiamSat, thangDauThang, type PhanCongDong } from '../core/phan-cong';
import type { DuLieuChot, KpiGsChot, KpiGsLoiInput, KpiGsNhapThang } from '../core/types';
import {
  chotThang,
  getCauHinhHieuLuc,
  getChot,
  getLoiThang,
  getNhapThang,
  getPhanCong,
  getSoLieuThang,
  luuCauHinh,
  luuLoi,
  luuNhapThang,
  luuPhanCong,
  moChotThang,
  xoaLoi,
} from '../services/kpi-giam-sat.service';
import { useKpiGiamSatViewScope } from './use-kpi-giam-sat-view-scope';

export const QUERY_KEY_KPI_GS = ['kpiGiamSat'] as const;

const RE_THANG = /^\d{4}-\d{2}$/;
/** Tháng hiện tại theo timezone cài đặt (không dùng toISOString — UTC lệch 7 giờ đầu tháng). */
export const thangHienTai = () => getTodayISODate().slice(0, 7);
/** 'YYYY-MM' (URL) → 'YYYY-MM-01' (khoá DB); sai định dạng → tháng hiện tại. */
export const khoaThang = (thang: string) => thangDauThang(RE_THANG.test(thang) ? thang : thangHienTai());

/** Quyền module + cờ super admin + cấp cao (khớp fn_kpi_gs_cap_cao ở migration 116/117). */
export function useKpiGsPermissions() {
  const p = useModulePermissionFromContext();
  const isSuperAdmin = useAuthStore((s) => s.user?.is_super_admin === true);
  const scope = useKpiGiamSatViewScope();
  return useMemo(() => {
    const capCao = p.canUpdate || p.canApprove || p.canAdmin || scope.viewAll;
    return {
      canView: p.canView || p.canAdmin,
      canCreate: p.canCreate || p.canAdmin,
      canUpdate: p.canUpdate || p.canAdmin,
      canDelete: p.canDelete || p.canAdmin,
      canAdmin: p.canAdmin,
      isSuperAdmin,
      capCao,
      currentEmployeeId: scope.currentEmployeeId,
      isLoading: p.isLoading || scope.isLoading,
    };
  }, [p, isSuperAdmin, scope]);
}

/** Chi nhánh đang dùng; mặc định chỉ nhà sơ chế (mã NSC…), sắp theo mã. */
export function useNhaSoCheOptions(tatCa = false) {
  const q = useBranches();
  const ds = useMemo(
    () => locSapNhaSoChe((q.data ?? []).filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG), tatCa),
    [q.data, tatCa]
  );
  const tenFarm = useMemo(() => new Map((q.data ?? []).map((b) => [b.id, b.ten_chi_nhanh])), [q.data]);
  return { ...q, ds, tenFarm };
}

/** Nhân viên còn làm việc (ứng viên giám sát). */
export function useGiamSatOptions() {
  const q = useEmployees();
  const ds = useMemo(
    () =>
      (q.data ?? [])
        .filter((e) => e.trang_thai !== TRANG_THAI_NV.NGHI_VIEC)
        .map((e) => ({ value: e.id, label: e.ho_ten }))
        .sort((a, b) => a.label.localeCompare(b.label, 'vi')),
    [q.data]
  );
  const tenTheoId = useMemo(() => new Map((q.data ?? []).map((e) => [e.id, e.ho_ten])), [q.data]);
  return { ...q, ds, tenTheoId };
}

// ---- Phân công ----
export function usePhanCong(thang: string) {
  const khoa = khoaThang(thang);
  return useQuery({ queryKey: [...QUERY_KEY_KPI_GS, 'phanCong', khoa], queryFn: () => getPhanCong(khoa), staleTime: 1000 * 30 });
}

export function useLuuPhanCong() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { thang: string; rows: PhanCongDong[]; farmIds: string[] }) => luuPhanCong(p.thang, p.rows, p.farmIds),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.phanCong.daLuu'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ---- Cấu hình ----
export function useCauHinhHieuLuc(thang: string) {
  const khoa = khoaThang(thang);
  const q = useQuery({ queryKey: [...QUERY_KEY_KPI_GS, 'caiDat', khoa], queryFn: () => getCauHinhHieuLuc(khoa), staleTime: 1000 * 60 * 5 });
  const cauHinh = useMemo(() => (q.data ? chuanHoaCauHinh(q.data.raw) : KPI_GS_CAU_HINH_MAC_DINH), [q.data]);
  return { ...q, cauHinh, hieuLucTu: q.data?.hieuLucTu ?? null };
}

export function useLuuCauHinh() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { hieuLucTu: string; cauHinh: KpiGsCauHinh }) => luuCauHinh(p.hieuLucTu, p.cauHinh),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.caiDat.daLuu'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ---- Bảng KPI ----
export interface BangKpi {
  idChiNhanhs: string[];
  tenFarm: Record<string, string>;
  soLieu: SoLieuFarm[];
  cauHinh: KpiGsCauHinh;
  ketQua: KetQuaKpiGs | null;
  chot: KpiGsChot | null;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
}

/**
 * Bảng KPI 1 giám sát × 1 tháng. Đã chốt → đọc ảnh chụp `du_lieu`; chưa chốt → tính sống
 * (phân công → RPC số liệu → `tinhKpiGiamSat` với cấu hình hiệu lực).
 */
export function useBangKpi(thang: string, idNhanVien: string): BangKpi {
  const khoa = khoaThang(thang);
  const coNv = idNhanVien !== '';
  const farms = useNhaSoCheOptions(true);
  const pcQ = usePhanCong(khoa);
  const cdQ = useCauHinhHieuLuc(khoa);
  const chotQ = useQuery({
    queryKey: [...QUERY_KEY_KPI_GS, 'chot', khoa, idNhanVien],
    queryFn: () => getChot(khoa, idNhanVien),
    enabled: coNv,
    staleTime: 1000 * 30,
  });
  const chot = chotQ.data ?? null;

  const idChiNhanhs = useMemo(() => {
    if (!coNv) return [];
    const thuTu = farms.ds.map((b) => b.id);
    return nhomTheoGiamSat(pcQ.data ?? [], thuTu).get(idNhanVien) ?? [];
  }, [coNv, farms.ds, pcQ.data, idNhanVien]);

  const soLieuQ = useQuery({
    queryKey: [...QUERY_KEY_KPI_GS, 'soLieu', khoa, idChiNhanhs],
    queryFn: () => getSoLieuThang(khoa, idChiNhanhs),
    enabled: coNv && chotQ.isSuccess && !chot && idChiNhanhs.length > 0,
    staleTime: 1000 * 30,
  });

  const tenFarmSong = useMemo(() => {
    const o: Record<string, string> = {};
    for (const id of idChiNhanhs) o[id] = farms.tenFarm.get(id) ?? id;
    return o;
  }, [idChiNhanhs, farms.tenFarm]);

  return useMemo<BangKpi>(() => {
    if (chot) {
      const d: DuLieuChot = chot.duLieu;
      return {
        idChiNhanhs: d.ketQua.idChiNhanhs,
        tenFarm: d.tenFarm,
        soLieu: d.soLieu ?? [],
        cauHinh: chuanHoaCauHinh(d.cauHinh),
        ketQua: d.ketQua,
        chot,
        isLoading: false,
        isError: false,
        isFetching: chotQ.isFetching,
        refetch: () => void chotQ.refetch(),
      };
    }
    const soLieu = soLieuQ.data ?? [];
    const ketQua = soLieu.length > 0 ? tinhKpiGiamSat(soLieu, cdQ.cauHinh) : null;
    return {
      idChiNhanhs,
      tenFarm: tenFarmSong,
      soLieu,
      cauHinh: cdQ.cauHinh,
      ketQua,
      chot: null,
      isLoading: coNv && (chotQ.isPending || pcQ.isPending || cdQ.isPending || farms.isPending || (idChiNhanhs.length > 0 && soLieuQ.isPending)),
      isError: chotQ.isError || pcQ.isError || cdQ.isError || soLieuQ.isError,
      isFetching: chotQ.isFetching || pcQ.isFetching || soLieuQ.isFetching,
      refetch: () => {
        void chotQ.refetch();
        void pcQ.refetch();
        void soLieuQ.refetch();
      },
    };
  }, [chot, chotQ, soLieuQ, cdQ, pcQ, farms.isPending, idChiNhanhs, tenFarmSong, coNv]);
}

export function useChotKpiMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { thang: string; idNhanVien: string; tongDiem: number; xepLoai: string; duLieu: DuLieuChot }) => chotThang(p),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.bang.daChot'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useMoChotKpiMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { thang: string; idNhanVien: string }) => moChotThang(p.thang, p.idNhanVien),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.bang.daMoChot'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

// ---- Nhật ký lỗi + số nhập tháng ----
export function useLoiThang(thang: string, idChiNhanh: string) {
  const khoa = khoaThang(thang);
  return useQuery({
    queryKey: [...QUERY_KEY_KPI_GS, 'loi', khoa, idChiNhanh],
    queryFn: () => getLoiThang(khoa, idChiNhanh || null),
    staleTime: 1000 * 30,
  });
}

export function useLuuLoi(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: KpiGsLoiInput) => luuLoi(p),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.loi.daLuu'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaLoi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => xoaLoi(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.loi.daXoa'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useNhapThang(thang: string, idChiNhanhs: readonly string[]) {
  const khoa = khoaThang(thang);
  return useQuery({
    queryKey: [...QUERY_KEY_KPI_GS, 'nhapThang', khoa, idChiNhanhs],
    queryFn: () => getNhapThang(khoa, idChiNhanhs),
    enabled: idChiNhanhs.length > 0,
    staleTime: 1000 * 30,
  });
}

export function useLuuNhapThang() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { thang: string; dong: KpiGsNhapThang }) => luuNhapThang(p.thang, p.dong),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_GS });
      toast.success(i18n.t('kpiGiamSat.loi.daLuuNhapThang'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
