/**
 * Service phiếu kho đọc/ghi DB (fp_mh_phieu_kho, fp_mh_phieu_kho_chi_tiet).
 * Trên DB không có FK; app liên kết và enrich với: danh sách kho, danh sách hàng hóa,
 * nhân viên, danh sách đối tác.
 */

export * from './phieu-kho-db-queries';
export * from './phieu-kho-db-mutations';
