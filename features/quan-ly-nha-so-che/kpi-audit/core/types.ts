import type { ChecklistItem, TieuChiAudit } from './checklist';
import type { HinhThucAudit, KetQuaKpiAudit, KpiAuditCauHinh, LuotAudit, NhapThangAudit } from './kpi-audit';

export const MODULE_ID = 'quan-ly-nha-so-che/kpi-audit';

/** Dòng fp_var_kpi_audit_nhan_vien. */
export interface NhanVienAudit {
  id: string;
  idNhanVien: string;
  maAudit: string;
  /** Phạm vi phụ trách: id chi nhánh NSC. */
  idChiNhanhIds: string[];
  idQuanLy: string | null;
  dangDung: boolean;
}

export type NhanVienAuditInput = Omit<NhanVienAudit, 'id'> & { id?: string };

export interface LuotAuditInput {
  id?: string;
  ngay: string;
  idNhanVien: string;
  idChiNhanh: string;
  hinhThuc: HinhThucAudit;
  diemAudit: number;
  du20Muc: boolean;
  guiBcDungHan: boolean;
  soLoi: number;
  soLoiCoBangChung: number;
  soLoiDongDungHan: number;
  soLoiLapLai: number;
  ghiChu: string;
  /** Ảnh chụp checklist (rỗng = lượt cũ nhập tay). */
  checklist?: ChecklistItem[];
  /** Chỉ gửi lên khi người dùng là quản lý (update/admin/all) — audit viên không ghi được (trigger DB). */
  taiKiem?: { diemTaiKiem: number | null; boSotLoiNghiemTrong: boolean };
}

/** Dòng danh mục tiêu chí: `id` có = sửa, không có = thêm. */
export type TieuChiAuditInput = Omit<TieuChiAudit, 'id'> & { id?: string };

/** Thông tin đầu bảng (họ tên, mã, phạm vi, quản lý) — lưu cùng ảnh chụp chốt. */
export interface DauBangAudit {
  hoTen: string;
  maAudit: string;
  phamVi: string[];
  quanLy: string | null;
}

/** Ảnh chụp bảng KPI lúc chốt (cột `du_lieu` của fp_farm_kpi_audit_chot). */
export interface DuLieuChotAudit {
  cauHinh: KpiAuditCauHinh;
  luot: LuotAudit[];
  nhap: NhapThangAudit;
  ketQua: KetQuaKpiAudit;
  dauBang: DauBangAudit;
  tenChiNhanh: Record<string, string>;
}

export interface KpiAuditChot {
  id: string;
  thang: string;
  idNhanVien: string;
  tongDiem: number;
  xepLoai: string;
  tgChot: string;
  nguoiChot: string | null;
  duLieu: DuLieuChotAudit;
}
