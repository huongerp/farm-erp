/** URL trang in bảng KPI Audit 1 NV × 1 tháng ('YYYY-MM'). */
export function kpiAuditPreviewUrl(thang: string, idNhanVien: string): string {
  const q = new URLSearchParams({ thang, nv: idNhanVien });
  return `/quan-ly-nha-so-che/kpi-audit/in?${q.toString()}`;
}
