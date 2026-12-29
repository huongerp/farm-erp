import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { TRANG_THAI } from '../../../../lib/constants';
import { getTodayISODate } from '../../../../lib/utils';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { getFarmHangHoaRef } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import { BIEN_THE_SO_CHE } from '../../kho-bien-the/bien-the';
import { dinhMucHieuLuc, tinhDinhBien } from '../core/tinh-dinh-bien';
import { MODULE_ID } from '../core/types';
import {
  getKhoKy,
  getLoaiSanLuong,
  getSanLuongTuDongKy,
  getSoNhapTay,
  getVatTu,
  luuLoaiSanLuong,
  luuSanLuongThang,
  luuTonDem,
  luuVatTu,
  xoaLoaiSanLuong,
} from '../services/dinh-bien.service';

const KEY = ['dinhBienVatTu'] as const;
const PHUT = 1000 * 60;

/** Tháng hiện tại theo timezone cài đặt. */
export const thangHienTai = () => getTodayISODate().slice(0, 7);

export function useDinhBienQuyen() {
  const p = useModulePermissionFromContext();
  return { canNhap: p.canCreate || p.canUpdate || p.canAdmin, canAdmin: p.canAdmin, isLoading: p.isLoading };
}

/** Chi nhánh được xem: admin mọi nơi, còn lại theo chi nhánh của mình (khớp fn_dinh_bien_duoc). NSC đứng trước. */
export function useNoiOptions() {
  const q = useBranches();
  const scope = useEmployeeBranchModuleScope(MODULE_ID);
  const ds = useMemo(
    () =>
      (q.data ?? [])
        .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG && (scope.viewAll || scope.allowedBranchIds.includes(b.id)))
        .sort((a, b) => Number(b.co_so_che) - Number(a.co_so_che) || a.ma_chi_nhanh.localeCompare(b.ma_chi_nhanh, 'vi', { numeric: true })),
    [q.data, scope.viewAll, scope.allowedBranchIds]
  );
  return { ds, isPending: q.isPending || scope.isLoading, isError: q.isError, refetch: q.refetch };
}

export const useLoaiSanLuong = () => useQuery({ queryKey: [...KEY, 'loaiSanLuong'], queryFn: getLoaiSanLuong, staleTime: PHUT * 5 });
export const useVatTu = () => useQuery({ queryKey: [...KEY, 'vatTu'], queryFn: getVatTu, staleTime: PHUT * 5 });

/** Hàng hoá kho Sơ chế để gắn mã (danh mục Mua hàng dùng `useHangHoaList`). */
export const useHangHoaSoChe = () =>
  useQuery({ queryKey: [...KEY, 'hangHoaSoChe'], queryFn: () => getFarmHangHoaRef(BIEN_THE_SO_CHE), staleTime: PHUT * 15 });

/** Bảng định biên của kỳ [tu, den] × các chi nhánh đang chọn. */
export function useBangDinhBien(tu: string, den: string, chiNhanhIds: readonly string[]) {
  const vatTuQ = useVatTu();
  const loaiQ = useLoaiSanLuong();
  const enabled = chiNhanhIds.length > 0;
  const khoa = [tu, den, [...chiNhanhIds].sort().join(',')];
  const khoQ = useQuery({ queryKey: [...KEY, 'kho', ...khoa], queryFn: () => getKhoKy(tu, den, chiNhanhIds), enabled, staleTime: PHUT / 2 });
  const tuDongQ = useQuery({ queryKey: [...KEY, 'tuDong', ...khoa], queryFn: () => getSanLuongTuDongKy(tu, den, chiNhanhIds), enabled, staleTime: PHUT / 2 });
  const nhapQ = useQuery({ queryKey: [...KEY, 'nhap', ...khoa], queryFn: () => getSoNhapTay(tu, den, chiNhanhIds), enabled, staleTime: PHUT / 2 });

  const ketQua = useMemo(() => {
    if (!vatTuQ.data || !loaiQ.data || !khoQ.data || !tuDongQ.data || !nhapQ.data) return null;
    const vatTu = vatTuQ.data.filter((v) => v.dangDung);
    // Loại đã ngừng mà định mức của một tháng trong kỳ còn dùng thì vẫn phải tính.
    const conDung = new Set(
      vatTu.flatMap((v) => {
        const thangs = new Set<string>();
        for (const r of [...tuDongQ.data, ...nhapQ.data.sanLuong]) if (r.thang) thangs.add(r.thang);
        if (thangs.size === 0) {
          const anchor = (den || tu).slice(0, 7);
          if (anchor) thangs.add(anchor);
        }
        return [...thangs].flatMap((t) => dinhMucHieuLuc(v.dinhMuc, t).map((d) => d.idSanLuong));
      })
    );
    return tinhDinhBien({
      tu,
      den,
      chiNhanhIds,
      vatTu,
      loaiSanLuong: loaiQ.data.filter((l) => l.dangDung || conDung.has(l.id)),
      kho: khoQ.data,
      tuDong: tuDongQ.data,
      nhapTay: nhapQ.data.sanLuong,
      tonDem: nhapQ.data.tonDem,
    });
  }, [tu, den, chiNhanhIds, vatTuQ.data, loaiQ.data, khoQ.data, tuDongQ.data, nhapQ.data]);

  const ds = [vatTuQ, loaiQ, khoQ, tuDongQ, nhapQ];
  return {
    ketQua,
    isError: ds.some((q) => q.isError),
    isFetching: ds.some((q) => q.isFetching),
    refetch: () => ds.forEach((q) => void q.refetch()),
  };
}

const baoLoi = (err: Error) => toast.error(err.message);

/** Ghi số gõ tay trong tháng (im lặng khi xong — sửa liên tiếp nhiều ô, toast từng ô là phiền). */
export function useLuuSoThang() {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: [...KEY, 'nhap'] });
  const sanLuong = useMutation({ mutationFn: luuSanLuongThang, onSuccess, onError: baoLoi });
  const tonDem = useMutation({ mutationFn: luuTonDem, onSuccess, onError: baoLoi });
  return { sanLuong, tonDem };
}

export function useXoaLoaiSanLuong() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: xoaLoaiSanLuong,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success(i18n.t('dinhBienVatTu.loai.daXoa'));
    },
    onError: baoLoi,
  });
}

export function useLuuCaiDat(onDone: () => void) {
  const qc = useQueryClient();
  const onSuccess = () => {
    void qc.invalidateQueries({ queryKey: KEY });
    toast.success(i18n.t('dinhBienVatTu.daLuu'));
    onDone();
  };
  const vatTu = useMutation({ mutationFn: luuVatTu, onSuccess, onError: baoLoi });
  const loaiSanLuong = useMutation({ mutationFn: luuLoaiSanLuong, onSuccess, onError: baoLoi });
  return { vatTu, loaiSanLuong };
}
