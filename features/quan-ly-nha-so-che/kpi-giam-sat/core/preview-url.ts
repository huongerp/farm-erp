/** Route trang in bảng KPI giám sát (đăng ký ở App.tsx). */
export const DUONG_DAN_IN_KPI_GS = '/quan-ly-nha-so-che/kpi-giam-sat/in';

/** URL trang in KPI giám sát: `nv` = id nhân viên giám sát, `thang` = "yyyy-mm". */
export function duongDanInKpiGs(idNhanVien: string, thang: string): string {
  return `${DUONG_DAN_IN_KPI_GS}?nv=${encodeURIComponent(idNhanVien)}&thang=${encodeURIComponent(thang)}`;
}
