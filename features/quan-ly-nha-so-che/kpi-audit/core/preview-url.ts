/** URL trang in bảng KPI Audit 1 NV × 1 tháng ('YYYY-MM'). */
export function kpiAuditPreviewUrl(thang: string, idNhanVien: string): string {
  const q = new URLSearchParams({ thang, nv: idNhanVien });
  return `/quan-ly-nha-so-che/kpi-audit/in?${q.toString()}`;
}

/** URL trang in phiếu đánh giá farm của 1 lượt audit. */
export function kpiAuditLuotPreviewUrl(id: string): string {
  const q = new URLSearchParams({ id });
  return `/quan-ly-nha-so-che/kpi-audit/in-luot?${q.toString()}`;
}
