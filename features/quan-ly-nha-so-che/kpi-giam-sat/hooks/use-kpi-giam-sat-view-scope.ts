import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { MODULE_ID } from '../core/types';

export function useKpiGiamSatViewScope() {
  return useEmployeeBranchModuleScope(MODULE_ID);
}
