import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getAllDanhMucHangHoa,
  getDanhMucHangHoaById,
  getDanhMucCap2WithParent,
  createDanhMucHangHoa,
  updateDanhMucHangHoa,
  deleteDanhMucHangHoa,
  deleteDanhMucHangHoaMany,
  updateDanhMucHangHoaStatusMany,
  demHangHoaChuaGanDmKt,
  dienDmKtChoHangHoaChuaGan,
} from '../services/danh-muc-hang-hoa-service';
import type { DanhMucHangHoaFormValues } from '../core/schema';
import type { DanhMucHangHoa } from '../core/types';
import i18n from '../../../../lib/i18n';
import { invalidateRefCache } from '../../../../lib/ref-cache';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { CONFIRM_YES } from '../../../../lib/button-labels';
import { getDanhMucKeToanRef } from '../../danh-muc-ke-toan/services/danh-muc-ke-toan-service';
import type { QueryClient } from '@tanstack/react-query';

const QUERY_KEY = ['danhMucHangHoa'] as const;

/** Ref hàng hoá nhúng DM KT mặc định của danh mục → mọi lần đổi danh mục phải bỏ cache ref + danh sách hàng hoá. */
function lamMoiHangHoa(qc: QueryClient) {
  invalidateRefCache('hangHoa');
  // Khoá gốc của module Danh sách hàng hoá (HANG_HOA_QUERY_KEY) — viết thẳng để không import chéo module.
  qc.invalidateQueries({ queryKey: ['hangHoa'] });
}

/** Sau khi lưu danh mục có DM KT mặc định: hỏi có điền cho hàng hoá thuộc nhóm đang chưa gắn không. */
async function hoiDienDmKtChoHangHoa(qc: QueryClient, idDanhMuc: string, idDmKt: string) {
  try {
    const soLuong = await demHangHoaChuaGanDmKt(idDanhMuc);
    if (soLuong <= 0) return;
    const dsDmKt = await getDanhMucKeToanRef();
    const ten = dsDmKt.find((d) => d.id === idDmKt)?.ten ?? idDmKt;
    useConfirmStore.getState().confirm({
      title: i18n.t('danhMucHangHoa.dienDmKt.title'),
      message: i18n.t('danhMucHangHoa.dienDmKt.message', { ten, count: soLuong }),
      variant: 'warning',
      confirmText: CONFIRM_YES(),
      onConfirm: async () => {
        const daDien = await dienDmKtChoHangHoaChuaGan(idDanhMuc, idDmKt);
        toast.success(i18n.t('danhMucHangHoa.dienDmKt.success', { count: daDien }));
        lamMoiHangHoa(qc);
      },
    });
  } catch {
    // Câu hỏi phụ — lỗi mạng ở đây không được làm hỏng luồng lưu danh mục đã thành công.
  }
}

export const useDanhMucHangHoaList = () => {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAllDanhMucHangHoa,
    staleTime: 1000 * 60 * 30,
  });
};

export const useDanhMucHangHoaById = (id: string | undefined) => {
  return useQuery({
    queryKey: [...QUERY_KEY, id],
    queryFn: () => getDanhMucHangHoaById(id!),
    enabled: !!id,
  });
};

/** Danh mục cấp 2 (chỉ các mục có cha), kèm tên cha – dùng cho form Danh sách hàng hóa. */
export const useDanhMucCap2WithParent = () => {
  return useQuery({
    queryKey: [...QUERY_KEY, 'cap2WithParent'],
    queryFn: getDanhMucCap2WithParent,
    staleTime: 1000 * 60 * 30,
  });
};

export const useCreateDanhMucHangHoa = (onSuccess?: () => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createDanhMucHangHoa,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      lamMoiHangHoa(qc);
      if (created.id_danh_muc_ke_toan) void hoiDienDmKtChoHangHoa(qc, created.id, created.id_danh_muc_ke_toan);
      toast.success(i18n.t('danhMucHangHoa.toast.createSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateDanhMucHangHoa = (onSuccess?: () => void) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: DanhMucHangHoaFormValues }) =>
      updateDanhMucHangHoa(id, data),
    onSuccess: (updated) => {
      // Đọc giá trị cũ từ cache TRƯỚC khi invalidate để biết DM KT có đổi không.
      const cu = qc.getQueryData<DanhMucHangHoa[]>(QUERY_KEY)?.find((d) => d.id === updated.id)?.id_danh_muc_ke_toan ?? null;
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      lamMoiHangHoa(qc);
      if (updated.id_danh_muc_ke_toan && updated.id_danh_muc_ke_toan !== cu) {
        void hoiDienDmKtChoHangHoa(qc, updated.id, updated.id_danh_muc_ke_toan);
      }
      toast.success(i18n.t('danhMucHangHoa.toast.updateSuccess'));
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteDanhMucHangHoa = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteDanhMucHangHoa,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      lamMoiHangHoa(qc);
      toast.success(i18n.t('danhMucHangHoa.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useDeleteDanhMucHangHoaMany = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteDanhMucHangHoaMany,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      lamMoiHangHoa(qc);
      toast.success(i18n.t('danhMucHangHoa.toast.deleteSuccess'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useUpdateDanhMucHangHoaStatusMany = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: DanhMucHangHoa['trang_thai'] }) =>
      updateDanhMucHangHoaStatusMany(ids, status),
    onSuccess: (_d, { ids }) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
      lamMoiHangHoa(qc);
      toast.success(i18n.t('danhMucHangHoa.toast.statusManySuccess', { count: ids.length }));
    },
    onError: (err: Error) => toast.error(err.message),
  });
};
