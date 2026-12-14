import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { khoaThang, useGiamSatOptions, useNhaSoCheOptions } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';
import {
  chuanHoaCauHinh,
  KPI_AUDIT_CAU_HINH_MAC_DINH,
  tinhKpiAudit,
  type KetQuaKpiAudit,
  type KpiAuditCauHinh,
  type LuotAudit,
  type NhapThangAudit,
} from '../core/kpi-audit';
import { MODULE_ID, type DauBangAudit, type DuLieuChotAudit, type KpiAuditChot, type LuotAuditInput, type NhanVienAudit, type NhanVienAuditInput, type TieuChiAuditInput } from '../core/types';
import {
  chotThang,
  getCauHinhHieuLuc,
  getChot,
  getLuotThang,
  getLuotTheoId,
  getNhanVienAudit,
  getNhapThangAudit,
  getTieuChi,
  luuCauHinh,
  luuLuot,
  luuNhanVienAudit,
  luuNhapThangAudit,
  luuThuTuTieuChi,
  luuTieuChi,
  moChotThang,
  xoaLuot,
  xoaNhanVienAudit,
  xoaTieuChi,
} from '../services/kpi-audit.service';

export { khoaThang, thangHienTai } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';

export const QUERY_KEY_KPI_AUDIT = ['kpiAudit'] as const;

/**
 * Quyền module (khớp migration 137):
 * - capCao (update/approve/admin/all): xem mọi NV audit.
 * - quanLy (update/admin/all): ghi kết quả tái kiểm, ô nhập tháng, lượt của người khác.
 * - canChot (approve/admin/all): chốt tháng; canMoChot (admin/all): mở chốt.
 * - canCreate: audit viên ghi lượt của chính mình.
 */
export function useKpiAuditPermissions() {
  const p = useModulePermissionFromContext();
  const scope = useEmployeeBranchModuleScope(MODULE_ID);
  return useMemo(() => {
    const quanLy = p.canUpdate || p.canAdmin;
    return {
      canView: p.canView || p.canAdmin,
      canCreate: p.canCreate || quanLy,
      canDelete: p.canDelete || p.canAdmin,
      canAdmin: p.canAdmin,
      quanLy,
      capCao: quanLy || p.canApprove || scope.viewAll,
      canChot: p.canApprove || p.canAdmin,
      canMoChot: p.canAdmin,
      currentEmployeeId: scope.currentEmployeeId,
      isLoading: p.isLoading || scope.isLoading,
    };
  }, [p, scope]);
}

const loi = (err: Error) => toast.error(err.message);

function useMutationKpiAudit<T>(fn: (p: T) => Promise<void>, toastKey: string, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY_KPI_AUDIT });
      toast.success(i18n.t(toastKey));
      onDone?.();
    },
    onError: loi,
  });
}

// ---- Danh sách NV audit ----
export interface NhanVienAuditView extends NhanVienAudit {
  hoTen: string;
  tenQuanLy: string | null;
}

export function useNhanVienAuditList() {
  const q = useQuery({ queryKey: [...QUERY_KEY_KPI_AUDIT, 'nhanVien'], queryFn: getNhanVienAudit, staleTime: 1000 * 60 * 5 });
  const nv = useGiamSatOptions();
  const ds = useMemo<NhanVienAuditView[]>(
    () =>
      (q.data ?? []).map((r) => ({
        ...r,
        hoTen: nv.tenTheoId.get(r.idNhanVien) ?? r.idNhanVien,
        tenQuanLy: r.idQuanLy ? (nv.tenTheoId.get(r.idQuanLy) ?? r.idQuanLy) : null,
      })),
    [q.data, nv.tenTheoId]
  );
  return { ...q, ds, isPending: q.isPending || nv.isPending };
}

export const useLuuNhanVienAudit = (onDone?: () => void) =>
  useMutationKpiAudit((p: NhanVienAuditInput) => luuNhanVienAudit(p), 'kpiAudit.toast.daLuuNhanVien', onDone);
export const useXoaNhanVienAudit = () => useMutationKpiAudit((id: string) => xoaNhanVienAudit(id), 'kpiAudit.toast.daXoaNhanVien');

// ---- Nhật ký lượt ----
/** `idNhanVien` rỗng = mọi NV (RLS lọc còn của mình nếu không phải cấp cao). */
export function useLuotThang(thang: string, idNhanVien: string) {
  const khoa = khoaThang(thang);
  return useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'luot', khoa, idNhanVien],
    queryFn: () => getLuotThang(khoa, idNhanVien || null),
    staleTime: 1000 * 30,
  });
}

