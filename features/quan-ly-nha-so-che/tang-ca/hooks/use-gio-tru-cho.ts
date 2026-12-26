import { useQuery } from '@tanstack/react-query';
import { fetchGioTruDaDuyet } from '../services/cho-chuoi.service';
import { khoaNgayNha } from '../core/cho-chuoi';

/**
 * Giờ chờ chuối ĐÃ DUYỆT để trừ ở Lương khoán / Báo cáo sơ chế / Thống kê sản xuất. Nằm dưới khoá gốc
 * `tangCa` (QK_TANG_CA) → duyệt / mở lại phiếu là các màn đó đọc lại. Tách file để màn khác không kéo cả module Tăng ca.
 */
const QK_GIO_TRU_CHO = ['tangCa', 'gioTruCho'] as const;

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;

/** Map `khoaNgayNha` → giờ trừ trong khoảng ngày (rỗng = không giới hạn); `idChiNhanh` null = mọi nhà. */
export function useGioTruCho(
  idChiNhanh: string | null,
  tuNgay: string | null | undefined,
  denNgay: string | null | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: [...QK_GIO_TRU_CHO, idChiNhanh, tuNgay || null, denNgay || null],
    queryFn: () => fetchGioTruDaDuyet({ idChiNhanh, tuNgay, denNgay }),
    enabled,
    staleTime: 1000 * 60,
  });
}

/** Giờ trừ của một ngày × nhà; chưa chọn đủ / đang tải / lỗi → `gioCho = null` (chưa biết, KHÔNG phải 0). */
export function useGioTruChoNgay(idChiNhanh: string | number | null | undefined, ngay: string | null | undefined) {
  const id = idChiNhanh == null || idChiNhanh === '' ? '' : String(idChiNhanh);
  const d = String(ngay ?? '').slice(0, 10);
  const q = useGioTruCho(id, d, d, id !== '' && RE_NGAY.test(d));
  return { ...q, gioCho: q.data ? (q.data.get(khoaNgayNha(d, id)) ?? 0) : null };
}
