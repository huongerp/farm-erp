import type { EmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { getYmdRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import type { PakhFilters } from '../store/usePhanAnhKhachHangStore';

/** Giới hạn theo chi nhánh: `gioiHan = false` → xem tất cả; true → chỉ `chiNhanhIds` (rỗng = không thấy gì). */
export interface PakhPhamVi {
  gioiHan: boolean;
  chiNhanhIds: number[];
}

export function buildPakhPhamVi(viewScope: EmployeeBranchModuleScope): PakhPhamVi {
  if (viewScope.viewAll || !viewScope.viewByBranch) return { gioiHan: false, chiNhanhIds: [] };
  const ids = viewScope.allowedBranchIds.map(Number).filter((n) => Number.isFinite(n));
  return { gioiHan: true, chiNhanhIds: [...new Set(ids)].sort((a, b) => a - b) };
}

const toNumIds = (ids: string[]): number[] =>
  [...new Set(ids.map(Number).filter((n) => Number.isFinite(n)))].sort((a, b) => a - b);

/** Bộ lọc dùng chung cho tab Vụ việc (view list) và tab Chi tiết lỗi (view dòng lỗi). */
export interface PakhListServerQuery {
  searchTerm: string;
  trangThai: string[];
  /** Farm chịu trách nhiệm (id chi nhánh). */
  farmIds: number[];
  loaiLoiIds: number[];
  ngayFrom: string;
  ngayTo: string;
  phamVi: PakhPhamVi;
}

export function buildPakhListServerQuery(params: {
  searchTerm: string;
  filters: PakhFilters;
  viewScope: EmployeeBranchModuleScope;
}): PakhListServerQuery {
  const { searchTerm, filters, viewScope } = params;
  const r = getYmdRangeFromPreset(filters.datePreset, filters.customDateFrom, filters.customDateEnd);
  return {
    searchTerm: (searchTerm ?? '').trim(),
    trangThai: [...new Set(filters.status)].sort(),
    farmIds: toNumIds(filters.farmIds),
    loaiLoiIds: toNumIds(filters.loaiLoiIds),
    ngayFrom: r.start,
    ngayTo: r.end,
    phamVi: buildPakhPhamVi(viewScope),
  };
}
