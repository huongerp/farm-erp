/**
 * Phạm vi xem phản ánh khách hàng: admin/all hoặc cấp bậc 1 → xem tất cả;
 * còn lại → chỉ vụ có dòng lỗi thuộc chi nhánh (farm) của mình. Người không có chi nhánh → không thấy gì.
 */
import {
  useEmployeeBranchModuleScope,
  type EmployeeBranchModuleScope,
} from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { MODULE_ID } from '../core/constants';

export type PhanAnhKhachHangViewScope = EmployeeBranchModuleScope;

export function usePhanAnhKhachHangViewScope(): PhanAnhKhachHangViewScope {
  return useEmployeeBranchModuleScope(MODULE_ID);
}
