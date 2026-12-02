import type { KetQuaKpiGs, KpiGsCauHinh, SoLieuFarm } from './kpi-giam-sat';

export const MODULE_ID = 'quan-ly-nha-so-che/kpi-giam-sat';

/** Ảnh chụp bảng KPI lúc chốt (cột `du_lieu` của fp_farm_kpi_gs_chot). */
export interface DuLieuChot {
  cauHinh: KpiGsCauHinh;
  soLieu: SoLieuFarm[];
  ketQua: KetQuaKpiGs;
  tenFarm: Record<string, string>;
}

export interface KpiGsChot {
  id: string;
  thang: string;
  idNhanVien: string;
  tongDiem: number;
  xepLoai: string;
  tgChot: string;
  nguoiChot: string | null;
  duLieu: DuLieuChot;
}

export interface KpiGsLoi {
  id: string;
  ngay: string;
  idChiNhanh: string;
  nhomKpi: number;
  maDoiTuong: string;
  moTa: string;
  mucTru: number;
  hinhAnhUrls: string[];
  idNguoiXacNhan: string | null;
}

export interface KpiGsLoiInput {
  id?: string;
  ngay: string;
  idChiNhanh: string;
  nhomKpi: number;
  maDoiTuong: string;
  moTa: string;
  mucTru: number;
  hinhAnhUrls: string[];
  idNguoiXacNhan: string | null;
}

export interface KpiGsNhapThang {
  idChiNhanh: string;
  pctThungHuKho: number | null;
  pctVuotVatTu: number | null;
}
