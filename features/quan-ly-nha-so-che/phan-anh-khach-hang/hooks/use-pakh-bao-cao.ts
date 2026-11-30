/**
 * Dữ liệu dùng chung cho tab KPI farm và tab Thống kê: dòng lỗi trong kỳ (theo ngày nhận),
 * ngưỡng cảnh báo, danh mục, chi nhánh. Kỳ giữ ở state cục bộ của từng tab.
 */
import { useMemo, useState } from 'react';
import { getYmdRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import { NGUONG_CANH_BAO_MAC_DINH } from '../core/constants';
import { usePakhBoLocOptions } from './use-pakh-bo-loc-options';
import { usePakhCaiDat, usePakhDongLoiTrongKy } from './use-phan-anh-khach-hang';
import { usePhanAnhKhachHangViewScope } from './use-phan-anh-khach-hang-view-scope';
import { buildPakhPhamVi } from '../services/phan-anh-khach-hang-list-query';

export function usePakhBaoCao() {
  const viewScope = usePhanAnhKhachHangViewScope();
  const { branches, danhMuc } = usePakhBoLocOptions();
  const [preset, setPreset] = useState('this_month');
  const [customFrom, setCustomFrom] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const khoang = useMemo(() => getYmdRangeFromPreset(preset, customFrom, customEnd), [preset, customFrom, customEnd]);
  const phamVi = useMemo(() => buildPakhPhamVi(viewScope), [viewScope]);
  const query = usePakhDongLoiTrongKy(khoang.start, khoang.end, phamVi, !viewScope.isLoading);
  const { data: caiDat } = usePakhCaiDat();

  return {
    preset,
    customFrom,
    customEnd,
    setKy: (p: string, from: string, to: string) => {
      setPreset(p);
      setCustomFrom(from);
      setCustomEnd(to);
    },
    khoang,
    phamVi,
    dong: query.data?.rows ?? [],
    catBot: query.data?.catBot ?? false,
    isLoading: query.isPending || viewScope.isLoading,
    isError: query.isError,
    nguongPct: caiDat?.nguong_canh_bao_pct ?? NGUONG_CANH_BAO_MAC_DINH,
    branches,
    danhMuc,
  };
}

export type PakhBaoCao = ReturnType<typeof usePakhBaoCao>;