/** `themNvAudit`: NV chưa có trong danh sách NV audit → thêm (mặc định, chỉ quản trị ghi được) trước khi lưu lượt. */
export const useLuuLuot = (onDone?: () => void) =>
  useMutationKpiAudit(
    async ({ themNvAudit, ...p }: LuotAuditInput & { themNvAudit?: boolean }) => {
      if (themNvAudit) await luuNhanVienAudit({ idNhanVien: p.idNhanVien, maAudit: '', idChiNhanhIds: [], idQuanLy: null, dangDung: true });
      await luuLuot(p);
    },
    'kpiAudit.toast.daLuuLuot',
    onDone
  );
export const useXoaLuot = () => useMutationKpiAudit((id: string) => xoaLuot(id), 'kpiAudit.toast.daXoaLuot');

/** 1 lượt theo id (trang in phiếu đánh giá). */
export function useLuotAudit(id: string) {
  return useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'luotChiTiet', id],
    queryFn: () => getLuotTheoId(id),
    enabled: id !== '',
    staleTime: 1000 * 30,
  });
}

// ---- Danh mục tiêu chí đánh giá farm ----
export function useTieuChiAudit() {
  return useQuery({ queryKey: [...QUERY_KEY_KPI_AUDIT, 'tieuChi'], queryFn: getTieuChi, staleTime: 1000 * 60 * 5 });
}

export const useLuuTieuChi = (onDone?: () => void) =>
  useMutationKpiAudit((p: TieuChiAuditInput) => luuTieuChi(p), 'kpiAudit.toast.daLuuTieuChi', onDone);

export const useXoaTieuChi = () => useMutationKpiAudit((id: string) => xoaTieuChi(id), 'kpiAudit.toast.daXoaTieuChi');

export const useLuuThuTuTieuChi = () =>
  useMutationKpiAudit((ids: string[]) => luuThuTuTieuChi(ids), 'kpiAudit.toast.daLuuTieuChi');

// ---- Nhập tháng ----
export function useNhapThangAudit(thang: string, idNhanVien: string) {
  const khoa = khoaThang(thang);
  return useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'nhapThang', khoa, idNhanVien],
    queryFn: () => getNhapThangAudit(khoa, idNhanVien),
    enabled: idNhanVien !== '',
    staleTime: 1000 * 30,
  });
}

export const useLuuNhapThangAudit = () =>
  useMutationKpiAudit(
    (p: { thang: string; idNhanVien: string; nhap: NhapThangAudit }) => luuNhapThangAudit(khoaThang(p.thang), p.idNhanVien, p.nhap),
    'kpiAudit.toast.daLuuNhapThang'
  );

// ---- Cấu hình ----
export function useCauHinhAudit(thang: string) {
  const khoa = khoaThang(thang);
  const q = useQuery({ queryKey: [...QUERY_KEY_KPI_AUDIT, 'caiDat', khoa], queryFn: () => getCauHinhHieuLuc(khoa), staleTime: 1000 * 60 * 5 });
  const cauHinh = useMemo(() => (q.data ? chuanHoaCauHinh(q.data.raw) : KPI_AUDIT_CAU_HINH_MAC_DINH), [q.data]);
  return { ...q, cauHinh, hieuLucTu: q.data?.hieuLucTu ?? null };
}

export const useLuuCauHinhAudit = () =>
  useMutationKpiAudit((p: { hieuLucTu: string; cauHinh: KpiAuditCauHinh }) => luuCauHinh(p.hieuLucTu, p.cauHinh), 'kpiAudit.toast.daLuuCaiDat');

// ---- Bảng KPI ----
export interface BangKpiAudit {
  luot: LuotAudit[];
  nhap: NhapThangAudit;
  cauHinh: KpiAuditCauHinh;
  ketQua: KetQuaKpiAudit | null;
  dauBang: DauBangAudit | null;
  tenChiNhanh: Record<string, string>;
  chot: KpiAuditChot | null;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
  /** Ảnh chụp để gửi RPC chốt (null khi đã chốt / chưa đủ số). */
  taoDuLieuChot: () => DuLieuChotAudit | null;
}

/**
 * Bảng KPI 1 NV audit × 1 tháng. Đã chốt → đọc ảnh chụp `du_lieu`; chưa chốt → tính sống
 * (nhật ký lượt + nhập tháng + cấu hình hiệu lực → `tinhKpiAudit`).
 */
