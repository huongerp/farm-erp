import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { stableListQueryKeyPart } from '../../../../lib/list-query-key';
import {
  chuyenTrangThaiDb,
  createVuViecDb,
  deleteManyVuViecDb,
  deleteVuViecDb,
  getCaiDatDb,
  getDanhMucDb,
  getDongLoiCuaVuDb,
  getDongLoiPageDb,
  getDongLoiTrongKyDb,
  getLichSuDb,
  getVuViecByIdDb,
  getVuViecPageDb,
  luuCaiDatDb,
  suaDanhMucDb,
  themDanhMucDb,
  traContDb,
  updateVuViecDb,
  type PakhListServerQuery,
  type PakhPhamVi,
} from '../services/phan-anh-khach-hang-service';
import type { VuViecFormValues } from '../core/schema';
import type { DanhMucPakh, LoaiDanhMuc, TrangThaiPakh } from '../core/types';

export const PAKH_QUERY_KEY = ['phanAnhKhachHang'] as const;
const STALE = 1000 * 60 * 5;

const onErr = (err: Error) => toast.error(err.message);

export function usePakhVuViecPaged(pageIndex: number, pageSize: number, query: PakhListServerQuery, enabled = true) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'vuViec', pageIndex, pageSize, stableListQueryKeyPart(query)] as const,
    queryFn: () => getVuViecPageDb(pageIndex, pageSize, query),
    staleTime: STALE,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePakhVuViecById(id: string | undefined) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'vuViecById', id] as const,
    queryFn: () => getVuViecByIdDb(id as string),
    enabled: !!id,
    staleTime: STALE,
  });
}

export function usePakhDongLoiCuaVu(id: string | undefined) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'dongLoiCuaVu', id] as const,
    queryFn: () => getDongLoiCuaVuDb(id as string),
    enabled: !!id,
    staleTime: STALE,
  });
}

export function usePakhLichSu(id: string | undefined) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'lichSu', id] as const,
    queryFn: () => getLichSuDb(id as string),
    enabled: !!id,
    staleTime: STALE,
  });
}

export function usePakhDongLoiPaged(pageIndex: number, pageSize: number, query: PakhListServerQuery, enabled = true) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'dongLoi', pageIndex, pageSize, stableListQueryKeyPart(query)] as const,
    queryFn: () => getDongLoiPageDb(pageIndex, pageSize, query),
    staleTime: STALE,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePakhDongLoiTrongKy(from: string, to: string, phamVi: PakhPhamVi, enabled = true) {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'trongKy', from, to, stableListQueryKeyPart(phamVi)] as const,
    queryFn: () => getDongLoiTrongKyDb(from, to, phamVi),
    staleTime: 60_000,
    enabled,
  });
}

export function usePakhDanhMuc() {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'danhMuc'] as const,
    queryFn: getDanhMucDb,
    staleTime: STALE,
  });
}

export function usePakhCaiDat() {
  return useQuery({
    queryKey: [...PAKH_QUERY_KEY, 'caiDat'] as const,
    queryFn: getCaiDatDb,
    staleTime: STALE,
  });
}

const useInvalidate = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: PAKH_QUERY_KEY });
};

export function useCreatePakhVuViec(onSuccess?: (id: string) => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: VuViecFormValues) => createVuViecDb(values),
    onSuccess: (id) => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.createSuccess'));
      onSuccess?.(id);
    },
    onError: onErr,
  });
}

export function useUpdatePakhVuViec(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (p: { id: string; values: VuViecFormValues; idDongCu: string[]; chiKhacPhuc: boolean }) =>
      updateVuViecDb(p.id, p.values, { idDongCu: p.idDongCu, chiKhacPhuc: p.chiKhacPhuc }),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.updateSuccess'));
      onSuccess?.();
    },
    onError: (e: Error) => {
      // Dòng lỗi có thể đã ghi dở trước khi lỗi → làm mới để form/danh sách khớp DB.
      invalidate();
      onErr(e);
    },
  });
}

export function useDeletePakhVuViec(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => deleteVuViecDb(id),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.deleteSuccess'));
      onSuccess?.();
    },
    onError: onErr,
  });
}

export function useDeleteManyPakhVuViec(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (ids: string[]) => deleteManyVuViecDb(ids),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.deleteManySuccess'));
      onSuccess?.();
    },
    onError: onErr,
  });
}

export function useChuyenTrangThaiPakh(onSuccess?: () => void) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (p: { id: string; den: TrangThaiPakh; ghiChu: string }) => chuyenTrangThaiDb(p.id, p.den, p.ghiChu),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.chuyenSuccess'));
      onSuccess?.();
    },
    onError: onErr,
  });
}

export const traContPakh = traContDb;

export function useThemDanhMucPakh() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (p: { loai: LoaiDanhMuc; ten: string; thuTu: number }) => themDanhMucDb(p.loai, p.ten, p.thuTu),
    onSuccess: invalidate,
    onError: onErr,
  });
}

export function useSuaDanhMucPakh() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (p: { id: string; patch: Partial<Pick<DanhMucPakh, 'ten' | 'thu_tu' | 'dang_dung'>> }) =>
      suaDanhMucDb(p.id, p.patch),
    onSuccess: invalidate,
    onError: onErr,
  });
}

export function useLuuCaiDatPakh() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (nguongPct: number) => luuCaiDatDb(nguongPct),
    onSuccess: () => {
      invalidate();
      toast.success(i18n.t('phanAnhKhachHang.toast.caiDatSuccess'));
    },
    onError: onErr,
  });
}
