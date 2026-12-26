import { keepPreviousData, useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { BaoTriSuaChuaListServerQuery } from '../services/bao-tri-sua-chua-list-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import {
  getPhieuBaoTriList,
  getPhieuBaoTriById,
  deletePhieuBaoTri,
  createPhieuBaoTri,
  updatePhieuBaoTri,
  getPhieuBaoTriPage,
  duyetPhieuBaoTriMany,
  type GetPhieuBaoTriListParams,
} from '../services/bao-tri-sua-chua-service';
import type { PhieuBaoTriSuaChua, PhieuBaoTriSuaChuaCreate, TrangThaiPhieu } from '../core/types';
import type { ThongTinDuyet } from '../core/duyet';
import { LICH_BAO_DUONG_QUERY_KEY } from './use-lich-bao-duong';

const QUERY_KEY = ['phieuBaoTriSuaChua'] as const;

/** Phiếu đổi (kể cả duyệt / từ chối) thì hạn của lịch bảo dưỡng gắn kèm cũng đổi. */
function lamMoiPhieu(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: LICH_BAO_DUONG_QUERY_KEY });
}

/** Một trang danh sách — lọc / sắp xếp / phân trang chạy ở PostgREST. */
export function usePhieuBaoTriPage(query: BaoTriSuaChuaListServerQuery, enabled = true) {
  return useQuery({
    queryKey: [...QUERY_KEY, 'page', query],
    queryFn: () => getPhieuBaoTriPage(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
  });
}

export const usePhieuBaoTriList = (params: GetPhieuBaoTriListParams = {}) =>
  useQuery({
    queryKey: [
      ...QUERY_KEY,
      // q chỉ lọc client — không đưa vào queryKey
      params.hang_muc?.join(',') ?? '',
      params.dateFrom ?? '',
      params.dateTo ?? '',
      Array.isArray(params.id_tai_san) ? params.id_tai_san.join(',') : (params.id_tai_san ?? ''),
    ],
    queryFn: () => getPhieuBaoTriList(params),
  });

export const usePhieuBaoTriById = (id: string | null) =>
  useQuery({
    queryKey: [...QUERY_KEY, 'detail', id],
    queryFn: () => (id ? getPhieuBaoTriById(id) : Promise.resolve(null)),
    enabled: !!id,
  });

export const useDeletePhieuBaoTri = (onSuccess?: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => deletePhieuBaoTri(ids),
    onSuccess: (_data, ids) => {
      lamMoiPhieu(queryClient);
      toast.success(i18n.t('baoTriSuaChua.toast.deleteSuccess', { count: ids.length }));
      if (onSuccess) onSuccess();
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  });
};

export const useCreatePhieuBaoTri = (onSuccess?: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      data,
      id_nguoi_tao,
      ten_nguoi_tao,
    }: {
      data: PhieuBaoTriSuaChuaCreate;
      id_nguoi_tao: string;
      ten_nguoi_tao?: string | null;
    }) => createPhieuBaoTri(data, id_nguoi_tao, { ten_nguoi_tao }),
    onSuccess: () => {
      lamMoiPhieu(queryClient);
      toast.success(i18n.t('baoTriSuaChua.toast.createSuccess'));
      if (onSuccess) onSuccess();
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  });
};

export const useUpdatePhieuBaoTri = (onSuccess?: (data?: PhieuBaoTriSuaChua) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PhieuBaoTriSuaChuaCreate }) =>
      updatePhieuBaoTri(id, data),
    onSuccess: (data) => {
      lamMoiPhieu(queryClient);
      toast.success(i18n.t('baoTriSuaChua.toast.updateSuccess'));
      if (onSuccess) onSuccess(data);
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  });
};

/** Duyệt / không duyệt hàng loạt; toast báo số phiếu đổi thật và số bị bỏ qua (không còn Chờ duyệt). */
export const useDuyetPhieuBaoTriMany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      ids,
      trangThai,
      duyet,
    }: {
      ids: string[];
      trangThai: Exclude<TrangThaiPhieu, 'cho_duyet'>;
      duyet: ThongTinDuyet | null;
    }) => duyetPhieuBaoTriMany(ids, trangThai, duyet),
    onSuccess: (count, { ids, trangThai }) => {
      lamMoiPhieu(queryClient);
      toast.success(
        i18n.t(trangThai === 'da_duyet' ? 'baoTriSuaChua.toast.bulkDuyetSuccess' : 'baoTriSuaChua.toast.bulkTuChoiSuccess', {
          count,
        })
      );
      const boQua = ids.length - count;
      if (boQua > 0) toast.warning(i18n.t('baoTriSuaChua.toast.bulkBoQua', { count: boQua }));
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  });
};