export function useBangKpiAudit(thang: string, idNhanVien: string): BangKpiAudit {
  const khoa = khoaThang(thang);
  const coNv = idNhanVien !== '';
  const nvQ = useNhanVienAuditList();
  const cn = useNhaSoCheOptions(true);
  const cdQ = useCauHinhAudit(khoa);
  const chotQ = useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'chot', khoa, idNhanVien],
    queryFn: () => getChot(khoa, idNhanVien),
    enabled: coNv,
    staleTime: 1000 * 30,
  });
  const chot = chotQ.data ?? null;
  const songBat = coNv && chotQ.isSuccess && !chot;
  const luotQ = useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'luot', khoa, idNhanVien],
    queryFn: () => getLuotThang(khoa, idNhanVien),
    enabled: songBat,
    staleTime: 1000 * 30,
  });
  const nhapQ = useQuery({
    queryKey: [...QUERY_KEY_KPI_AUDIT, 'nhapThang', khoa, idNhanVien],
    queryFn: () => getNhapThangAudit(khoa, idNhanVien),
    enabled: songBat,
    staleTime: 1000 * 30,
  });

  const nvAudit = useMemo(() => nvQ.ds.find((r) => r.idNhanVien === idNhanVien) ?? null, [nvQ.ds, idNhanVien]);
  const luotSong = luotQ.data;
  const nhapSong = nhapQ.data;

  const song = useMemo(() => {
    if (!luotSong || !nhapSong) return null;
    const tenChiNhanh: Record<string, string> = {};
    const ids = new Set([...(nvAudit?.idChiNhanhIds ?? []), ...luotSong.map((l) => l.idChiNhanh)]);
    for (const id of ids) tenChiNhanh[id] = cn.tenFarm.get(id) ?? id;
    const dauBang: DauBangAudit | null = nvAudit
      ? {
          hoTen: nvAudit.hoTen,
          maAudit: nvAudit.maAudit,
          phamVi: nvAudit.idChiNhanhIds.map((id) => tenChiNhanh[id] ?? id),
          quanLy: nvAudit.tenQuanLy,
        }
      : null;
    return { tenChiNhanh, dauBang, ketQua: tinhKpiAudit(luotSong, nhapSong, cdQ.cauHinh) };
  }, [luotSong, nhapSong, nvAudit, cn.tenFarm, cdQ.cauHinh]);

  const taoDuLieuChot = useCallback((): DuLieuChotAudit | null => {
    if (chot || !song || !song.dauBang || !luotSong || !nhapSong) return null;
    return {
      cauHinh: cdQ.cauHinh,
      luot: luotSong,
      nhap: nhapSong,
      ketQua: song.ketQua,
      dauBang: song.dauBang,
      tenChiNhanh: song.tenChiNhanh,
    };
  }, [chot, song, luotSong, nhapSong, cdQ.cauHinh]);

  return useMemo<BangKpiAudit>(() => {
    if (chot) {
      const d = chot.duLieu;
      return {
        luot: d.luot ?? [],
        nhap: d.nhap,
        cauHinh: chuanHoaCauHinh(d.cauHinh),
        ketQua: d.ketQua,
        dauBang: d.dauBang,
        tenChiNhanh: d.tenChiNhanh ?? {},
        chot,
        isLoading: false,
        isError: false,
        isFetching: chotQ.isFetching,
        refetch: () => void chotQ.refetch(),
        taoDuLieuChot,
      };
    }
    return {
      luot: luotSong ?? [],
      nhap: nhapSong ?? { soLuotKeHoach: null, soViPhamQuyTrinh: 0, soDeXuatCaiTien: 0, viPhamNghiemTrong: false, ghiChu: '' },
      cauHinh: cdQ.cauHinh,
      ketQua: song?.ketQua ?? null,
      dauBang: song?.dauBang ?? null,
      tenChiNhanh: song?.tenChiNhanh ?? {},
      chot: null,
      isLoading: coNv && (chotQ.isPending || cdQ.isPending || nvQ.isPending || luotQ.isPending || nhapQ.isPending),
      isError: chotQ.isError || cdQ.isError || nvQ.isError || luotQ.isError || nhapQ.isError,
      isFetching: chotQ.isFetching || luotQ.isFetching || nhapQ.isFetching,
      refetch: () => {
        void chotQ.refetch();
        void luotQ.refetch();
        void nhapQ.refetch();
      },
      taoDuLieuChot,
    };
  }, [chot, chotQ, luotQ, nhapQ, cdQ, nvQ.isPending, nvQ.isError, luotSong, nhapSong, song, coNv, taoDuLieuChot]);
}

export const useChotKpiAudit = () =>
  useMutationKpiAudit(
    (p: { thang: string; idNhanVien: string; tongDiem: number; xepLoai: string; duLieu: DuLieuChotAudit }) => chotThang(p),
    'kpiAudit.toast.daChot'
  );

export const useMoChotKpiAudit = () =>
  useMutationKpiAudit((p: { thang: string; idNhanVien: string }) => moChotThang(p.thang, p.idNhanVien), 'kpiAudit.toast.daMoChot');
