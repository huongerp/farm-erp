import { useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { fetchAllBaoCaoNhanCongForListQuery } from '../../bao-cao-nhan-cong/services/bao-cao-nhan-cong-db.service';
import { extractLaborSnapshotFromBcnc } from '../../bao-cao-so-che/core/bcsc-kpi';
import { tinhLaiNangSuatNgay } from '../../bao-cao-so-che/services/nang-suat-tinh-lai.service';
import { khoaNgayNha, tongHopChoChuoi, type FarmChoChuoi } from '../core/cho-chuoi';
import type { ChoChuoiFormValues } from '../core/schema';
import type { TrangThaiOt } from '../core/types';
import type { PhieuOtListQuery } from '../services/phieu-ot.service';
import {
  createChoChuoi,
  deleteChoChuoi,
  getChoChuoiById,
  getChoChuoiPage,
  getChoChuoiTheoKhoang,
  setTrangThaiChoChuoi,
  updateChoChuoi,
} from '../services/cho-chuoi.service';
import { QK_TANG_CA, useTangCaViewScope } from './use-phieu-ot';

const QK = [...QK_TANG_CA, 'choChuoi'] as const;

export function useChoChuoiPage(query: PhieuOtListQuery, enabled = true) {
  return useQuery({
    queryKey: [...QK, 'page', query],
    queryFn: () => getChoChuoiPage(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useChoChuoiById(id: string | null) {
  return useQuery({ queryKey: [...QK, 'id', id], queryFn: () => getChoChuoiById(id!), enabled: !!id });
}

/** Phiếu khác cùng ngày × nhà — để cảnh báo trừ trùng giờ. */
export function useChoChuoiCungNgay(idChiNhanh: string, ngay: string) {
  return useQuery({
    queryKey: [...QK, 'cungNgay', idChiNhanh, ngay],
    queryFn: () => getChoChuoiTheoKhoang(ngay, ngay, { viewAll: false, allowedBranchIds: [idChiNhanh] }),
    enabled: idChiNhanh !== '' && /^\d{4}-\d{2}-\d{2}$/.test(ngay),
    staleTime: 1000 * 30,
  });
}

/** Chế độ «Tổng hợp»: giờ chờ / giờ trừ theo ngày × nhà, so với giờ gốc (dòng IV Báo cáo nhân công). */
export function useTongHopChoChuoi(tuNgay: string, denNgay: string, farmIds: string[], enabled: boolean) {
  const scope = useTangCaViewScope();
  const pv = { viewAll: scope.viewAll, allowedBranchIds: scope.allowedBranchIds };
  const q = useQuery({
    queryKey: [...QK, 'tongHop', tuNgay, denNgay, farmIds, pv],
    queryFn: async () => {
      const phieu = await getChoChuoiTheoKhoang(tuNgay || null, denNgay || null, pv, farmIds);
      if (phieu.length === 0) return { phieu, gioGoc: new Map<string, number>() };
      const ngays = phieu.map((p) => p.ngay).sort();
      const bcnc = await fetchAllBaoCaoNhanCongForListQuery({
        page: 0,
        pageSize: 1000,
        searchTerm: '',
        ...pv,
        nam: [],
        thang: [],
        trangThai: [],
        idChiNhanh: [...new Set(phieu.map((p) => p.id_chi_nhanh))],
        ngayFrom: ngays[0],
        ngayTo: ngays[ngays.length - 1],
        sortColumn: null,
        sortDirection: null,
      });
      const gioGoc = new Map<string, number>();
      for (const b of bcnc) {
        if (b.id_chi_nhanh == null) continue;
        const s = extractLaborSnapshotFromBcnc(b);
        gioGoc.set(khoaNgayNha(b.ngay, b.id_chi_nhanh), s.tongGioCnNgay + s.tongGioTcRowIV);
      }
      return { phieu, gioGoc };
    },
    enabled: enabled && !scope.isLoading,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
  const ketQua = useMemo(() => tongHopChoChuoi(q.data?.phieu ?? [], q.data?.gioGoc ?? new Map()), [q.data]);
  return { ...q, ketQua };
}

/** Các màn dùng giờ đã trừ hoặc năng suất đã lưu: Lương khoán, thưởng vượt, Báo cáo sơ chế, Thống kê, Kế hoạch nhân sự. */
const KHOA_LIEN_QUAN = [QK_TANG_CA, ['baoCaoNhanCong'], ['baoCaoSoChe'], ['thongKeSanXuat'], ['thuHoach', 'keHoachNhanSu']] as const;

type NgayNha = Pick<FarmChoChuoi, 'id_chi_nhanh' | 'ngay'>;

/**
 * Ghi phiếu rồi, nếu giờ đã duyệt đổi (`anhHuong`), ghi lại năng suất trên Báo cáo sơ chế đã lưu của ngày đó.
 * Phiếu đã ghi xong mà bước hai lỗi thì KHÔNG coi là thất bại: báo riêng để bấm «Tính lại năng suất».
 */
function useGhiChoChuoi<A>(
  ghi: (args: A) => Promise<void>,
  anhHuong: (args: A) => NgayNha | null,
  thongBao: (args: A) => string,
  onSuccess?: () => void
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: A): Promise<string | null> => {
      await ghi(args);
      const nn = anhHuong(args);
      if (!nn) return null;
      try {
        await tinhLaiNangSuatNgay(nn.id_chi_nhanh, nn.ngay);
        return null;
      } catch (err) {
        return (err as Error).message;
      }
    },
    onSuccess: (loiTinhLai, args) => {
      toast.success(thongBao(args));
      if (loiTinhLai) toast.error(i18n.t('tangCa.choChuoi.toast.tinhLaiLoi', { loi: loiTinhLai }), { duration: 15_000 });
      onSuccess?.();
    },
    onError: (err: Error) => toast.error(err.message),
    onSettled: () => {
      for (const queryKey of KHOA_LIEN_QUAN) void qc.invalidateQueries({ queryKey });
    },
  });
}

export interface LuuChoChuoiArgs {
  phieu: FarmChoChuoi | null;
  values: ChoChuoiFormValues;
  guiDuyet: boolean;
}

export function useLuuChoChuoi(onSuccess?: () => void) {
  return useGhiChoChuoi<LuuChoChuoiArgs>(
    ({ phieu, values, guiDuyet }) =>
      phieu ? updateChoChuoi(phieu.id, values, guiDuyet ? 'cho_duyet' : undefined) : createChoChuoi(values, guiDuyet),
    ({ phieu }) => (phieu?.trang_thai === 'da_duyet' ? phieu : null),
    ({ guiDuyet }) => i18n.t(guiDuyet ? 'tangCa.choChuoi.toast.daGui' : 'tangCa.choChuoi.toast.daLuu'),
    onSuccess
  );
}

export function useDoiTrangThaiChoChuoi(onSuccess?: () => void) {
  return useGhiChoChuoi<{ phieu: FarmChoChuoi; trangThai: TrangThaiOt; lyDo?: string | null }>(
    ({ phieu, trangThai, lyDo }) => setTrangThaiChoChuoi(phieu.id, trangThai, lyDo),
    ({ phieu, trangThai }) => (phieu.trang_thai === 'da_duyet' || trangThai === 'da_duyet' ? phieu : null),
    ({ trangThai }) => i18n.t(`tangCa.choChuoi.toast.trangThai.${trangThai}`),
    onSuccess
  );
}

export function useXoaChoChuoi(onSuccess?: () => void) {
  return useGhiChoChuoi<FarmChoChuoi>(
    (phieu) => deleteChoChuoi(phieu.id),
    (phieu) => (phieu.trang_thai === 'da_duyet' ? phieu : null),
    () => i18n.t('tangCa.choChuoi.toast.daXoa'),
    onSuccess
  );
}

/** Chạy lại bước ghi năng suất (khi lần duyệt báo lỗi giữa chừng). */
export function useTinhLaiNangSuat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: NgayNha) => tinhLaiNangSuatNgay(p.id_chi_nhanh, p.ngay),
    onSuccess: (daGhi) => {
      toast.success(i18n.t(daGhi ? 'tangCa.choChuoi.toast.daTinhLai' : 'tangCa.choChuoi.toast.khongCanTinhLai'));
      for (const queryKey of KHOA_LIEN_QUAN) void qc.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
