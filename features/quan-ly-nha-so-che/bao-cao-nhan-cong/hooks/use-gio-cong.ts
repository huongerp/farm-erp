import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { getTodayISO } from '../../../../lib/utils';
import type { GioCong, MocGioCong } from '../core/gio-cong';
import { gioCongTaiNgay } from '../core/lich-cai-dat';
import { fetchLichGioCong, luuMocGioCong, xoaMocGioCong } from '../services/gio-cong.service';
import { QUERY_KEY_BAO_CAO_NHAN_CONG } from './use-bao-cao-nhan-cong';

const QUERY_KEY_GIO_CONG = [...QUERY_KEY_BAO_CAO_NHAN_CONG, 'gioCong'] as const;
const LICH_RONG: readonly MocGioCong[] = [];

/** Lịch giờ công (các mốc «áp dụng từ ngày»), chung mọi nhà sơ chế. */
export function useLichGioCong() {
  const q = useQuery({ queryKey: QUERY_KEY_GIO_CONG, queryFn: fetchLichGioCong, staleTime: 1000 * 60 * 5 });
  return { ...q, lich: q.data ?? LICH_RONG };
}

/** Giờ công hiệu lực ở ngày của phiếu; `gioCacMoc` = giờ của mọi mốc (nhận ra giờ mặc định trên phiếu đã lưu). */
export function useGioCongNgay(ngay: string | null | undefined) {
  const { lich, data, refetch } = useLichGioCong();
  const khoa = ngay ? String(ngay).slice(0, 10) : getTodayISO();
  const gio = useMemo(() => gioCongTaiNgay(lich, khoa), [lich, khoa]);
  const gioCacMoc = useMemo(() => lich.map((m) => m.gio), [lich]);
  return { gio, gioCacMoc, daTai: data !== undefined, refetch };
}

function useSauKhiDoi(khoaThongBao: string, onDone?: () => void) {
  const qc: QueryClient = useQueryClient();
  return {
    onSuccess: () => {
      // Khoá module: thưởng vượt đang mở cũng tính lại theo giờ chuẩn mới.
      qc.invalidateQueries({ queryKey: QUERY_KEY_BAO_CAO_NHAN_CONG });
      toast.success(i18n.t(khoaThongBao));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  };
}

export function useLuuMocGioCong(onDone?: () => void) {
  const sau = useSauKhiDoi('baoCaoNhanCong.gioCong.daLuu', onDone);
  return useMutation({ mutationFn: ({ tuNgay, gio }: { tuNgay: string; gio: GioCong }) => luuMocGioCong(tuNgay, gio), ...sau });
}

export function useXoaMocGioCong(onDone?: () => void) {
  const sau = useSauKhiDoi('baoCaoNhanCong.gioCong.daXoaMoc', onDone);
  return useMutation({ mutationFn: (tuNgay: string) => xoaMocGioCong(tuNgay), ...sau });
}
